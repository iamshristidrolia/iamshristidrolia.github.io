(() => {
  const lab = document.querySelector('#engineering-playground');
  if (!lab) return;
  const q = selector => lab.querySelector(selector);
  let stage = 'brief', checked = false, fixed = false, approved = false;
  const copy = {
    brief: ['Agree the brief', 'What should one row mean?', 'One delivered order, after returns. Start with a definition the team can review.'],
    draft: ['Inspect the AI draft', 'Plausible SQL. One missing decision.', 'The draft filters to delivered orders. A repeated source record still counts twice.'],
    checks: ['Run the checks', 'Let the tests challenge the draft.', 'Two source rows have order ID A101. A uniqueness check catches what syntax alone cannot.'],
    review: ['Review the change', 'A green check is not the final decision.', 'Review the business definition, the change and the test result before approving the example.']
  };
  function render() {
    lab.querySelectorAll('[data-engineering-step]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.engineeringStep === stage)));
    ['stage-label', 'heading', 'explanation'].forEach((key, i) => q('#engineering-' + key).textContent = copy[stage][i]);
    const artifact = q('#engineering-artifact');
    artifact.replaceChildren();
    if (stage === 'brief') {
      for (const line of ['orders → delivered_orders', 'One row = one order', 'Exclude cancellations and returns']) {
        const p = document.createElement('p'); p.textContent = line; artifact.append(p);
      }
    } else {
      const pre = document.createElement('pre');
      pre.textContent = 'SELECT ' + (fixed ? 'DISTINCT ' : '') + "order_id, amount\nFROM fictional_orders\nWHERE status = 'delivered';";
      artifact.append(pre);
      const note = document.createElement('p');
      note.textContent = fixed ? 'Exact duplicate removed in this toy dataset. Real changes need source-specific rules.' : 'A101 · $120 appears twice in the fictional source.';
      artifact.append(note);
    }
    q('#engineering-status').textContent = approved ? 'REVIEWED' : fixed ? 'CHECKED' : checked ? 'BLOCKED' : stage === 'brief' ? 'BRIEF' : 'DRAFT';
    q('#engineering-status').dataset.state = approved || fixed ? 'pass' : checked ? 'fail' : 'draft';
    q('#engineering-checks').replaceChildren();
    const checks = checked ? [fixed ? 'Pass: one row per order' : 'Fail: duplicate order A101', 'Pass: status rule applied', approved ? 'Human review: approved example' : 'Human review: pending'] : ['Grain: one row per order', 'Rule: delivered, after returns', 'Release: human review required'];
    checks.forEach(text => { const li = document.createElement('li'); li.textContent = text; q('#engineering-checks').append(li); });
    const action = q('#engineering-action');
    action.disabled = false;
    action.textContent = stage === 'brief' ? 'Inspect the draft' : stage === 'draft' ? 'Run checks' : stage === 'checks' ? (fixed ? 'Review the change' : checked ? 'Apply the grain fix & recheck' : 'Run checks') : approved ? 'Example reviewed' : fixed ? 'Approve the example' : checked ? 'Resolve the failed check first' : 'Run checks first';
    if (stage === 'review' && (!fixed || approved)) action.disabled = true;
    q('#engineering-feedback').textContent = approved ? 'Ready for a pull request. Nothing has been deployed.' : fixed ? 'All example checks pass. The change still needs your review.' : checked ? 'Review blocked until the duplicate is resolved.' : '';
  }
  lab.querySelectorAll('[data-engineering-step]').forEach(button => button.addEventListener('click', () => { stage = button.dataset.engineeringStep; render(); }));
  q('#engineering-action').addEventListener('click', () => {
    if (stage === 'brief') stage = 'draft';
    else if (stage === 'draft') { stage = 'checks'; checked = true; }
    else if (stage === 'checks') { if (!checked) checked = true; else if (!fixed) fixed = true; else stage = 'review'; }
    else if (fixed) approved = true;
    render();
  });
  q('#engineering-reset').addEventListener('click', () => { stage = 'brief'; checked = fixed = approved = false; render(); });
  render();
})();
