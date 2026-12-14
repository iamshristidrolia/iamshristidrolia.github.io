(() => {
  'use strict';
  // Mascot controls work independently of chat readiness or network requests.
  const motionButton = document.querySelector('#kernel-animation');
  if (motionButton) {
    const mascot = motionButton.closest('.kernel-animation');
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const setPlaying = playing => {
      mascot.classList.toggle('is-playing', playing);
      const label = playing ? 'Pause Kernel animation' : 'Play Kernel animation';
      motionButton.setAttribute('aria-label', label);
      motionButton.title = label;
    };
    const syncPreference = () => {
      motionButton.hidden = reducedMotion.matches;
      setPlaying(!reducedMotion.matches);
    };
    motionButton.addEventListener('click', () => setPlaying(!mascot.classList.contains('is-playing')));
    reducedMotion.addEventListener('change', syncPreference);
    syncPreference();
  }
  const form = document.querySelector('#assistant-form');
  if (!form) return;
  const question = document.querySelector('#assistant-question');
  const send = document.querySelector('#assistant-send');
  const retry = document.querySelector('#assistant-retry');
  const reconnect = document.querySelector('#assistant-reconnect');
  const status = document.querySelector('#assistant-status');
  const transcript = document.querySelector('#assistant-transcript');
  const count = document.querySelector('#assistant-count');
  const prompts = [...document.querySelectorAll('[data-question]')];
  let history = [], ready = false, busy = false, controller = null, generation = 0, failedQuestion = '';
  let endpoint = '';
  try {
    const url = new URL(window.PORTFOLIO_ASSISTANT?.endpoint);
    const local = ['localhost', '127.0.0.1', '[::1]'];
    const preview = local.includes(location.hostname) && local.includes(url.hostname) && url.protocol === 'http:';
    if ((url.protocol === 'https:' || preview) && !url.username && !url.password && !url.search && !url.hash) endpoint = url.href.replace(/\/$/, '');
  } catch (_) { /* Unconfigured sites remain honest and disabled. */ }

  function controls() {
    question.disabled = !ready || busy;
    send.disabled = !ready || busy || !question.value.trim();
    prompts.forEach(button => { button.disabled = !ready || busy; });
    retry.disabled = !ready || busy;
    reconnect.disabled = busy;
    form.setAttribute('aria-busy', String(busy));
    count.textContent = `${question.value.length} / 1000`;
  }
  function message(role, content, sources = [], updatedAt = '') {
    document.querySelector('#assistant-empty')?.remove();
    const entry = document.createElement('article');
    entry.className = 'assistant-message';
    entry.dataset.role = role;
    const heading = document.createElement('h3');
    heading.textContent = role === 'user' ? 'You' : 'Kernel · AI assistant';
    const body = document.createElement('p');
    body.textContent = content;
    entry.append(heading, body);
    const links = document.createElement('ul');
    for (const source of sources.slice(0, 12)) {
      try {
        const url = new URL(source.url);
        if (url.origin !== 'https://iamshristidrolia.github.io' || url.username || url.password || typeof source.title !== 'string') continue;
        const item = document.createElement('li');
        const link = document.createElement('a');
        link.href = url.href;
        link.textContent = source.title;
        item.append(link); links.append(item);
      } catch (_) { /* Ignore invalid source URLs. */ }
    }
    if (links.childElementCount) {
      const sourcesBlock = document.createElement('div');
      sourcesBlock.className = 'assistant-sources';
      const label = document.createElement('strong');
      label.textContent = 'Explore the sources';
      sourcesBlock.append(label, links); entry.append(sourcesBlock);
    }
    if (typeof updatedAt === 'string' && updatedAt) {
      const updated = document.createElement('small');
      updated.textContent = `Portfolio snapshot: ${updatedAt}`;
      entry.append(updated);
    }
    transcript.append(entry);
    transcript.scrollTop = transcript.scrollHeight;
  }
  async function request(path, options, signal) {
    const response = await fetch(endpoint + path, {...options, signal, credentials: 'omit', cache: 'no-store'});
    if (!response.ok) {
      const failure = await response.json().catch(() => ({}));
      if (failure.error?.code === 'daily_limit') throw new Error('The assistant has reached its daily limit. Please explore the projects or try again tomorrow.');
      const error = new Error(response.status === 429 ? 'Too many questions right now. Please wait a minute, then retry.' : 'The assistant is temporarily unavailable. Please retry shortly or browse the projects.');
      throw error;
    }
    return response.json();
  }
  async function connect() {
    if (!endpoint || busy) return;
    const run = ++generation;
    controller = new AbortController();
    const current = controller;
    const timeout = setTimeout(() => current.abort(), 35000);
    busy = true; ready = false; controls();
    status.textContent = 'Checking the assistant connection…';
    reconnect.hidden = true;
    try {
      const result = await request('/health', {method: 'GET'}, current.signal);
      if (run !== generation) return;
      if (result.error || result.ready !== true) throw new Error('The assistant is not available yet. Please try again later or browse the projects.');
      ready = true;
      status.textContent = 'Ready for your question. Answers are generated from the public profile.';
    } catch (error) {
      if (run !== generation) return;
      status.textContent = error.name === 'AbortError' ? 'The connection check timed out. Please try again.' : 'The assistant could not connect. Please try again or browse the projects.';
      reconnect.hidden = false;
    } finally {
      clearTimeout(timeout);
      if (run === generation) { busy = false; controller = null; controls(); }
    }
  }
  async function ask(text, isRetry = false) {
    text = text.trim();
    if (!ready || busy || !text || text.length > 1000) return;
    const run = ++generation;
    controller = new AbortController();
    const current = controller;
    const timeout = setTimeout(() => current.abort(), 35000);
    const recent = history.slice(-6).map(item => ({role: item.role, content: item.content.slice(0, 1500)}));
    if (!isRetry) message('user', text);
    busy = true; retry.hidden = true; controls();
    status.textContent = 'Finding an answer in the public profile…';
    try {
      const result = await request('/chat', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({message: text, history: recent})}, current.signal);
      if (run !== generation) return;
      if (result.error || typeof result.answer !== 'string' || !result.answer.trim() || !Array.isArray(result.sources)) throw new Error('The assistant could not produce an answer. Please retry or browse the projects.');
      message('assistant', result.answer, result.sources, result.updatedAt);
      history.push({role: 'user', content: text}, {role: 'assistant', content: result.answer});
      history = history.slice(-6);
      failedQuestion = ''; question.value = '';
      status.textContent = 'Answer ready. Check the linked sources for context.';
    } catch (error) {
      if (run !== generation) return;
      failedQuestion = text;
      question.value = text;
      retry.hidden = false;
      status.textContent = error.name === 'AbortError' ? 'The answer took too long. Your question is saved here; you can retry.' : error instanceof TypeError ? 'The connection was interrupted. Your question is saved here; please retry.' : error.message;
    } finally {
      clearTimeout(timeout);
      if (run === generation) { busy = false; controller = null; controls(); question.focus(); }
    }
  }
  question.addEventListener('input', controls);
  form.addEventListener('submit', event => { event.preventDefault(); ask(question.value, question.value.trim() === failedQuestion); });
  retry.addEventListener('click', () => ask(failedQuestion, true));
  reconnect.addEventListener('click', connect);
  prompts.forEach(button => button.addEventListener('click', () => { question.value = button.dataset.question; controls(); question.focus(); }));
  document.querySelector('#assistant-reset').addEventListener('click', () => {
    ++generation; controller?.abort(); controller = null; busy = false;
    history = []; failedQuestion = ''; question.value = ''; retry.hidden = true;
    transcript.replaceChildren();
    const empty = document.createElement('p');
    empty.id = 'assistant-empty'; empty.className = 'assistant-empty';
    empty.textContent = 'Conversation cleared. What would you like to know?';
    transcript.append(empty);
    status.textContent = ready ? 'Conversation cleared. Ready for a new question.' : 'The assistant is not connected yet. You can still browse the projects.';
    controls();
    if (ready) question.focus(); else if (endpoint) connect();
  });
  controls();
  connect();
})();
