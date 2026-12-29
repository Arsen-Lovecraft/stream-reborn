'use strict';

(() => {
  let prefs = quietDefaults;
  let frame = 0;
  let ready = false;
  const observer = new MutationObserver(process);
  const ignored = 'script,style,svg,[role=log],.chat-line__message,.chat-scrollable-area__message-container';

  const watch = {
    subtree: true, childList: true, characterData: true, attributes: true,
    attributeFilter: ['title', 'aria-label', 'class', 'data-a-target', 'data-test-selector',
      'data-target', 'role', 'href', 'data-live', 'data-status', 'data-state', 'loading', 'src', 'srcset']
  };

  function observe() {
    if (prefs.enabled) {
      observer.observe(document, watch);
    }
  }

  function process(records) {
    // Hide new numbers in the mutation microtask, before layout/paint. Coalesce
    // expensive list work to one pass per frame, even when Twitch inserts a shelf.
    let sort = false;
    const added = new Set();
    const update = new Set();
    let removed = false;
    for (const change of records) {
      const el = change.target.nodeType === 1 ? change.target : change.target.parentElement;
      if (el?.localName === 'img') {
        if (el.isConnected && (change.attributeName !== 'loading' || el.loading === 'lazy')) quietImages.scan(el);
        continue;
      }
      if (el?.localName === 'video') continue;
      if (el?.closest(ignored)) continue;
      if (prefs.disableViewerSort && quietSorting.changed(change)) sort = true;
      if (change.attributeName === 'href') continue;
      if (prefs.hideCounts && el?.isConnected) update.add(el);
      if (change.type === 'childList') {
        if (change.removedNodes.length) {
          removed = true;
          for (const n of change.removedNodes) quietImages.prune(n);
        }
        for (const n of change.addedNodes) {
          if (n.nodeType === 1 && n.isConnected && !n.matches(ignored)) added.add(n);
        }
      }
    }
    if (added.size) {
      for (const root of added) {
        let p = root.parentElement;
        while (p && !added.has(p)) p = p.parentElement;
        if (p) continue;
        quietImages.scan(root);
        if (prefs.hideCounts && root.localName !== 'img') quietCounts.scan(root);
      }
    }
    quietImages.flush();
    if (prefs.hideCounts) {
      for (const el of update) if (!added.has(el)) quietCounts.update(el);
      if (removed) quietCounts.clean();
    }
    if (sort && !frame) frame = requestAnimationFrame(reorder);
  }

  function reorder() {
    const pending = observer.takeRecords();
    if (pending.length) process(pending);
    frame = 0;
    observer.disconnect();
    try {
      if (prefs.enabled && prefs.disableViewerSort) quietSorting.run();
    } finally {
      observe();
    }
  }
  function apply(next) {
    if (!document.documentElement) {
      document.addEventListener('DOMContentLoaded', () => apply(next), {once:true});
      return;
    }
    const pending = observer.takeRecords();
    if (pending.length) process(pending);
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
    observer.disconnect();
    prefs = next;
    try {
      const hide = prefs.enabled && prefs.hideCounts;
      if (prefs.enabled) {
        quietImages.scan(document);
        quietImages.flush();
      } else quietImages.reset();
      document.documentElement.toggleAttribute('data-tq-off', !prefs.enabled);
      document.documentElement.toggleAttribute('data-tq-show', !hide);
      if (hide) quietCounts.scan(document);
      else quietCounts.clean(true);
      quietSorting.setActive(prefs.enabled && prefs.disableViewerSort, prefs.order);
      quietSorting.run(true);
      ready = true;
    } finally {
      observe();
    }
  }
  observe();
  followQuietSettings(apply).catch(() => {
    if (!ready) apply(quietDefaults);
  });
  window.addEventListener('pageshow', event => {
    if (event.persisted) chrome.storage.local.get(quietDefaults).then(raw => apply(quietSettings(raw)));
  });
})();
