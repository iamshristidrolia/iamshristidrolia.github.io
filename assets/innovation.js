(() => {
  const lab = document.querySelector('#engineering-playground');
  if (!lab) return;
  const q = selector => lab.querySelector(selector);
  const states = ['context', 'draft', 'failed', 'fix', 'passed', 'review', 'use', 'feedback', 'done'];
  const stageFor = {failed: 'check', fix: 'draft', passed: 'check', done: 'context'};
  const points = {context: [76, 240], draft: [176, 186], check: [276, 132], review: [386, 78], use: [622, 240], feedback: [360, 318]};
  const copy = {
    context: ['Context', 'One row per delivered order. Define the grain before drafting the model.'],
    draft: ['Draft', 'The prewritten AI draft contains A101 twice. A plausible draft still needs a check.'],
    check: ['Check', 'Count each order ID. A101 must appear once before the model can move on.'],
    review: ['Review', 'Review the business rule and check results. A person decides whether the model is ready.'],
    use: ['Use', 'The approved example reaches use. Nothing is deployed; this is a local demonstration.'],
    feedback: ['Feedback', 'A new question returns to context: should returned orders count? Agree the rule before the next draft.']
  };
  const status = {
    context: 'Ready when you are.', draft: 'Draft: A101, A101, B202.',
    failed: 'Check failed: A101 appears twice. Next stop: Draft.',
    fix: 'Back at Draft. Fix the duplicate before rechecking.',
    passed: 'Recheck passed: A101, B202. One row per order.',
    review: 'Waiting for your approval.', use: 'You approved this fictional example.',
    feedback: 'Feedback returns to the starting question.', done: 'Loop complete. Replay to try again.'
  };
  let index = 0, playing = false, timer = null, inspected = null;
  const current = () => states[index];
  const stage = () => stageFor[current()] || current();
  function pause() {
    playing = false;
    clearTimeout(timer);
    timer = null;
    lab.dataset.playing = 'false';
    q('#engineering-tile').style.animationPlayState = 'paused';
    q('#engineering-play').textContent = 'Play';
    q('#engineering-play').setAttribute('aria-pressed', 'false');
  }
  function render() {
    const state = current(), location = stage(), selected = inspected || location;
    q('#engineering-tile').style.animationPlayState = 'running';
    lab.dataset.state = state;
    const point = points[location];
    q('#engineering-tile').style.transform = `translate(${point[0]}px, ${point[1]}px)`;
    q('#engineering-heading').textContent = copy[selected][0];
    q('#engineering-explanation').textContent = copy[selected][1];
    q('#engineering-status').textContent = status[state];
    lab.querySelectorAll('[data-engineering-step]').forEach(button => {
      button.setAttribute('aria-pressed', String(button.dataset.engineeringStep === selected));
      if (button.dataset.engineeringStep === location) button.setAttribute('aria-current', 'step');
      else button.removeAttribute('aria-current');
    });
    const gate = state === 'fix' || state === 'review';
    q('#engineering-action').hidden = !gate;
    q('#engineering-action').textContent = state === 'fix' ? 'Fix duplicate & recheck' : 'Approve example';
    q('#engineering-step').disabled = gate || state === 'done';
    q('#engineering-play').disabled = gate || state === 'done';
  }
  function advance() {
    if (['fix', 'review', 'done'].includes(current())) { pause(); return; }
    index += 1;
    inspected = null;
    if (['fix', 'review', 'done'].includes(current())) pause();
    render();
  }
  function schedule() {
    if (!playing) return;
    timer = setTimeout(() => { advance(); schedule(); }, 1800);
  }
  q('#engineering-play').addEventListener('click', () => {
    if (playing) { pause(); return; }
    playing = true;
    lab.dataset.playing = 'true';
    q('#engineering-tile').style.animationPlayState = 'running';
    q('#engineering-play').textContent = 'Pause';
    q('#engineering-play').setAttribute('aria-pressed', 'true');
    schedule();
  });
  q('#engineering-step').addEventListener('click', () => { pause(); advance(); });
  q('#engineering-action').addEventListener('click', () => {
    if (!['fix', 'review'].includes(current())) return;
    pause(); index += 1; inspected = null; render();
  });
  q('#engineering-reset').addEventListener('click', () => { pause(); index = 0; inspected = null; render(); });
  lab.querySelectorAll('[data-engineering-step]').forEach(button => button.addEventListener('click', () => {
    pause(); inspected = button.dataset.engineeringStep; render(); pause();
  }));
  lab.addEventListener('toggle', () => { if (!lab.open) pause(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
  function openFromHash() { if (window.location.hash === '#engineering-playground') lab.open = true; }
  window.addEventListener('hashchange', openFromHash);
  openFromHash(); render();
})();
