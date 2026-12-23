(() => {
  // This experience belongs to the installed Android app, not the website/PWA.
  if (!window.EpochLexAndroid || window.EpochLexOnboarding) return;
  const header = document.querySelector('.site-header .header-inner');
  if (!header) return;

  const termsKey = 'epochlex-android-terms-v1';
  const tourKey = 'epochlex-android-tour-v1';
  const read = key => { try { return localStorage.getItem(key) === '1'; } catch (_) { return false; } };
  const save = key => { try { localStorage.setItem(key, '1'); } catch (_) {} };
  let acknowledged = read(termsKey);
  let toured = read(tourKey);
  const icons = {
    help: '<circle cx="12" cy="12" r="9"/><path d="M9.2 9a2.8 2.8 0 1 1 4 2.5c-1 .6-1.2 1.2-1.2 2.3M12 17h.01"/>',
    search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 5 5"/>',
    categories: '<rect x="4" y="4" width="6" height="6" rx="1"/><rect x="14" y="4" width="6" height="6" rx="1"/><rect x="4" y="14" width="6" height="6" rx="1"/><rect x="14" y="14" width="6" height="6" rx="1"/>',
    speaker: '<path d="M4 9h4l5-4v14l-5-4H4zM16 9a4 4 0 0 1 0 6M19 6a8 8 0 0 1 0 12"/>',
    book: '<path d="M3.5 5.5c3-.8 5.8-.3 8.5 1.4v12c-2.7-1.7-5.5-2.2-8.5-1.4zM20.5 5.5c-3-.8-5.8-.3-8.5 1.4v12c2.7-1.7 5.5-2.2 8.5-1.4z"/>',
    share: '<circle cx="18" cy="5" r="2.5"/><circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="19" r="2.5"/><path d="m8.2 10.7 7.6-4.4m-7.6 7 7.6 4.4"/>',
    more: '<circle cx="5" cy="12" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="19" cy="12" r="1.4"/>',
    theme: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M19 5l-1.5 1.5m-11 11L5 19"/>'
  };
  const icon = name => '<svg viewBox="0 0 24 24" aria-hidden="true">' + icons[name] + '</svg>';
  const feature = (name, title, description) => '<div class="el-guide-feature">' + icon(name) + '<div><strong>' + title + '</strong><p>' + description + '</p></div></div>';
  const steps = [
    {
      title: 'Browse & search',
      intro: 'Find a term by name or explore the dictionary at your own pace.',
      content: feature('search', 'Search EpochLex', 'Enter a word, acronym or phrase in the search field to narrow the results.') +
        feature('categories', 'Filter and browse A–Z', 'Tap a category icon to filter the list; use the all-categories icon to reset it. Tap a letter to jump to that section.')
    },
    {
      title: 'Explore categories',
      intro: 'Choose a subject area in the Categories tab. A term can belong to more than one category.',
      content: '<ul class="el-guide-categories"><li data-category="culture">Culture &amp; Slang</li><li data-category="work">Ways of Working</li><li data-category="systems">Systems &amp; Technical</li><li data-category="risks">Risks &amp; Governance</li><li data-category="entities">Organizations, Products &amp; Models</li></ul>'
    },
    {
      title: 'Read & listen',
      intro: 'Tap a term to open its complete dictionary entry.',
      content: feature('speaker', 'Hear the pronunciation', 'Tap the speaker to hear how the term is pronounced. An installed Android text-to-speech voice is required.') +
        feature('book', 'Go beyond the definition', 'Explore examples, aliases, related terms, sources, and available provenance and research notes. Follow links to learn more.')
    },
    {
      title: 'Word of the Day',
      intro: 'Tap Word in the bottom navigation to discover a featured term each day.',
      content: feature('book', 'Explore the featured term', 'Read its definition, hear the pronunciation, open the complete entry, or browse previous words.') +
        feature('share', "Share today's word", 'Tap Share today’s word to open Android’s sharing menu and send a link to the public entry.')
    },
    {
      title: 'Make it yours',
      intro: 'Use the bottom navigation to return to Browse, Categories, Word, About or More.',
      content: feature('theme', 'Choose light or dark', 'Use the theme switch in the header. Your choice stays on this device.') +
        feature('more', 'About and More', 'Learn about EpochLex in About. More opens The Experiment, Contribute and Methodology.') +
        feature('help', 'Help whenever you need it', 'Tap the question mark in the header to revisit this guide or the terms of use.')
    }
  ];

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
  help.innerHTML = icon('help');
  header.prepend(help);

  const overlay = document.createElement('div');
  overlay.className = 'el-guide-overlay';
  overlay.hidden = true;
  overlay.innerHTML = '<section class="el-guide-dialog" role="dialog" aria-modal="true" aria-labelledby="el-guide-title"><div class="el-guide-content"></div></section>';
  document.body.append(overlay);
  const dialog = overlay.querySelector('.el-guide-dialog');
  const body = overlay.querySelector('.el-guide-content');
  let mode = 'help', index = 0, initial = false, previousFocus = null, blocked = [];

  function button(action, label, primary = false) {
    return '<button type="button" data-action="' + action + '"' + (primary ? ' class="el-guide-primary"' : '') + '>' + label + '</button>';
  }
  function render() {
    let title, kicker, content, actions;
    if (mode === 'terms') {
      title = initial ? 'Welcome to EpochLex' : 'Terms of use';
      kicker = initial ? 'Terms of use' : 'EpochLex';
      content = terms;
      actions = initial ? button('exit', 'Exit app') + button('accept', 'Acknowledge & continue', true) : button('help', 'Back') + button('close', 'Done', true);
    } else if (mode === 'tour') {
      const step = steps[index];
      title = step.title;
      kicker = 'How to use EpochLex · ' + (index + 1) + ' of ' + steps.length;
      content = '<p>' + step.intro + '</p>' + step.content;
      actions = button('skip', initial ? 'Skip tour' : 'Close') +
        (index ? button('previous', 'Back') : '') +
        button(index === steps.length - 1 ? 'finish' : 'next', index === steps.length - 1 ? 'Done' : 'Next', true);
    } else {
      title = 'Help & guide';
      kicker = 'EpochLex';
      content = '<p>Get familiar with your dictionary or review the terms of use at any time.</p>' +
        '<div class="el-guide-menu">' + button('tour', 'How to use EpochLex') + button('terms', 'Terms of use') + '</div>';
      actions = button('close', 'Done', true);
    }
    body.innerHTML = '<p class="el-guide-kicker">' + kicker + '</p><h2 tabindex="-1" id="el-guide-title">' + title +
      '</h2><div class="el-guide-scroll">' + content + '</div><div class="el-guide-actions">' + actions + '</div>';
    body.querySelector('h2').focus({ preventScroll: true });
    body.querySelector('.el-guide-scroll').scrollTop = 0;
  }
  function open(next, first = false) {
    if (overlay.hidden) {
      previousFocus = document.activeElement;
      blocked = [...document.body.children].filter(el => el !== overlay && !['SCRIPT','STYLE','LINK'].includes(el.tagName))
        .map(el => ({ el, inert: el.inert, hidden: el.getAttribute('aria-hidden') }));
      blocked.forEach(({ el }) => { el.inert = true; el.setAttribute('aria-hidden', 'true'); });
      overlay.hidden = false;
      document.documentElement.classList.add('el-guide-open');
    }
    mode = next; initial = first; index = 0; render();
  }
  function close() {
    overlay.hidden = true;
    document.documentElement.classList.remove('el-guide-open');
    blocked.forEach(({ el, inert, hidden }) => {
      el.inert = inert;
      if (hidden === null) el.removeAttribute('aria-hidden'); else el.setAttribute('aria-hidden', hidden);
    });
    blocked = [];
    (previousFocus && previousFocus !== document.body ? previousFocus : help).focus();
  }
  function complete() {
    toured = true; save(tourKey); close();
  }
  function handleBack() {
    if (overlay.hidden) return false;
    if (mode === 'terms' && initial) window.EpochLexAndroid.exitApp();
    else if (mode === 'tour' && index > 0) { index--; render(); }
    else if (mode === 'tour' && initial) complete();
    else if (mode === 'terms') { mode = 'help'; render(); }
    else close();
    return true;
  }
  help.addEventListener('click', () => open('help'));
  overlay.addEventListener('click', event => {
    const action = event.target.closest('[data-action]')?.dataset.action;
    if (!action) return;
    switch (action) {
      case 'exit': window.EpochLexAndroid.exitApp(); break;
      case 'accept':
        acknowledged = true; save(termsKey);
        if (!toured) { mode = 'tour'; index = 0; render(); } else close();
        break;
      case 'tour': mode = 'tour'; index = 0; render(); break;
      case 'terms': mode = 'terms'; render(); break;
      case 'help': mode = 'help'; render(); break;
      case 'next': index++; render(); break;
      case 'previous': index--; render(); break;
      case 'skip': case 'finish': complete(); break;
      case 'close': close(); break;
    }
  });
  document.addEventListener('keydown', event => {
    if (overlay.hidden) return;
    if (event.key === 'Escape') { event.preventDefault(); handleBack(); }
    if (event.key === 'Tab') {
      const focusable = [...dialog.querySelectorAll('a[href],button')];
      const current = focusable.indexOf(document.activeElement);
      if (event.shiftKey && current <= 0) { event.preventDefault(); focusable[focusable.length - 1].focus(); }
      else if (!event.shiftKey && (current < 0 || current === focusable.length - 1)) { event.preventDefault(); focusable[0].focus(); }
    }
  });
  window.EpochLexOnboarding = { handleBack };
  if (!acknowledged) open('terms', true);
  else if (!toured) open('tour', true);
})();
