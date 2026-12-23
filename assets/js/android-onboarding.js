(() => {
  if (!window.EpochLexAndroid || window.EpochLexOnboarding) return;
  const header = document.querySelector('.site-header .header-inner');
  if (!header || !document.currentScript?.src) return;
  const root = new URL('../../', document.currentScript.src);
  const termsKey = 'epochlex-android-terms-v1';
  const tourKey = 'epochlex-android-tour-v3';
  const progressKey = 'epochlex-android-tour-progress-v3';
  const read = key => { try { return localStorage.getItem(key); } catch (_) { return null; } };
  const save = (key, value) => { try { localStorage.setItem(key, value); } catch (_) {} };
  const remove = key => { try { localStorage.removeItem(key); } catch (_) {} };
  let acknowledged = read(termsKey) === '1';
  let toured = read(tourKey) === '1';

  // Every stop refers to a real app control. Cross-page stops use the actual
  // bundled routes and the entry URL resolved from the live dictionary.
  const steps = [
    { page: 'browse', selector: '.search-wrap', title: 'Search EpochLex', text: 'Type a term, acronym or phrase to find matching entries.' },
    { page: 'browse', selector: '.toolbar', title: 'Filter by category', text: 'Tap a category to narrow the dictionary. The four-dot icon restores all terms.' },
    { page: 'browse', selector: '#alpha-nav button', highlight: '#alpha-nav', title: 'Browse A–Z', text: 'Tap a letter or number to jump to its entries. Tap a term name to open its full entry.', entryNext: true, next: 'Open example' },
    { page: 'term', selector: '.pronunciation-button', fallbackSelector: '.browse-pronunciation-button', title: 'Explore a dictionary entry', text: 'Tap the speaker to hear pronunciation. Full entries include definitions, examples, related terms and available provenance and sources.', try: 'Listen', next: 'Categories' },
    { page: 'categories', selector: '.pwa-app-tab[href$="categories.html"]', title: 'Explore Categories', text: 'Use Categories to explore by subject. Choose a category card to browse its terms.', next: 'Word of the Day' },
    { page: 'word', selector: '#wotd-share', title: 'Word of the Day', text: 'The Word tab features a daily term. Read, listen, open its full entry, share the public link or explore previous words.', try: 'Try sharing', next: 'About & More' },
    { page: 'about', selector: '.pwa-more-links a', title: 'About & More', text: 'About explains the project. More includes The Experiment, Contribute and Methodology.', sheet: true },
    { page: 'about', selector: '.theme-toggle', title: 'Make it yours', text: 'Switch light or dark mode here. The question mark in the header reopens this guide and the terms of use.', try: 'Switch theme', next: 'Start browsing' }
  ];
  const routes = { browse: root.href, categories: new URL('categories.html', root).href, word: new URL('word-of-the-day/', root).href, about: new URL('about.html', root).href };
  function validTerm(value) {
    if (typeof value !== 'string') return null;
    try {
      const url = new URL(value, root);
      return url.origin === root.origin && url.pathname.startsWith(new URL('terms/', root).pathname) && /\/terms\/[^/]+\/$/.test(url.pathname) ? url.href : null;
    } catch (_) { return null; }
  }
  function getProgress() {
    try {
      const state = JSON.parse(read(progressKey));
      if (state && Number.isInteger(state.index) && state.index >= 0 && state.index < steps.length) return { index: state.index, entry: validTerm(state.entry) };
    } catch (_) {}
    return null;
  }
  const path = href => new URL(href, root).pathname.replace(/index\.html$/, '').replace(/\/$/, '');
  let state = getProgress() || { index: 0, entry: null };
  let index = state.index;
  let mode = 'help', initial = false, previousFocus = null, blocked = [], target = null, revision = 0, navigating = false;
  let repositionPending = false;

  const terms = '<p>EpochLex is an open-source, living reference for AI-era terminology.</p>' +
    '<h3>Using this reference</h3><p>Entries may change as language and evidence develop. Some research remains unresolved. Check the cited sources before relying on important claims. This is an educational reference, not professional advice. The installed app contains a build-time dictionary snapshot; external sources may require an internet connection.</p>' +
    '<h3>Sharing and reuse</h3><p>Original dictionary content is licensed under <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>: give appropriate attribution, link to the license and indicate changes. The software is licensed under MIT and provided as is. Third-party material retains its own rights and terms.</p>' +
    '<p class="el-guide-license"><a href="https://github.com/jeffthomasiii/dictionary-of-the-ai-era/blob/main/CONTENT-LICENSE.md">Content license</a> · <a href="https://github.com/jeffthomasiii/dictionary-of-the-ai-era/blob/main/LICENSE">Software license</a></p>';

  const help = document.createElement('button');
  help.type = 'button';
  help.className = 'el-guide-help';
  help.setAttribute('aria-label', 'Help and terms of use');
  help.setAttribute('aria-haspopup', 'dialog');
  help.title = 'Help and terms of use';
  help.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M9.2 9a2.8 2.8 0 1 1 4 2.5c-1 .6-1.2 1.2-1.2 2.3M12 17h.01"/></svg>';
  header.prepend(help);


  const overlay = document.createElement('div');
  overlay.className = 'el-guide-overlay';
  overlay.hidden = true;
  overlay.innerHTML = '<div class="el-tour-spot" aria-hidden="true" hidden></div><button class="el-tour-hit" type="button" tabindex="-1" aria-hidden="true" hidden></button><section class="el-guide-dialog" role="dialog" aria-modal="true" aria-labelledby="el-guide-title"><div class="el-guide-content"></div></section>';
  document.body.append(overlay);
  const dialog = overlay.querySelector('.el-guide-dialog');
  const body = overlay.querySelector('.el-guide-content');
  const spot = overlay.querySelector('.el-tour-spot');
  const hit = overlay.querySelector('.el-tour-hit');
  function button(action, label, primary = false) {
    return '<button type="button" data-action="' + action + '"' + (primary ? ' class="el-guide-primary"' : '') + '>' + label + '</button>';
  }
  function fill(kicker, title, content, actions) {
    body.innerHTML = '<p class="el-guide-kicker">' + kicker + '</p><h2 tabindex="-1" id="el-guide-title">' + title + '</h2><div class="el-guide-scroll">' + content + '</div><div class="el-guide-actions">' + actions + '</div>';
    body.querySelector('h2').focus({ preventScroll: true });
  }
  function blockBackground() {
    if (!overlay.hidden) return;
    previousFocus = document.activeElement;
    blocked = [...document.body.children].filter(el => el !== overlay && !['SCRIPT','STYLE','LINK'].includes(el.tagName)).map(el => ({ el, inert: el.inert, hidden: el.getAttribute('aria-hidden') }));
    blocked.forEach(({ el }) => { el.inert = true; el.setAttribute('aria-hidden', 'true'); });
    overlay.hidden = false;
  }
  function resetSpot() {
    target = null; spot.hidden = true; hit.hidden = true;
    dialog.style.removeProperty('left'); dialog.style.removeProperty('top'); dialog.style.removeProperty('--el-tour-arrow-x');
    dialog.removeAttribute('data-side');
  }
  function closeSheet() {
    const sheet = document.querySelector('.pwa-more-sheet');
    if (sheet && !sheet.hidden) sheet.querySelector('.pwa-more-close')?.click();
  }
  function close() {
    revision++; navigating = false;
    if (mode === 'tour') closeSheet();
    resetSpot(); overlay.hidden = true; overlay.classList.remove('el-guide-context');
    document.documentElement.classList.remove('el-guide-open', 'el-guide-touring');
    blocked.forEach(({ el, inert, hidden }) => {
      el.inert = inert;
      if (hidden === null) el.removeAttribute('aria-hidden'); else el.setAttribute('aria-hidden', hidden);
    });
    blocked = [];
    (previousFocus && previousFocus !== document.body ? previousFocus : help).focus({ preventScroll: true });
  }
  function showModal(next, first = false) {
    revision++; blockBackground(); resetSpot();
    mode = next; initial = first;
    overlay.classList.remove('el-guide-context');
    document.documentElement.classList.remove('el-guide-touring');
    document.documentElement.classList.add('el-guide-open');
    if (next === 'terms') {
      fill(first ? 'Terms of use' : 'EpochLex', first ? 'Welcome to EpochLex' : 'Terms of use', terms,
        first ? button('exit','Exit app') + button('accept','Acknowledge & continue',true) : button('help','Back') + button('close','Done',true));
    } else {
      fill('EpochLex','Help & guide','<p>Take a guided walkthrough of the real app or review the terms of use.</p><div class="el-guide-menu">' + button('tour','How to use EpochLex') + button('terms','Terms of use') + '</div>',button('close','Done',true));
    }
  }
  function saveProgress() { state.index = index; save(progressKey, JSON.stringify(state)); }
  function finish(goHome = false) {
    toured = true; save(tourKey, '1'); remove(progressKey); close();
    if (goHome && path(location.href) !== path(routes.browse)) location.replace(routes.browse);
  }
  function start() { state = { index: 0, entry: null }; goto(0); }
  function waitFor(selector, token) {
    return new Promise(resolve => {
      const deadline = Date.now() + 6500;
      function check() {
        if (token !== revision) return resolve(null);
        const node = document.querySelector(selector);
        if (node && node.getClientRects().length && node.getBoundingClientRect().width > 0) return resolve(node);
        if (Date.now() >= deadline) return resolve(null);
        setTimeout(check, 80);
      }
      check();
    });
  }

  // Put the callout in the available space above or below the real target.
  // A large shadow dims the rest of the screen without cloning any app UI.
  function position() {
    if (overlay.hidden || mode !== 'tour' || !target || !target.isConnected) return;
    const rect = target.getBoundingClientRect();
    const w = document.documentElement.clientWidth, h = window.innerHeight;
    const pad = 5, margin = 10, gap = 15;
    const left = Math.max(3, Math.min(w - 3, rect.left - pad));
    const right = Math.max(left, Math.min(w - 3, rect.right + pad));
    const top = Math.max(3, Math.min(h - 3, rect.top - pad));
    const bottom = Math.max(top, Math.min(h - 3, rect.bottom + pad));
    if (right - left < 2 || bottom - top < 2) { spot.hidden = true; hit.hidden = true; return; }
    spot.hidden = false;
    hit.hidden = !(steps[index].action || steps[index].try);
    for (const element of [spot, hit]) Object.assign(element.style, { left: left + 'px', top: top + 'px', width: (right-left) + 'px', height: (bottom-top) + 'px' });
    const cardWidth = dialog.offsetWidth;
    const cardHeight = dialog.offsetHeight;
    const center = (left + right) / 2;
    const x = Math.max(margin, Math.min(w - cardWidth - margin, center - cardWidth / 2));
    const above = top - margin - gap, below = h - bottom - margin - gap;
    const side = below >= cardHeight || below >= above ? 'below' : 'above';
    const y = side === 'below' ? bottom + gap : top - cardHeight - gap;
    dialog.style.left = x + 'px';
    dialog.style.top = Math.max(margin, Math.min(h - cardHeight - margin, y)) + 'px';
    dialog.style.setProperty('--el-tour-arrow-x', Math.max(15, Math.min(cardWidth - 15, center - x)) + 'px');
    dialog.dataset.side = (side === 'below' ? below : above) >= cardHeight ? side : 'overlap';
  }
  function queuePosition() {
    if (repositionPending || mode !== 'tour' || overlay.hidden) return;
    repositionPending = true;
    requestAnimationFrame(() => { repositionPending = false; position(); });
  }
  function goToTarget(node) {
    const rect = node.getBoundingClientRect();
    const top = document.querySelector('.site-header')?.getBoundingClientRect().bottom || 0;
    const bottom = document.querySelector('.pwa-app-nav')?.getBoundingClientRect().top || window.innerHeight;
    if (!node.closest('.site-header,.pwa-app-nav,.pwa-more-sheet') && (rect.top < top+8 || rect.bottom > bottom-8)) {
      node.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' });
    }
  }
  function controls(step, ready, loading = false) {
    return button('skip','Skip tour') + (index ? button('previous','Back') : '') +
      (ready && step.try ? button('try',step.try) : '') + (loading ? '<button type="button" disabled class="el-guide-primary">Loading…</button>' : button('next', (ready ? step.next : null) || (index === steps.length-1 ? 'Done' : 'Next'),true));
  }
  async function goto(next) {
    if (navigating) return;
    if (next < 0) { finish(); return; }
    if (next >= steps.length) { finish(true); return; }
    index = next; const step = steps[index];
    // Resolve a real entry from Browse; if the corpus hasn't loaded, explain
    // pronunciation on the Browse card instead of redirecting or adding a stop.
    const dest = step.page === 'term' ? (state.entry || routes.browse) : routes[step.page];
    const selector = step.page === 'term' && !state.entry ? step.fallbackSelector : step.selector;
    saveProgress();
    mode = 'tour'; initial = false;
    blockBackground(); resetSpot(); overlay.classList.add('el-guide-context');
    document.documentElement.classList.remove('el-guide-open');
    document.documentElement.classList.add('el-guide-touring');
    const token = ++revision;
    if (!step.sheet) closeSheet();
    fill('Guide · ' + (index + 1) + ' of ' + steps.length, step.title, '<p>' + step.text + '</p>', controls(step,false,true));
    if (path(location.href) !== path(dest)) {
      navigating = true;
      // Replace guided navigation so Android Back does not fill with tour history.
      location.replace(dest); return;
    }
    if (step.sheet) {
      const sheet = document.querySelector('.pwa-more-sheet');
      if (sheet?.hidden) document.querySelector('.pwa-app-more')?.click();
    }
    const node = await waitFor(selector, token);
    if (token !== revision) return;
    if (!node) {
      fill('Guide · ' + (index + 1) + ' of ' + steps.length,step.title,'<p>This control is not available on this screen right now. You can continue the tour.</p>',controls(step,false));
      return;
    }
    target = step.highlight ? (document.querySelector(step.highlight) || node) : node;
    goToTarget(target);
    fill('Guide · ' + (index + 1) + ' of ' + steps.length, step.title, '<p>' + step.text + '</p>',controls(step,true));
    if (step.action || step.try) {
      hit.hidden = false; hit.setAttribute('aria-label', step.try || step.next || 'Continue');
    }
    requestAnimationFrame(() => { if (token === revision) { position(); requestAnimationFrame(queuePosition); } });
  }
  function advance() {
    const step = steps[index];
    if (step.entryNext) state.entry = validTerm(document.querySelector('#dictionary .term-name a')?.href);
    goto(index+1);
  }
  function tryAction() {
    const step = steps[index];
    if (step.try) target?.click();
    else if (step.action) advance();
  }
  function handleBack() {
    if (overlay.hidden) return false;
    if (navigating) return true;
    if (mode === 'terms' && initial) window.EpochLexAndroid.exitApp();
    else if (mode === 'tour') { if (index > 0) goto(index-1); else finish(); }
    else if (mode === 'terms') showModal('help');
    else close();
    return true;
  }
  help.addEventListener('click', () => showModal('help'));
  hit.addEventListener('click', tryAction);
  overlay.addEventListener('click', event => {
    const action = event.target.closest('[data-action]')?.dataset.action;
    if (!action || navigating) return;
    switch (action) {
      case 'exit': window.EpochLexAndroid.exitApp(); break;
      case 'accept': acknowledged = true; save(termsKey,'1'); if (!toured) start(); else close(); break;
      case 'tour': start(); break;
      case 'terms': showModal('terms'); break;
      case 'help': showModal('help'); break;
      case 'next': advance(); break;
      case 'previous': goto(index-1); break;
      case 'try': tryAction(); break;
      case 'skip': finish(); break;
      case 'close': close(); break;
    }
  });
  document.addEventListener('keydown', event => {
    if (overlay.hidden) return;
    if (event.key === 'Escape') { event.preventDefault(); event.stopImmediatePropagation(); handleBack(); }
    if (event.key === 'Tab') {
      const focusable = [...overlay.querySelectorAll('a[href],button')].filter(el => !el.hidden && !el.disabled && el.tabIndex !== -1 && el.getClientRects().length);
      const current = focusable.indexOf(document.activeElement);
      if (event.shiftKey && current <= 0) { event.preventDefault(); focusable.at(-1)?.focus(); }
      else if (!event.shiftKey && (current < 0 || current === focusable.length-1)) { event.preventDefault(); focusable[0]?.focus(); }
    }
  }, true);
  window.addEventListener('resize', queuePosition);
  window.addEventListener('scroll', queuePosition, { passive: true });
  window.visualViewport?.addEventListener('resize', queuePosition);
  window.EpochLexOnboarding = { handleBack };
  // An older tour index must never carry into the shorter sequence.
  remove('epochlex-android-tour-progress-v2');
  if (!acknowledged) { remove(progressKey); showModal('terms',true); }
  else if (getProgress()) goto(index);
  else if (!toured) start();
})();
