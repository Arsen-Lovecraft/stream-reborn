'use strict';

const quietSorting = (() => {
  const sidebar = '.side-nav-card,[data-a-target="side-nav-card"],a.side-nav-card__link';
  const sideArea = '.side-nav-section,[data-a-target="side-nav-bar"],.side-nav,' + sidebar;
  const anchors = [
    'article', '.game-card', sidebar,
    '.search-result-card', '[data-a-target="channel-card"]', '.live-channel-card',
    '.stream-card', '[data-test-selector="channel-card"]', '.preview-card',
    'a[data-a-target="preview-card-channel-link"]'
  ].join(',');
  const groups = [
    '.tw-tower', '.tw-transition-group', '[role="list"]', '.side-nav-section',
    '[data-target="directory-container"]', '.search-results', '.channel-list',
    '.stream-grid', '.shelf', 'ul', 'ol'
  ].join(',');
  const controls = [
    '#browse-sort-drop-down', '#browse-sort-drop-down-list',
    '[data-a-target*="sort" i]', '[data-test-selector*="sort" i]',
    'select[name*="sort" i]', 'select[id*="sort" i]', '[role=listbox]', '[role=menu]'
  ].join(',');
  const options = 'option,[role=option],[role=menuitemradio],[role=menuitem]';
  const trigger = 'button,[role=combobox]';
  const audience = /(?:\bviewers?\b|\bviewer[_ -]?count\b|зрител|аудитори|spectateur|espectador|zuschauer|spettator|視聴者|시청자)/iu;
  const recent = /(?:recently started|время обновления|недавно нача|дате начала)/iu;
  const collator = new Intl.Collator(['ru','en'], { numeric: true, sensitivity: 'base' });
  const snapshots = new Map();
  const nativeSelects = new Map();
  let active = false;
  let mode = 'alpha';

  function choice(el) {
    return audience.test([el.textContent, el.getAttribute('aria-label'), el.getAttribute('value'),
      el.getAttribute('data-a-target')].join(' '));
  }
  function inSortMenu(el) {
    return el.closest('#browse-sort-drop-down-list,[data-a-target*="sort" i],'+
      '[data-test-selector*="sort" i],select[name*="sort" i],select[id*="sort" i]') ||
      /sort|сортир/iu.test(el.closest('[role=listbox],[role=menu]')?.getAttribute('aria-label') || '');
  }
  function label() {
    const ru = /^ru/i.test(document.documentElement.lang || navigator.language);
    return mode === 'alpha' ? (ru ? 'А–Я · локально' : 'A–Z · local')
      : (ru ? 'Вразброс · локально' : 'Shuffled · local');
  }
  function updateControls() {
    const menu = document.getElementById('browse-sort-drop-down');
    const keepRecent = !!menu && recent.test(menu.textContent);
    for (const el of document.querySelectorAll(options)) {
      if (!inSortMenu(el) && !el.hasAttribute('data-tq-choice')) continue;
      el.toggleAttribute('data-tq-choice', !!inSortMenu(el) && choice(el));
    }
    for (const el of document.querySelectorAll('select')) {
      if (!inSortMenu(el)) continue;
      if (el.selectedOptions[0]?.hasAttribute('data-tq-choice')) {
        const alternative = [...el.options].find(o => !o.disabled && !o.hasAttribute('data-tq-choice'));
        if (alternative) {
          nativeSelects.set(el, [el.selectedOptions[0], alternative]);
          el.value = alternative.value;
        }
      }
    }
    for (const el of document.querySelectorAll(trigger)) {
      if (!el.matches(controls) && !el.hasAttribute('data-tq-label')) continue;
      if ((el === menu && /recommended|рекомендован/iu.test(el.textContent)) || choice(el)) {
        el.setAttribute('data-tq-label', label());
      } else el.removeAttribute('data-tq-label');
    }
    return keepRecent;
  }

  // Hidden listbox options may still be reachable via React's active descendant.
  function guard(event) {
    if (!active || !(event.target instanceof Element)) return;
    const target = event.target;
    const option = target.closest(options);
    if (event.type === 'change' && target.matches('select') && inSortMenu(target)) {
      if (!target.selectedOptions[0]?.hasAttribute('data-tq-choice')) {
        nativeSelects.delete(target);
        return;
      }
      updateControls();
    } else if (option && inSortMenu(option) && choice(option)) {
      // Ignore synthetic clicks on hidden options too.
    } else if (event.type === 'keydown' && target.closest('#browse-sort-drop-down') &&
               ['Enter', ' '].includes(event.key)) {
      const current = document.getElementById(target.closest('#browse-sort-drop-down')
        .getAttribute('aria-activedescendant'));
      if (!current?.hasAttribute('data-tq-choice')) return;
    } else return;
    event.preventDefault();
    event.stopImmediatePropagation();
  }
  const events = ['click','keydown','change'];
  function setActive(value, order) {
    mode = order;
    if (active === value) return;
    active = value;
    for (const type of events) {
      if (value) window.addEventListener(type, guard, true);
      else window.removeEventListener(type, guard, true);
    }
    if (value) return;
    for (const [parent, state] of snapshots) restore(parent, state);
    snapshots.clear();
    for (const [select, [original, replacement]] of nativeSelects) {
      if (select.selectedOptions[0] === replacement && select.contains(original)) original.selected = true;
    }
    nativeSelects.clear();
    for (const attr of ['data-tq-choice','data-tq-label','data-tq-order']) {
      document.querySelectorAll('[' + attr + ']').forEach(el => el.removeAttribute(attr));
    }
  }

  // Deterministic shuffle of identities. Updating a count, inserting a new card
  // or navigating away and back cannot change two existing cards' relative order.
  function shuffleKey(key) {
    let n = 0x811c9dc5;
    for (let i = 0; i < key.length; i++) n = Math.imul(n ^ key.charCodeAt(i), 0x01000193);
    n = Math.imul(n ^ n >>> 16, 0x7feb352d);
    n = Math.imul(n ^ n >>> 15, 0x846ca68b);
    return (n ^ n >>> 16) >>> 0;
  }
  function identity(card) {
    if (card.closest('.featured-content-carousel,[data-a-target="featured-item"],[role=log]')) return;
    const links = card.matches('a[href]') ? [card] : card.querySelectorAll('a[href]');
    let category;
    for (const a of links) {
      const path = a.getAttribute('href');
      const channel = path.match(/^(?:https:\/\/(?:www\.|m\.)?twitch\.tv)?\/([\w]+)(?:\/home)?\/?(?:[?#].*)?$/i);
      if (channel && !/^(?:directory|videos|search|downloads|settings|subscriptions|friends|wallet|turbo|following|clips)$/i.test(channel[1])) {
        if (card.matches('article') && card.querySelector('a[href^="/videos/"],a[href*="/clip/"]') &&
            !card.querySelector('.tw-channel-status-text-indicator')) return;
        return {kind:'channel', key:channel[1].toLowerCase()};
      }
      if (/^\/directory\/(?:game|category|event)\//i.test(path)) category = path;
    }
    if (category && (card.matches('.game-card') || card.querySelector('h2,h3,[data-a-target=tw-card-title]'))) {
      const name = card.querySelector('h2,h3,[data-a-target=tw-card-title]')?.textContent.trim();
      return {kind:'game', key:(name || category).toLowerCase()};
    }
    const name = card.querySelector('[data-a-target="side-nav-title"],[data-a-target="preview-card-channel-link"]')?.textContent.trim();
    if (name) return {kind:'channel', key:name.toLowerCase()};
  }

  const offline = '[data-live="false"],[data-status="offline"],[data-state="offline"],.side-nav-card--offline,.side-nav-card__offline-status,[data-a-target="side-nav-offline-status"]';
  const live = '[data-live="true"],[data-status="live"],[data-state="live"],.tw-channel-status-indicator,[data-a-target="side-nav-live-status"],.side-nav-card__live-status';
  function isOffline(card) {
    if (card.matches(offline) || card.querySelector(offline)) return true;
    const status = card.querySelector(live);
    if (status) return /^(?:offline|не в сети|не в эфире|офлайн|оффлайн)/iu.test(status.textContent.trim());
    if (card.matches(live)) return false;
    // Collapsed navigation only has a hidden description beside the avatar.
    const caption = card.querySelector('a > p, :scope > p')?.textContent || '';
    return !/^(?:live\b|прямая трансляция|в эфире)/iu.test(caption.trim());
  }

  function collect(sideOnly) {
    const lists = new Map();
    for (const card of document.querySelectorAll(sideOnly ? sidebar : anchors)) {
      if (card.parentElement?.closest(anchors)) continue;
      const item = identity(card);
      if (!item) continue;
      item.side = card.matches(sidebar);
      item.offline = item.side && isOffline(card);
      let slot = card;
      // Only climb single-card wrappers. Never cross a shelf, heading or list.
      for (let i = 0; i < 10; i++) {
        const parent = slot.parentElement;
        if (!parent || parent.matches('body,main,nav,aside,header,footer')) break;
        if (parent.matches('section') && !parent.matches(groups) && !slot.matches(anchors)) break;
        if (parent.matches(groups) || parent.childElementCount > 1) {
          if (!lists.has(parent)) lists.set(parent, new Map());
          lists.get(parent).set(slot, item);
          break;
        }
        slot = parent;
      }
    }
    return lists;
  }

  // Only siblings move. Keep React nodes, focus, click handlers, ads, empty
  // slots and pagination sentinels. Never clone or rebuild a Twitch subtree.
  function arrange(parent, sequence, movable) {
    if (sequence.length !== parent.childElementCount || sequence.some(el => el.parentElement !== parent)) return;
    let next = null;
    for (let i = sequence.length - 1; i >= 0; --i) {
      const el = sequence[i];
      if (movable.has(el) && el.nextElementSibling !== next) {
        if (parent.moveBefore) parent.moveBefore(el, next);
        else parent.insertBefore(el, next);
      }
      next = el;
    }
  }
  function restore(parent, state) {
    for (const el of state.movable) el.removeAttribute('data-tq-order');
    if (!parent.isConnected) return;
    const present = state.source.filter(el => el.parentElement === parent);
    if (present.length === parent.childElementCount) arrange(parent, present, state.movable);
  }

  // Records here only come from the page. The observer is paused during our moves.
  function record(change) {
    const state = snapshots.get(change.target);
    if (!state || change.type !== 'childList') return;
    const incoming = [...change.addedNodes].filter(n => n.nodeType === 1);
    const removed = new Set([...change.removedNodes, ...incoming]);
    for (const el of removed) {
      if (state.movable.delete(el)) el.removeAttribute('data-tq-order');
    }
    state.source = state.source.filter(n => !removed.has(n));
    let index = state.source.indexOf(change.nextSibling);
    if (index < 0) index = change.previousSibling ? state.source.length : 0;
    state.source.splice(index, 0, ...incoming);
  }

  let fullPending = false;
  let sidePending = false;
  let controlsPending = false;
  let keepRecent = false;

  function run(force = false) {
    if (!active) return;
    if (force || controlsPending || fullPending) {
      const recentNow = updateControls();
      fullPending ||= recentNow !== keepRecent;
      keepRecent = recentNow;
    }
    controlsPending = false;
    if (!force && !fullPending && !sidePending) return;
    const sideOnly = !force && !fullPending;
    fullPending = sidePending = false;
    const lists = collect(sideOnly);
    for (const [parent,state] of snapshots) {
      if (sideOnly && !state.side && parent.isConnected) continue;
      if (!parent.isConnected || !lists.has(parent) || lists.get(parent).size < 2 ||
          (keepRecent && parent.closest('main'))) {
        restore(parent, state);
        snapshots.delete(parent);
      }
    }
    for (const [parent, entries] of lists) {
      if (entries.size < 2 || (keepRecent && parent.closest('main'))) continue;
      let state = snapshots.get(parent);
      if (!state) {
        state = {source:[...parent.children], movable:new Set(), side:entries.values().next().value.side};
        snapshots.set(parent, state);
      }
      const desired = state.source.slice();
      const slots = new Map();
      for (const [index, el] of desired.entries()) {
        const item = entries.get(el);
        if (!item) {
          el.removeAttribute('data-tq-order');
          continue;
        }
        if (!slots.has(item.kind)) slots.set(item.kind, []);
        slots.get(item.kind).push({el,index,key:item.key,offline:item.offline});
        state.movable.add(el);
      }
      for (const items of slots.values()) {
        const positions = items.map(i => i.index);
        const orders = items.map(i => Number(i.el.style.order) || 0).sort((a,b) => a-b);
        items.sort((a,b) => Number(a.offline) - Number(b.offline) ||
          (mode === 'random' ? shuffleKey(a.key) - shuffleKey(b.key) : 0) ||
          collator.compare(a.key,b.key) || a.key.localeCompare(b.key));
        items.forEach(({el}, i) => {
          desired[positions[i]] = el;
          const value = String(orders[i]);
          if (el.getAttribute('data-tq-order') !== value) el.setAttribute('data-tq-order', value);
        });
      }
      arrange(parent, desired, state.movable);
    }
    for (const el of nativeSelects.keys()) if (!el.isConnected) nativeSelects.delete(el);
  }
  const relevant = anchors + ',' + controls + ',[data-tq-order]';
  function changed(change) {
    record(change);
    // A scheduled full pass already covers the other shelves and controls.
    // Only the original sibling order still needs to be recorded.
    if (fullPending) return true;
    const el = change.target.nodeType === 1 ? change.target : change.target.parentElement;
    if (el?.closest(controls)) return controlsPending = true;
    if (el?.closest(sideArea) || snapshots.get(el)?.side) {
      // Audience updates must never cause ranking work. A live/offline
      // transition can change the icon, status markup or accessible caption.
      if (change.type === 'attributes') {
        if (el.matches(sidebar + ',' + live + ',' + offline) ||
            change.attributeName.startsWith('data-')) return sidePending = true;
        return false;
      }
      if (change.type === 'childList' &&
          ([...change.addedNodes, ...change.removedNodes].some(n => n.nodeType === 1))) return sidePending = true;
      if (el.matches('a > p, .side-nav-card > p, [data-a-target="side-nav-title"],' + live)) return sidePending = true;
      return false;
    }
    if (snapshots.has(el) && change.type === 'childList') return fullPending = true;
    if (change.type === 'attributes') {
      if (change.attributeName === 'href' && el.closest(anchors)) return fullPending = true;
      return false;
    }
    if (el?.closest('h2,h3')?.closest(anchors)) return fullPending = true;
    if (change.type !== 'childList') return false;
    for (const n of [...change.addedNodes, ...change.removedNodes]) {
      if (n.nodeType === 1 && (n.matches(relevant) || n.querySelector(relevant) ||
          (el?.closest(anchors) && (n.matches('a') || n.querySelector('a'))))) return fullPending = true;
    }
    return false;
  }
  return { setActive, changed, run };
})();
