(() => {
  const panel = document.getElementById('daily-news-panel');
  if (!panel) return;
  const quotes = [
    ['The first principle is that you must not fool yourself—and you are the easiest person to fool.', 'Richard Feynman', 'https://calteches.library.caltech.edu/51/2/CargoCult.htm'],
    ['We can only see a short distance ahead, but we can see plenty there that needs to be done.', 'Alan Turing', 'https://colinallen.dnsalias.org/Readings/1950%20Turing.pdf'],
    ['The Analytical Engine has no pretensions whatever to originate anything.', 'Ada Lovelace', 'https://www.fourmilab.ch/babbage/sketch.html'],
    ['the Analytical Engine weaves algebraical patterns just as the Jacquard-loom weaves flowers and leaves.', 'Ada Lovelace', 'https://www.fourmilab.ch/babbage/sketch.html'],
    ['Science is built up with facts, as a house is with stones. But a collection of facts is no more a science than a heap of stones is a house.', 'Henri Poincaré', 'https://www.gutenberg.org/files/39713/39713-h/39713-h.htm'],
    ['Experiment is the sole source of truth. It alone can teach us anything new; it alone can give us certainty.', 'Henri Poincaré', 'https://www.gutenberg.org/files/39713/39713-h/39713-h.htm'],
    ['Chance favors invention only for minds prepared for discoveries by patient study and persevering efforts.', 'Louis Pasteur', 'https://www.pasteur.fr/en/whats-new/latest-news/features/institut-pasteur-2018-legacy-excellence']
  ];
  const dayMs = 86400000;
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const quoteText = document.getElementById('daily-quote-text');
  const tiles = document.getElementById('daily-quote-tiles');
  const pause = document.getElementById('daily-quote-pause');
  const mode = document.getElementById('daily-quote-mode');
  let quoteDay = -1;
  let quoteIndex = 0;
  let quoteTimer;
  let advanceTimer;
  let paused = false;
  let inView = true;
  document.querySelector('.daily-quote-controls').hidden = false;
  mode.hidden = false;
  function drawQuote(animate = false, announce = false) {
    const [text, author, source] = quotes[quoteIndex];
    quoteText.textContent = text;
    quoteText.classList.add('daily-sr-only');
    tiles.hidden = false;
    let character = 0;
    tiles.replaceChildren(...text.split(' ').map(word => {
      const group = document.createElement('span');
      group.className = 'daily-quote-word';
      for (const char of word) {
        const tile = document.createElement('span');
        tile.className = 'daily-quote-letter';
        tile.textContent = char;
        group.append(tile);
        if (animate && !motion.matches) tile.animate(
          [{transform: 'rotateX(-70deg)'}, {transform: 'rotateX(0)'}],
          {duration: 230, delay: Math.min(character * 4, 400), easing: 'ease-out', fill: 'backwards'}
        );
        character++;
      }
      return group;
    }));
    const link = document.getElementById('daily-quote-source');
    link.textContent = `${author} · Source`;
    link.href = source;
    if (announce) document.getElementById('daily-quote-announcement').textContent = `Showing a quote by ${author}.`;
  }
  function scheduleQuote() {
    clearTimeout(advanceTimer);
    pause.disabled = motion.matches;
    pause.textContent = paused ? 'Resume' : 'Pause';
    mode.textContent = motion.matches ? 'Auto-change off · reduced motion' : paused ? 'Auto-change paused' : 'Changes every 30 seconds';
    if (!paused && !motion.matches && !document.hidden && inView) advanceTimer = setTimeout(() => {
      quoteIndex = (quoteIndex + 1) % quotes.length;
      drawQuote(true);
      scheduleQuote();
    }, 30000);
  }
  function updateQuoteDay() {
    const now = Date.now();
    const day = Math.floor(now / dayMs);
    if (day !== quoteDay) {
      quoteDay = day;
      quoteIndex = day % quotes.length;
      drawQuote();
      document.getElementById('daily-quote-date').textContent = `${new Intl.DateTimeFormat('en-US', {month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC'}).format(now)} · UTC`;
    }
    clearTimeout(quoteTimer);
    quoteTimer = setTimeout(updateQuoteDay, dayMs - now % dayMs + 50);
    scheduleQuote();
  }
  document.getElementById('daily-quote-next').addEventListener('click', () => {
    quoteIndex = (quoteIndex + 1) % quotes.length;
    drawQuote(true, true);
    scheduleQuote();
  });
  pause.addEventListener('click', () => { paused = !paused; scheduleQuote(); });
  motion.addEventListener('change', scheduleQuote);
  new IntersectionObserver(entries => {
    inView = entries[0].isIntersecting;
    scheduleQuote();
  }).observe(document.querySelector('.daily-quote-board'));
  updateQuoteDay();
  window.addEventListener('pageshow', updateQuoteDay);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) updateQuoteDay();
    else scheduleQuote();
  });

  const status = document.getElementById('daily-news-status');
  const list = document.getElementById('daily-news-items');
  const checked = document.getElementById('daily-news-checked');
  const retry = document.getElementById('daily-news-retry');
  const cacheKey = 'portfolio-tech-arrivals-v1';
  const hourMs = 3600000;
  let busy = false;
  let cached = null;
  let refreshTimer;
  let retryAfter = 0;
  const backoffMs = 300000;
  const publisherHosts = ['bbc.com', 'bbc.co.uk', 'arstechnica.com', 'techcrunch.com'];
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
    if (panel.open && !document.hidden) load();
    else clearTimeout(refreshTimer);
  }
  function timestamp(value) {
    return new Intl.DateTimeFormat('en-US', {month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: 'UTC', timeZoneName: 'short'}).format(new Date(value));
  }
  function render(data) {
    const items = data.items.filter(safeItem).slice(0, 5);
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
