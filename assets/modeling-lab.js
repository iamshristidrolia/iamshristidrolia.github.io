(() => {
  const root = document.querySelector('.modeling-lab');
  if (!root) return;
  const rows = [
    {id: 'A101', status: 'delivered', amount: 120},
    {id: 'A101', status: 'duplicate', amount: 120},
    {id: 'A102', status: 'cancelled', amount: 80},
    {id: 'A103', status: 'delivered', amount: 60},
    {id: 'A104', status: 'returned', amount: 40},
    {id: 'A105', status: 'delivered', amount: 100}
  ];
  const teams = {
    sales: {name: 'Sales', metric: 'Originally booked', purpose: 'what was originally booked?', rule: 'Keep every unique booking', detail: 'Later cancellations and returns stay in this historical total.', exclude: ['duplicate']},
    operations: {name: 'Operations', metric: 'Fulfilled gross', purpose: 'what did we fulfill?', rule: 'Exclude cancellations', detail: 'A returned order was still fulfilled before it came back.', exclude: ['duplicate', 'cancelled']},
    finance: {name: 'Finance', metric: 'Delivered after returns', purpose: 'what delivered value remains?', rule: 'Exclude cancellations and returns', detail: 'Only delivered orders that were not returned remain.', exclude: ['duplicate', 'cancelled', 'returned']}
  };
  const money = amount => `$${amount}`;
  const total = team => rows.filter(row => !team.exclude.includes(row.status)).reduce((sum, row) => sum + row.amount, 0);
  const get = id => root.querySelector(`#lab-${id}`);
  let selected = 'sales';
  let step = 'source';
  function update(announce = true) {
    const team = teams[selected];
    root.querySelectorAll('[data-lab-team]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.labTeam === selected)));
    get('purpose').textContent = `${team.name} asks: ${team.purpose}`;
    get('rule').textContent = team.rule;
    get('rule-detail').textContent = team.detail;
    get('metric').textContent = `${team.name} · ${team.metric}`;
    const amount = money(total(team));
    const amountChanged = get('total').getAttribute('aria-label') !== amount;
    get('total').setAttribute('aria-label', amount);
    get('total').replaceChildren(...Array.from(amount, digit => {
      const flap = document.createElement('span');
      flap.className = 'lab-flap';
      flap.setAttribute('aria-hidden', 'true');
      flap.textContent = digit;
      return flap;
    }));
    if (announce && step === 'answer' && amountChanged && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      get('total').querySelectorAll('.lab-flap').forEach((flap, index) => flap.animate(
        [{transform: 'rotateX(-75deg)', opacity: .4}, {transform: 'rotateX(0)', opacity: 1}],
        {duration: 280, delay: index * 35, easing: 'ease-out', fill: 'backwards'}
      ));
    }
    get('equation').textContent = `$520 − $120 duplicate${selected !== 'sales' ? ' − $80 cancelled' : ''}${selected === 'finance' ? ' − $40 returned' : ''} = ${money(total(team))}`;
    get('order-decisions').replaceChildren(...rows.map(row => {
      const included = !team.exclude.includes(row.status);
      const card = document.createElement('div');
      card.className = `lab-order ${included ? 'lab-included' : 'lab-excluded'}`;
      const title = document.createElement('strong');
      title.textContent = `${row.id} · ${money(row.amount)}`;
      const status = document.createElement('small');
      status.textContent = `${included ? 'Included' : 'Excluded'} · ${row.status}`;
      card.append(title, status);
      return card;
    }));
    get('comparison').replaceChildren(...Object.entries(teams).map(([key, definition]) => {
      const row = document.createElement('div');
      row.className = `lab-comparison-row${key === selected ? ' is-selected' : ''}`;
      const label = document.createElement('span');
      label.textContent = `${definition.name} · ${definition.metric}`;
      const bar = document.createElement('div');
      bar.className = 'lab-bar';
      bar.style.setProperty('--lab-fill', `${total(definition) / 400 * 100}%`);
      bar.setAttribute('aria-hidden', 'true');
      const value = document.createElement('strong');
      value.textContent = money(total(definition));
      row.append(label, bar, value);
      return row;
    }));
    get('contract').textContent = `owner: ${team.name}\nmetric: ${team.metric}\ngrain: one row per order\ncurrency: USD\nexclude: ${team.exclude.join(', ')}`;
    if (announce) get('announcement').textContent = `${team.name}: ${team.metric}, ${money(total(team))}. ${team.rule}.`;
  }
  function showStep(next, moveFocus = false) {
    step = next;
    for (const name of ['source', 'model', 'answer']) get(name).hidden = name !== step;
    get('context').hidden = step === 'source';
    root.querySelectorAll('[data-lab-step]').forEach(button => {
      if (button.dataset.labStep === step) button.setAttribute('aria-current', 'step');
      else button.removeAttribute('aria-current');
    });
    if (moveFocus) root.querySelector(`[data-lab-step="${step}"]`).focus();
    update(step !== 'source');
  }
  root.querySelectorAll('[data-lab-team]').forEach(button => button.addEventListener('click', () => {
    selected = button.dataset.labTeam;
    update();
  }));
  root.querySelectorAll('[data-lab-step]').forEach(button => button.addEventListener('click', () => showStep(button.dataset.labStep)));
  root.querySelectorAll('[data-lab-go]').forEach(button => button.addEventListener('click', () => showStep(button.dataset.labGo, true)));
  update(false);
})();
