'use strict';

const quietCounts = (() => {
  const numeric = String.raw`[\d٠-٩０-９]+(?:[.,'’\s][\d٠-٩０-９]+)*(?:\s*(?:[kmbкм]|тыс\.?|млн\.?|млрд\.?|mil|mio\.?|万|萬|億|천|만))?\+?`;
  const viewers = String.raw`(?:live viewers?|viewers?|watching(?: now)?|зрител(?:ь|я|ей|и)|чел(?:овек[а]?)?\.?\s+смотрят|spectateurs?|espectador(?:es)?|zuschauer(?:innen)?|spettator[ei]|widzów|izleyici|kijkers|시청자|人が視聴中|位觀眾|名の視聴者)`;
  const amount = new RegExp('^' + numeric + '$', 'iu');
  const metric = new RegExp(
    '^(?:' + numeric + '\\s*' + viewers + '|(?:' + viewers +
    '|смотрят(?: сейчас)?|сейчас смотрят|watching now)\\s*[:：]?\\s*' + numeric + ')$', 'iu');
  const description = '[data-test-selector="stream-info-card-component__description"]';
  const status = '[data-a-target="side-nav-live-status"],.side-nav-card__live-status';
  const contexts = [
    '.carousel-metadata',
    '.search-results','.search-result-card','.search-result-card__info',
    '[data-a-target*="search-result"]','.stream-info-card__body',
    '.channel-info-content','.side-nav-card__tooltip','.tw-tooltip',
    '[data-a-target="nav-search-item"]','.search-item__with-image',
    '.online-side-nav-channel-tooltip__body','.offline-side-nav-channel-tooltip__body',
    '.channel-info-tooltip','.stream-info-tooltip','.preview-card-tooltip',
    '[role="tooltip"]','[data-a-target="hover-card"]','.hover-card',
    '.channel-preview','.video-player__overlay','[data-a-target="stream-info"]',
    '[data-a-target="viewer-stats"]','[data-a-target="channel-info"]',
    '.live-channel-card','.stream-card','.tw-stat','.online-widget',
    '[data-test-selector="channel-card"]','[data-a-target="channel-card"]',
    '[data-a-target="live-channel-card"]','[data-a-target="stream-preview"]',
    '[data-a-target="preview-card"]','[data-a-target*="hover-card"]',
    '[data-a-target="animated-channel-viewers-count"] + p'
  ].join(',');
  const mobile = location.hostname === 'm.twitch.tv';
  const direct = [
    '.tw-media-card-stat', '.tw-stat__value', '[data-a-target="tw-stat-value"]',
    '[data-a-target="preview-card-viewers"]',
    '.online-side-nav-channel-tooltip__text',
    '[aria-label*="viewer" i]:not(:has(> *)),[aria-label*="зрител"]:not(:has(> *))',
    '[title*="viewer" i]:not(:has(> *)),[title*="зрител"]:not(:has(> *))',
    '[role=tooltip]', '.tw-tooltip', '.tw-stat', description,
    '[data-a-target="animated-channel-viewers-count"] ~ p',
    '[data-tq-count]'
  ].join(',');
  const regions = contexts + ',' + status + ',[data-a-target="preview-card-image-link"]';
  const leaf = 'p,span,strong,div,a';
  const regionNodes = ':is(' + leaf + '):not(:has(> *)),p:has(> strong,> span)';
  function candidate(el) {
    if (el.matches(direct)) return true;
    if (el.matches(regionNodes) && el.parentElement?.closest(regions)) return true;
    return (el.hasAttribute('title') || el.hasAttribute('aria-label')) && el.matches(contexts);
  }
  const excluded = [
    '.game-card,.directory-header-new__info,.directory-header,[class*="directoryGamesItem"]',
    '[data-target="directory-page__card-container"],[data-a-target="game-card"],[data-a-target="category-card"]',
    'a[href^="/directory/category/"],a[href^="/directory/game/"],a[href^="/directory/event/"]',
    'h1,h2,h3,h4,h5,h6,textarea,input,[contenteditable=true],[role=log]',
    '.chat-line__message,.chat-scrollable-area__message-container,.tw-tag,[data-a-target="stream-title"]',
    '[data-a-target="preview-card-title-link"],[data-a-target="preview-card-channel-link"]',
    '[data-test-selector="stream-info-card-component__subtitle"],.about-section__panel--content',
    '[data-a-target="side-nav-title"],[data-a-target="tw-card-title"],[data-a-target="player-info-game-name"]',
    '[data-a-target="preview-card-game-link"],[data-a-target="side-nav-card-metadata"]'
  ].join(',');
  const touched = new Map();

  // Keep the original value only while our replacement is still present.
  // This also handles a React component recycling its text node for another stream.
  function edit(node, key, replace) {
    const current = key ? node.getAttribute(key) : node.data;
    const edits = touched.get(node) || new Map();
    const before = edits.get(key);
    const original = before && before.updated === current ? before.original : current;
    const updated = original ? replace(original) : original;
    if (original !== updated) edits.set(key, { original, updated });
    else edits.delete(key);
    if (edits.size) touched.set(node, edits);
    else touched.delete(node);
    if (current !== updated) {
      if (key) node.setAttribute(key, updated);
      else node.data = updated;
    }
  }

  function plain(s) {
    return s.replace(/[\u200b\u200e\u200f\u2066-\u2069]/g, '').trim();
  }

  function stripPart(s) {
    const parts = s.split(/(\s*[·•|–—]\s*|,\s+(?!\d))/u);
    const i = parts.findIndex(v => metric.test(plain(v)));
    if (i < 0) return s;
    parts.splice(i ? i - 1 : 0, 2);
    return parts.join('');
  }

  // React can render "Live", the divider and the audience in separate text
  // nodes. Preserve each node so Twitch can update it on the next hover.
  function stripLine(el) {
    const nodes = [...el.childNodes].filter(n => n.nodeType === Node.TEXT_NODE);
    if (!nodes.length) return;
    const original = nodes.map(node => {
      const previous = touched.get(node)?.get('');
      return previous?.updated === node.data ? previous.original : node.data;
    }).join('');
    const updated = stripPart(original);
    if (updated === original) {
      for (const n of nodes) if (touched.has(n)) edit(n, '', s => s);
    } else {
      nodes.forEach((n, i) => edit(n, '', () => i === 0 ? updated : ''));
    }
  }

  function mark(el, hide) {
    if (el.hasAttribute('data-tq-count') !== hide) el.toggleAttribute('data-tq-count', hide);
  }

  function inspect(el) {
    if (el.closest(excluded)) {
      mark(el, false);
      return;
    }
    if (el.matches(description)) {
      // The game is a separate link inside this paragraph in the embedded player.
      for (const node of el.childNodes) {
        if (node.nodeType !== Node.TEXT_NODE) continue;
        edit(node, '', s => metric.test(plain(s).replace(/^(?:for|для|на)\s+/iu, '')) ? '' : stripPart(s));
      }
      return;
    }

    const text = plain(el.textContent);
    let hide = metric.test(text);
    // The LIVE label distinguishes a localized stream stat from recorded views.
    if (!hide && /\p{Nd}/u.test(text)) {
      hide = (el.matches('.tw-media-card-stat') && !/[:：]/.test(text) &&
          !!el.closest('article')?.querySelector('.tw-channel-status-text-indicator') &&
          !/(?:views\b|просмотр|followers?\b|фолловер)/iu.test(text));
    }
    if (!hide && amount.test(text)) {
      hide = !!el.closest(status) ||
        el.matches('[data-a-target="preview-card-viewers"]') ||
        (mobile && el.matches('[data-a-target="tw-stat-value"]') &&
          !!el.closest('button:is([aria-label*="channel metadata" i],[aria-label*="Метаданные" i])') &&
          !!el.closest('.tw-stat')?.querySelector('.tw-stat__icon')) ||
        ['title', 'aria-label'].some(k => metric.test(plain(el.getAttribute(k) || '')));
    }
    mark(el, hide);
    if (!hide && !el.children.length && (/[·•|]/.test(text) || touched.has(el.firstChild)) &&
        el.closest(contexts + ',' + status + ',.online-side-nav-channel-tooltip__text')) {
      stripLine(el);
    }
    if (!hide) {
      for (const key of ['title','aria-label']) {
        if (el.hasAttribute(key)) edit(el, key, stripPart);
      }
    }
  }

  function scan(root) {
    // Locate the metadata containers once. Matching a descendant selector
    // against every div in a large shelf repeatedly walks the same ancestors.
    const element = root.nodeType === Node.ELEMENT_NODE;
    if (element && candidate(root)) inspect(root);
    if (!root.childElementCount) return;
    const found = new Set(root.querySelectorAll(direct));
    const within = element && root.closest(regions);
    for (const region of within ? [root] : root.querySelectorAll(regions)) {
      if (!within && (region.hasAttribute('title') || region.hasAttribute('aria-label')) &&
          region.matches(contexts)) found.add(region);
      for (const el of region.querySelectorAll(regionNodes)) found.add(el);
    }
    for (const el of found) inspect(el);
  }
  function update(el) {
    const nearby = el.closest(description + ',p:has(> strong)');
    if (nearby && candidate(nearby)) inspect(nearby);
    if (nearby !== el && candidate(el)) inspect(el);
  }
  function clean(all = false) {
    for (const [node, edits] of touched) {
      if (all || !node.isConnected) {
        for (const key of edits.keys()) edit(node, key, s => s);
      }
    }
    if (all) {
      document.querySelectorAll('[data-tq-count]').forEach(e => mark(e, false));
    }
  }
  return { scan, update, clean };
})();
