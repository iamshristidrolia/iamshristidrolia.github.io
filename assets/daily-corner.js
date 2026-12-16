import {createQuoteDeck} from './quote-deck.js?v=20261216-editions';
(async () => {
  const panel = document.getElementById('daily-news-panel');
  if (!panel) return;
  let quotes = [
    ['The first principle is that you must not fool yourself—and you are the easiest person to fool.', 'Richard Feynman', 'https://calteches.library.caltech.edu/51/2/CargoCult.htm'],
    ['We can only see a short distance ahead, but we can see plenty there that needs to be done.', 'Alan Turing', 'https://colinallen.dnsalias.org/Readings/1950%20Turing.pdf'],
    ['The Analytical Engine has no pretensions whatever to originate anything.', 'Ada Lovelace', 'https://www.fourmilab.ch/babbage/sketch.html'],
    ['the Analytical Engine weaves algebraical patterns just as the Jacquard-loom weaves flowers and leaves.', 'Ada Lovelace', 'https://www.fourmilab.ch/babbage/sketch.html'],
    ['Science is built up with facts, as a house is with stones. But a collection of facts is no more a science than a heap of stones is a house.', 'Henri Poincaré', 'https://www.gutenberg.org/files/39713/39713-h/39713-h.htm'],
    ['Experiment is the sole source of truth. It alone can teach us anything new; it alone can give us certainty.', 'Henri Poincaré', 'https://www.gutenberg.org/files/39713/39713-h/39713-h.htm'],
    ['Chance favors invention only for minds prepared for discoveries by patient study and persevering efforts.', 'Louis Pasteur', 'https://www.pasteur.fr/en/whats-new/latest-news/features/institut-pasteur-2018-legacy-excellence'],
    ["Nothing in life is to be feared; it is only to be understood.", "Marie Curie", "https://www.mariecurie.org.uk/about-us/our-history/marie-curie-the-scientist"],
    ["I like to learn. That’s an art and a science.", "Katherine Johnson", "https://www.yahoo.com/entertainment/98-old-nasa-mathematician-katherine-195939958.html"],
    ["The most dangerous phrase in the language is, ‘We’ve always done it this way.’", "Grace Hopper", "https://www.vassar.edu/stories/2017/170706-legacy-of-grace-hopper.html"],
    ["Nothing is too wonderful to be true, if it be consistent with the laws of nature.", "Michael Faraday", "https://perimeterinstitute.ca/news/faraday-present-day"],
    ["What you do makes a difference, and you have to decide what kind of difference you want to make.", "Jane Goodall", "https://www.janegoodall.org.uk/meet-jane"],
    ["Far better an approximate answer to the right question … than an exact answer to the wrong question …", "John Tukey", "https://imstat.org/2023/09/30/hand-writing-john-tukey-the-first-data-scientist/"],
    ["The important thing is not to stop questioning. Curiosity has its own reason for existence.", "Albert Einstein", "https://quoteinvestigator.com/2024/10/17/curiosity-reason/"],
    ["Science is a way of thinking much more than it is a body of knowledge.", "Carl Sagan", "https://www.inf.fu-berlin.de/lehre/pmo/eng/Sagan-KnowTheUniverse.pdf"],
    ["Don’t let anyone rob you of your imagination, your creativity, or your curiosity.", "Mae Jemison", "https://ntrs.nasa.gov/api/citations/20190032275/downloads/20190032275.pdf"]
  ];
  let edition = 1;
  // The GitHub job publishes only source-checked, reviewed quote editions.
  // Keep the bundled collection if the static edition cannot be loaded.
  try {
    const response = await fetch('/assets/quotes.json', {cache: 'no-cache', signal: AbortSignal.timeout(4000)});
    const state = await response.json();
    if (!response.ok || !Number.isInteger(state.edition) || state.edition < 1 || !Array.isArray(state.items) || state.items.length !== 16
        || state.items.some(item => typeof item.text !== 'string' || !item.text.trim() || item.text.length > 300
          || typeof item.author !== 'string' || !item.author.trim() || item.author.length > 100
          || typeof item.source !== 'string' || !/^https:\/\//.test(item.source))) throw Error('Invalid quote edition');
    quotes = state.items.map(item => [item.text, item.author, item.source]);
    edition = state.edition;
  } catch { /* Preserve the known, sourced fallback. */ }
  let storage;
  try { storage = window.localStorage; } catch { /* Use a session-only deck if blocked. */ }
  const nextQuote = createQuoteDeck(quotes.length, {storage, version: edition});
  const dayMs = 86400000;
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const quoteText = document.getElementById('daily-quote-text');
  const tiles = document.getElementById('daily-quote-tiles');
  const board = document.querySelector('.daily-quote-board');
  board.setAttribute('role', 'button');
  board.setAttribute('tabindex', '0');
  board.setAttribute('aria-label', 'Show next quote');
  board.setAttribute('aria-describedby', 'daily-quote-text');
  board.title = 'Click to flip to the next quote';
  let quoteDay = -1;
  let quoteIndex = 0;
  let quoteTimer;
  let columns = 26;
  let reservedRows = 1;
  const wrapQuote = text => {
    const lines = [''];
    for (let word of text.split(' ')) {
      if (lines[lines.length - 1].length && lines[lines.length - 1].length + word.length + 1 > columns) lines.push('');
      while (word.length > columns) {
        lines[lines.length - 1] = word.slice(0, columns);
        word = word.slice(columns);
        lines.push('');
      }
      lines[lines.length - 1] += (lines[lines.length - 1] ? ' ' : '') + word;
    }
    return lines.map(line => line.padEnd(columns, ' ')).join('');
  };
  let cells = [];
  function createCell() {
    const element = document.createElement('span');
    element.className = 'daily-flap-cell';
    element.setAttribute('aria-hidden', 'true');
    const rest = document.createElement('span');
    rest.className = 'daily-flap-rest';
    element.append(rest);
    const halves = ['base-top', 'base-bottom', 'fold-top', 'fold-bottom'].map(name => {
      const half = document.createElement('span');
      half.className = `daily-flap-half daily-flap-${name}`;
      const glyph = document.createElement('span');
      half.append(glyph);
      element.append(half);
      return half;
    });
    tiles.append(element);
    return {element, rest, halves, value: ' ', target: ' ', timer: null, animations: []};
  }
  const flipHalfMs = 180;
  const flipStaggerMs = 3;
  let flipGeneration = 0;
  let flipSettleTimer;
  function settleCells() {
    clearTimeout(flipSettleTimer);
    flipGeneration++;
    for (const cell of cells) {
      clearTimeout(cell.timer);
      cell.animations.forEach(animation => animation.cancel());
      cell.animations = [];
      cell.value = cell.target;
      cell.rest.textContent = cell.target;
      cell.element.classList.remove('is-flipping');
    }
  }
  async function flipCell(cell, sequence, generation) {
    for (const next of sequence) {
      if (generation !== flipGeneration) return;
      const [top, bottom, foldTop, foldBottom] = cell.halves;
      top.firstChild.textContent = next;
      bottom.firstChild.textContent = cell.value;
      foldTop.firstChild.textContent = cell.value;
      foldBottom.firstChild.textContent = next;
      cell.element.classList.add('is-flipping');
      const close = foldTop.animate([{transform: 'rotateX(0deg)'}, {transform: 'rotateX(-90deg)'}], {duration: flipHalfMs, easing: 'ease-in', fill: 'forwards'});
      cell.animations = [close];
      try { await close.finished; } catch { return; }
      if (generation !== flipGeneration) return;
      const open = foldBottom.animate([{transform: 'rotateX(90deg)'}, {transform: 'rotateX(0deg)'}], {duration: flipHalfMs, easing: 'ease-out', fill: 'forwards'});
      cell.animations.push(open);
      try { await open.finished; } catch { return; }
      if (generation !== flipGeneration) return;
      cell.value = next;
      cell.rest.textContent = next;
      cell.element.classList.remove('is-flipping');
      cell.animations.forEach(animation => animation.cancel());
      cell.animations = [];
    }
  }
  function drawQuote(animate = false, announce = false) {
    settleCells();
    const [text, author, source] = quotes[quoteIndex];
    quoteText.textContent = text;
    quoteText.classList.add('daily-sr-only');
    tiles.hidden = false;
    const characters = wrapQuote(text).padEnd(columns * reservedRows, ' ');
    while (cells.length > characters.length) cells.pop().element.remove();
    while (cells.length < characters.length) cells.push(createCell());
    cells.forEach((cell, index) => {
      cell.target = characters[index];
      cell.element.classList.toggle('is-empty', cell.target === ' ');
      if (animate && !motion.matches && cell.value !== cell.target) {
        const sequence = [cell.target];
        const generation = flipGeneration;
        cell.timer = setTimeout(() => flipCell(cell, sequence, generation), (index % columns) * flipStaggerMs);
      } else {
        cell.value = cell.target;
        cell.rest.textContent = cell.target;
      }
    });
    // Occluded tabs can delay animation-finished callbacks. Always reveal the
    // complete quote after the short flip sequence rather than leave fragments.
    if (animate && !motion.matches) flipSettleTimer = setTimeout(settleCells, flipHalfMs * 2 + columns * flipStaggerMs + 250);
    const link = document.getElementById('daily-quote-source');
    link.textContent = `${author} · Source`;
    link.href = source;
    if (announce) document.getElementById('daily-quote-announcement').textContent = `${text} - ${author}.`;
  }
  function updateQuoteDay() {
    const now = Date.now();
    const day = Math.floor(now / dayMs);
    if (day !== quoteDay) {
      quoteDay = day;
      quoteIndex = nextQuote();
      drawQuote(false);
      document.getElementById('daily-quote-date').textContent = `${new Intl.DateTimeFormat('en-US', {month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC'}).format(now)} · UTC`;
    }
    clearTimeout(quoteTimer);
    quoteTimer = setTimeout(updateQuoteDay, dayMs - now % dayMs + 50);
  }
  function advanceQuote() {
    quoteIndex = nextQuote();
    drawQuote(true, true);
  }
  board.addEventListener('click', advanceQuote);
  board.addEventListener('keydown', event => {
    if ((event.key === 'Enter' || event.key === ' ') && !event.repeat) {
      event.preventDefault();
      advanceQuote();
    }
  });
  motion.addEventListener('change', () => { if (motion.matches) settleCells(); });
  function resizeQuote() {
    const available = document.querySelector('.daily-quote').getBoundingClientRect().width;
    const style = getComputedStyle(tiles);
    const gap = parseFloat(style.columnGap);
    const cellWidth = parseFloat(style.fontSize) * parseFloat(style.getPropertyValue('--flap-width'));
    const nextColumns = Math.max(1, Math.floor((available + gap) / (cellWidth + gap)));
    if (nextColumns === columns && cells.length) return;
    columns = nextColumns;
    // Keep the short desktop board steady while preserving natural mobile height.
    reservedRows = columns >= 48 ? Math.max(2, ...quotes.map(([text]) => wrapQuote(text).length / columns)) : 1;
    tiles.style.gridTemplateColumns = `repeat(${columns}, minmax(0, 1fr))`;
    drawQuote(false);
  }
  updateQuoteDay();
  resizeQuote();
  new ResizeObserver(resizeQuote).observe(document.querySelector('.daily-quote'));
  window.addEventListener('pageshow', updateQuoteDay);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) updateQuoteDay();
  });

  const status = document.getElementById('daily-news-status');
  const list = document.getElementById('daily-news-items');
  const checked = document.getElementById('daily-news-checked');
  const retry = document.getElementById('daily-news-retry');
  const newsControls = document.getElementById('daily-news-controls');
  const newsPosition = document.getElementById('daily-news-position');
  const newsPause = document.getElementById('daily-news-pause');
  let newsIndex = 0;
  let newsTimer;
  let newsPaused = false;
  let newsHovered = false;
  let newsFocused = false;
  let newsInView = true;
  let newsSignature = '';
  let slideAnimations = [];
  let slideGeneration = 0;
  function settleSlides() {
    slideGeneration++;
    slideAnimations.forEach(animation => animation.cancel());
    slideAnimations = [];
    Array.from(list.children).forEach((row, index) => {
      row.hidden = index !== newsIndex;
      row.inert = index !== newsIndex;
      row.setAttribute('aria-hidden', String(index !== newsIndex));
    });
  }
  function sizeBulletin() {
    if (!list.children.length || !panel.open) return;
    settleSlides();
    let height = 130;
    Array.from(list.children).forEach(row => {
      const wasHidden = row.hidden;
      if (wasHidden) { row.style.visibility = 'hidden'; row.hidden = false; }
      height = Math.max(height, row.getBoundingClientRect().height);
      if (wasHidden) { row.hidden = true; row.style.visibility = ''; }
    });
    list.style.height = `${Math.ceil(height)}px`;
    settleSlides();
  }
  function scheduleBulletin() {
    clearTimeout(newsTimer);
    newsPause.disabled = motion.matches;
    newsPause.textContent = newsPaused || motion.matches ? 'Play' : 'Pause';
    newsPause.setAttribute('aria-label', newsPaused || motion.matches ? 'Play bulletin rotation' : 'Pause bulletin rotation');
    if (list.children.length > 1 && panel.open && newsInView && !document.hidden && !motion.matches && !newsPaused && !newsHovered && !newsFocused) {
      newsTimer = setTimeout(() => showBulletin(newsIndex + 1), 8000);
    }
  }
  function showBulletin(index, manual = false) {
    if (!list.children.length) return;
    settleSlides();
    const old = list.children[newsIndex];
    const direction = index < newsIndex ? -1 : 1;
    newsIndex = (index + list.children.length) % list.children.length;
    const next = list.children[newsIndex];
    newsPosition.textContent = `${newsIndex + 1} of ${list.children.length}`;
    settleSlides();
    if (old !== next && !motion.matches) {
      old.hidden = false;
      old.inert = true;
      old.setAttribute('aria-hidden', 'true');
      const generation = slideGeneration;
      slideAnimations = [
        old.animate([{transform: 'translateY(0)'}, {transform: `translateY(${-direction * 110}%)`}], {duration: 320, easing: 'ease-in-out'}),
        next.animate([{transform: `translateY(${direction * 110}%)`}, {transform: 'translateY(0)'}], {duration: 320, easing: 'ease-in-out'})
      ];
      Promise.all(slideAnimations.map(animation => animation.finished)).then(() => {
        if (generation === slideGeneration) settleSlides();
      }).catch(() => {});
    }
    if (manual) document.getElementById('daily-news-announcement').textContent = `Headline ${newsIndex + 1} of ${list.children.length}.`;
    scheduleBulletin();
  }
  document.getElementById('daily-news-prev').addEventListener('click', () => showBulletin(newsIndex - 1, true));
  document.getElementById('daily-news-next').addEventListener('click', () => showBulletin(newsIndex + 1, true));
  newsPause.addEventListener('click', () => { newsPaused = !newsPaused; scheduleBulletin(); });
  panel.addEventListener('pointerenter', event => { if (event.pointerType === 'mouse') { newsHovered = true; scheduleBulletin(); } });
  panel.addEventListener('pointerleave', () => { newsHovered = false; scheduleBulletin(); });
  panel.addEventListener('focusin', () => { newsFocused = true; scheduleBulletin(); });
  panel.addEventListener('focusout', event => { newsFocused = panel.contains(event.relatedTarget); scheduleBulletin(); });
  motion.addEventListener('change', () => { if (motion.matches) settleSlides(); scheduleBulletin(); });
  new IntersectionObserver(entries => { newsInView = entries[0].isIntersecting; scheduleBulletin(); }).observe(list);
  new ResizeObserver(sizeBulletin).observe(panel);
  const cacheKey = 'portfolio-news-curated-v8';
  const hourMs = 3600000;
  let busy = false;
  let cached = null;
  let refreshTimer;
  let retryAfter = 0;
  const backoffMs = 300000;
  const publisherHosts = ['bbc.com', 'bbc.co.uk', 'arstechnica.com', 'techcrunch.com', 'news.mit.edu', 'nasa.gov', 'spectrum.ieee.org', 'quantamagazine.org', 'sciencenews.org', 'scidev.net'];
  function safeItem(item) {
    if (!item || typeof item.title !== 'string' || !item.title.trim() || typeof item.source !== 'string' || !item.source.trim()) return false;
    try {
      const url = new URL(item.url);
      return url.protocol === 'https:' && !url.username && !url.password && publisherHosts.some(host => url.hostname === host || url.hostname.endsWith(`.${host}`)) && typeof item.publishedAt === 'string' && Number.isFinite(Date.parse(item.publishedAt));
    } catch { return false; }
  }
  function validCache(value) {
    return value && Number.isFinite(value.fetchedAt) && value.fetchedAt <= Date.now() && Date.now() - value.fetchedAt < hourMs && value.data && Array.isArray(value.data.items) && Number.isFinite(Date.parse(value.data.updatedAt)) && Date.parse(value.data.updatedAt) <= Date.now() && Date.now() - Date.parse(value.data.updatedAt) < hourMs;
  }
  function scheduleRefresh() {
    clearTimeout(refreshTimer);
    if (!panel.open || document.hidden) return;
    const expiresAt = retryAfter || (cached ? Math.min(cached.fetchedAt, Date.parse(cached.data.updatedAt)) + hourMs : Date.now());
    const delay = Math.max(expiresAt - Date.now(), retryAfter - Date.now(), 50);
    refreshTimer = setTimeout(() => { if (panel.open && !document.hidden) load(); }, delay);
  }
  function restoreNews() {
    scheduleBulletin();
    if (panel.open) sizeBulletin();
    if (panel.open && !document.hidden) load();
    else clearTimeout(refreshTimer);
  }
  function timestamp(value) {
    return new Intl.DateTimeFormat('en-US', {month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: 'UTC', timeZoneName: 'short'}).format(new Date(value));
  }
  const readingLinks = new Set();
  const articleKey = value => { try { const u = new URL(value); return u.origin + u.pathname.replace(/\/$/, ''); } catch { return ''; } };
  try {
    const reads = JSON.parse(document.querySelector('.detour-data')?.textContent || '[]');
    for (const read of reads) readingLinks.add(articleKey(read.url));
  } catch { /* An unavailable shelf must not hide the bulletin. */ }
  function render(data) {
    const items = data.items.filter(item => safeItem(item) && !readingLinks.has(articleKey(item.url))).slice(0, 10);
    list.hidden = items.length === 0;
    const signature = JSON.stringify(items);
    if (signature !== newsSignature) {
      newsSignature = signature;
      settleSlides();
      newsIndex = 0;
      list.replaceChildren(...items.map(item => {
      const row = document.createElement('li');
      const link = document.createElement('a');
      link.textContent = item.title;
      link.href = item.url;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      const source = document.createElement('span');
      source.className = 'daily-news-source';
      source.textContent = item.source;
      const time = document.createElement('time');
      time.dateTime = new Date(item.publishedAt).toISOString();
      time.textContent = `Published ${timestamp(item.publishedAt)}`;
      row.append(link, source, time);
      return row;
    }));
      newsPosition.textContent = `1 of ${items.length}`;
      sizeBulletin();
      settleSlides();
    }
    newsControls.hidden = items.length < 2;
    list.hidden = items.length === 0;
    scheduleBulletin();
    status.textContent = items.length ? '' : 'No headlines are available right now.';
    checked.textContent = `Updated ${timestamp(data.updatedAt)}`;
    retry.hidden = items.length > 0;
  }
  async function load(force = false) {
    if (busy) return;
    if (!force && Date.now() < retryAfter) { scheduleRefresh(); return; }
    if (!force) {
      try { if (!cached) cached = JSON.parse(localStorage.getItem(cacheKey)); } catch { cached = null; }
      if (validCache(cached)) { render(cached.data); scheduleRefresh(); return; }
    }
    cached = null;
    clearTimeout(refreshTimer);
    busy = true;
    retry.hidden = true;
    status.textContent = list.children.length ? '' : 'Checking headlines…';
    list.setAttribute('aria-busy', 'true');
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 12000);
    try {
      const endpoint = new URL(window.PORTFOLIO_ASSISTANT?.endpoint);
      if (endpoint.protocol !== 'https:' || endpoint.username || endpoint.password || endpoint.search || endpoint.hash) throw new Error('Unavailable endpoint');
      const response = await fetch(`${endpoint.href.replace(/\/$/, '')}/news`, {signal: controller.signal, credentials: 'omit', cache: 'no-store'});
      if (!response.ok) throw new Error('Feed request failed');
      const data = await response.json();
      if (!data || !Array.isArray(data.items) || !Number.isFinite(Date.parse(data.updatedAt))) throw new Error('Invalid feed response');
      cached = {fetchedAt: Date.now(), data};
      try { localStorage.setItem(cacheKey, JSON.stringify(cached)); } catch { /* In-memory cache still works when storage is unavailable. */ }
      retryAfter = validCache(cached) ? 0 : Date.now() + backoffMs;
      render(data);
      if (!validCache(cached)) {
        checked.textContent = `Last updated ${timestamp(data.updatedAt)}`;
      }
    } catch {
      retryAfter = Date.now() + backoffMs;
      status.textContent = list.children.length ? '' : 'Headlines are unavailable right now. Please try again later.';
      retry.hidden = list.children.length > 0;
    } finally {
      clearTimeout(timeout);
      busy = false;
      list.removeAttribute('aria-busy');
      scheduleRefresh();
    }
  }
  panel.addEventListener('toggle', restoreNews);
  document.addEventListener('visibilitychange', restoreNews);
  window.addEventListener('pageshow', restoreNews);
  retry.addEventListener('click', () => load(true));
  restoreNews();
})();
