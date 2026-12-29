'use strict';

const quietImages = (() => {
  const selector = [
    '.game-card img.tw-image', '.game-card__image img',
    '[data-a-target="game-card"] img.tw-image',
    '.preview-card-image-link img', '[data-a-target="preview-card-image-link"] img',
    'article > a[href^="/directory/category/"] img.tw-image',
    'article > button img.tw-image'
  ].join(',');
  const scroller = '[data-a-target="root-scroller"],.root-scrollable__content';
  const groups = new Map();
  const tracked = new Map();
  const pending = new Set();

  function promote(img, state) {
    if (!img.isConnected || (img.complete && img.naturalWidth)) return;
    if (!img.hasAttribute('fetchpriority')) {
      img.fetchPriority = 'high';
      state.priority = true;
    }
    if (img.loading === 'lazy') {
      state.loading = img.getAttribute('loading');
      img.loading = 'eager';
    }
  }

  function restore(img, state) {
    if (state.priority && img.fetchPriority === 'high') img.removeAttribute('fetchpriority');
    if (state.loading !== null && img.loading === 'eager') img.setAttribute('loading', state.loading);
    state.priority = false;
    state.loading = null;
  }

  function createGroup(root) {
    const group = {root, targets:new Set(), observer:null, size:0};
    function resize() {
      const height = Math.max(320, root ? root.clientHeight : window.innerHeight);
      if (group.size === height) return;
      group.size = height;
      group.observer?.disconnect();
      // Use Twitch's own scrollport so its overflow clip doesn't cut off the
      // lookahead. IntersectionObserver handles scrolling and reordered rows.
      group.observer = new IntersectionObserver((entries, observer) => {
        if (observer !== group.observer) return;
        for (const entry of entries) {
          const state = tracked.get(entry.target);
          if (state?.group !== group) continue;
          state.near = entry.isIntersecting;
          if (entry.isIntersecting) promote(entry.target, state);
          else restore(entry.target, state);
        }
      }, {root, rootMargin: height + 'px 0px ' + (height * 2) + 'px 0px'});
      for (const img of group.targets) group.observer.observe(img);
    }
    resize();
    group.resize = new ResizeObserver(resize);
    group.resize.observe(root || document.documentElement);
    groups.set(root, group);
    return group;
  }

  function drop(img, state) {
    const group = state.group;
    group.observer.unobserve(img);
    group.targets.delete(img);
    tracked.delete(img);
    restore(img, state);
    if (!group.targets.size) {
      group.resize.disconnect();
      group.observer.disconnect();
      group.observer = null;
      groups.delete(group.root);
    }
  }

  function scan(root) {
    if (root.localName === 'img') {
      if (root.matches(selector)) pending.add(root);
    } else if (root.childElementCount) {
      for (const img of root.querySelectorAll(selector)) pending.add(img);
    }
  }

  function flush() {
    if (!pending.size) return;
    const bounds = new Map();
    const immediate = [];
    for (const img of pending) {
      if (!img.isConnected) continue;
      const root = img.closest(scroller);
      const previous = tracked.get(img);
      if (previous && previous.group.root !== root) drop(img, previous);
      let state = tracked.get(img);
      if (!state) {
        const group = groups.get(root) || createGroup(root);
        state = {group, near:false, priority:false, loading:null};
        tracked.set(img, state);
        group.targets.add(img);
        group.observer.observe(img);
      }
      // Chrome can dispatch new eager images before the first intersection
      // callback. Batch geometry reads before any priority or loading writes.
      if (img.complete && img.naturalWidth) continue;
      if (state.near) {
        immediate.push([img, state]);
        continue;
      }
      if (img.loading === 'lazy' || img.hasAttribute('fetchpriority')) continue;
      if (!bounds.has(root)) {
        const top = root ? root.getBoundingClientRect().top : 0;
        bounds.set(root, [top - state.group.size, top + 3 * state.group.size]);
      }
      const [above, below] = bounds.get(root);
      const rect = img.getBoundingClientRect();
      if (rect.bottom >= above && rect.top <= below) immediate.push([img, state]);
    }
    pending.clear();
    for (const [img, state] of immediate) promote(img, state);
  }

  function prune(root) {
    if (!tracked.size || root.nodeType !== 1 || root.isConnected) return;
    const images = root.localName === 'img' ? [root] : root.querySelectorAll('img');
    for (const img of images) {
      const state = tracked.get(img);
      if (state) drop(img, state);
    }
  }

  function reset() {
    pending.clear();
    for (const [img,state] of tracked) drop(img, state);
  }
  return {scan, flush, prune, reset};
})();
