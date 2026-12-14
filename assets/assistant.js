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
  let displayedSession = [], lastQuestion = '', contactDraft = null, contactReady = false, contactSending = false, contactController = null;
  const contact = id => document.querySelector('#contact-' + id);
  const emailRecipient = 'shristi.drolia@gmail.com';
  const emailIntent = text => /^(?:(?:yes|ok|okay)[,\s]+)?(?:please\s+)?(?:send\s+(?:her|shristi)(?:\s+an?)?\s+email|email\s+(?:her|shristi)|(?:send|write|draft)\s+(?:an?\s+)?email\s+to\s+(?:her|shristi))(?:\s+(?:then|please|now))?[.!?]*$/i.test(text.trim());
  function openContact(text = lastQuestion) {
    if (contactSending) return;
    if (!contact('panel')) return;
    contact('panel').hidden = false;
    contact('fields').hidden = false;
    contact('review').hidden = true;
    contact('consent').checked = false;
    contact('question').value = text;
    contact('status').textContent = '';
    contactDraft = null;
    contact('name').focus();
    contact('panel').scrollIntoView({block: 'nearest'});
  }
  // Expose only a consented copy; delivery uses the bounded /contact endpoint.
  window.PortfolioContact = Object.freeze({
    open: openContact,
    getReviewedPayload: () => contactDraft && contact('consent').checked ? structuredClone(contactDraft) : null
  });
  if (contact('panel')) {
    const syncConsent = () => {
      const allowed = Boolean(contactDraft && contact('consent').checked && !contactSending);
      contact('deliver').hidden = !contactReady;
      contact('deliver').disabled = !allowed || contactDraft.chat.length > 20000;
      contact('launch').disabled = !allowed || contactDraft.mailto.length > 1800;
      contact('copy').disabled = !allowed;
      contact('download').disabled = !allowed;
    };
    contact('open').addEventListener('click', () => openContact(question.value.trim() || lastQuestion));
    contact('form').addEventListener('submit', event => {
      event.preventDefault();
      const name = contact('name').value.trim(), email = contact('email').value.trim();
      const inquiry = contact('question').value.trim();
      if (!name || !inquiry || !contact('form').reportValidity()) return;
      const other = contact('other').value.trim();
      const conversation = contact('include').checked ? displayedSession.map(item => ({...item})) : [];
      const chat = conversation.map(item => `${item.role === 'user' ? 'Visitor' : 'Kernel (AI)'}:\n${item.content}`).join('\n\n');
      const body = `Hello Shristi,\n\n${inquiry}\n\nName: ${name}\nReply email: ${email}${other ? '\nOther contact: ' + other : ''}` +
        (chat ? '\n\nConversation from the public portfolio (AI answers may contain errors):\n\n' + chat : '');
      const subject = 'Question from your portfolio';
      contactDraft = {to: emailRecipient, name, email, contact: other, question: inquiry, chat, consent: true, requestId: crypto.randomUUID(), honey: '', subject, body,
        mailto: `mailto:${emailRecipient}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`};
      contact('preview').textContent = `Subject: ${subject}\n\n${body}`;
      contact('fields').hidden = true; contact('review').hidden = false;
      contact('consent').checked = false; contact('long').hidden = contactDraft.mailto.length <= 1800;
      contact('consent-text').textContent = contactReady ? 'I agree to share this reviewed draft and my contact details with Shristi through Google Forms and email. Shristi will retain the submission in her private form and inbox.' : 'I agree to share this draft and my contact details with Shristi at shristi.drolia@gmail.com using my email app.';
      contact('status').textContent = chat.length > 20000 ? 'This conversation exceeds the direct-delivery limit. Go back and uncheck Include this conversation, or copy or download the complete draft.' : contactReady ? '' : 'Direct delivery is not connected yet. Use your email app to send the reviewed draft.'; syncConsent(); contact('preview').focus();
    });
    contact('consent').addEventListener('change', syncConsent);
    contact('deliver').addEventListener('click', async () => {
      const draft = window.PortfolioContact.getReviewedPayload();
      if (!draft || !contactReady || contactSending || draft.chat.length > 20000) return;
      const current = new AbortController(); contactController = current;
      const timer = setTimeout(() => current.abort(), 35000);
      contactSending = true; syncConsent();
      contact('back').disabled = true; contact('close').disabled = true;
      contact('status').textContent = 'Submitting your reviewed message…';
      try {
        const {name, email, contact: other, question: inquiry, chat, consent, requestId, honey} = draft;
        const response = await fetch(endpoint + '/contact', {method: 'POST', credentials: 'omit', signal: current.signal, headers: {'Content-Type': 'application/json'}, body: JSON.stringify({name,email,contact:other,question:inquiry,chat,consent,requestId,honey})});
        const result = await response.json();
        if (contactController !== current) return;
        if (!response.ok || result.accepted !== true) throw new Error(result.error?.code || 'delivery');
        contact('status').textContent = 'Submitted for email delivery. This does not guarantee inbox delivery.';
        contactDraft = null; contact('consent').checked = false;
      } catch (error) {
        if (contactController === current) {
          contact('status').textContent = error.message === 'duplicate'
            ? 'This request was already attempted and has not been sent again. Your draft is still available below.'
            : error.message === 'saved_email_unconfirmed'
              ? 'Your message was saved in Shristi’s private contact form, but email delivery could not be confirmed. Please do not resubmit it.'
            : error.message === 'contact_limit'
              ? 'The contact form has reached its sending limit. You can use the email-app draft below.'
              : 'Delivery could not be confirmed. Your complete draft is still available below. Use your email app if you have not already received confirmation.';
        }
      } finally {
        clearTimeout(timer);
        if (contactController === current) { contactController = null; contactSending = false; syncConsent(); contact('back').disabled = false; contact('close').disabled = false; }
      }
    });
    contact('back').addEventListener('click', () => {
      contactDraft = null; contact('consent').checked = false;
      contact('review').hidden = true; contact('fields').hidden = false;
      contact('status').textContent = ''; contact('question').focus();
    });
    contact('close').addEventListener('click', () => {
      contact('panel').hidden = true; contactDraft = null; contact('consent').checked = false; contact('open').focus();
    });
    contact('launch').addEventListener('click', () => {
      if (!window.PortfolioContact.getReviewedPayload() || contactDraft.mailto.length > 1800) return;
      window.location.href = contactDraft.mailto;
      contact('status').textContent = 'Email draft requested. Nothing has been sent by this page. Review and send it in your email app; if it did not open, copy or download the draft.';
    });
    contact('copy').addEventListener('click', async () => {
      const draft = window.PortfolioContact.getReviewedPayload();
      if (!draft) return;
      try { await navigator.clipboard.writeText(`To: ${draft.to}\nSubject: ${draft.subject}\n\n${draft.body}`); contact('status').textContent = 'Complete draft copied. Paste it into your email app to send.'; }
      catch (_) { contact('status').textContent = 'Copy is unavailable. Select the preview text or download the complete draft.'; }
    });
    contact('download').addEventListener('click', () => {
      const draft = window.PortfolioContact.getReviewedPayload();
      if (!draft) return;
      const url = URL.createObjectURL(new Blob([`To: ${draft.to}\nSubject: ${draft.subject}\n\n${draft.body}`], {type: 'text/plain;charset=utf-8'}));
      const link = document.createElement('a'); link.href = url; link.download = 'question-for-shristi.txt'; link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      contact('status').textContent = 'Draft downloaded. Paste the text into your email app to send.';
    });
  }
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
    displayedSession.push({role, content});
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
    return entry;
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
      contactReady = result.contactReady === true;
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
    if (emailIntent(text)) { openContact(); question.value = ''; controls(); return; }
    if (!ready || busy || !text || text.length > 1000) return;
    const run = ++generation;
    controller = new AbortController();
    const current = controller;
    const timeout = setTimeout(() => current.abort(), 35000);
    const recent = history.slice(-6).map(item => ({role: item.role, content: item.content.slice(0, 1500)}));
    if (!isRetry) message('user', text);
    lastQuestion = text;
    busy = true; retry.hidden = true; controls();
    status.textContent = 'Finding an answer in the public profile…';
    try {
      const result = await request('/chat', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({message: text, history: recent})}, current.signal);
      if (run !== generation) return;
      if (result.error || typeof result.answer !== 'string' || !result.answer.trim() || !Array.isArray(result.sources)) throw new Error('The assistant could not produce an answer. Please retry or browse the projects.');
      const answerEntry = message('assistant', result.answer, result.sources, result.updatedAt);
      if (result.grounded === false) {
        const offer = document.createElement('button');
        offer.type = 'button'; offer.textContent = 'Ask Shristi by email';
        offer.addEventListener('click', () => openContact(text)); answerEntry.append(offer);
      }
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
    displayedSession = []; lastQuestion = ''; contactDraft = null;
    contactController?.abort(); contactController = null; contactSending = false;
    if (contact('panel')) {
      contact('form').reset(); contact('consent').checked = false;
      contact('preview').textContent = ''; contact('status').textContent = '';
      contact('back').disabled = false; contact('close').disabled = false;
      contact('panel').hidden = true; contact('review').hidden = true; contact('fields').hidden = false;
    }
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
