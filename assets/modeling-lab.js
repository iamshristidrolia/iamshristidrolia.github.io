(() => {
  const controls = ['deduplicate', 'cancelled', 'returns'].map(name => document.getElementById(`lab-${name}`));
  if (controls.some(control => !control)) return;
  const rows = [
    {id: 'A101', status: 'delivered', amount: 120},
    {id: 'A101', status: 'delivered', amount: 120},
    {id: 'A102', status: 'cancelled', amount: 80},
    {id: 'A103', status: 'delivered', amount: 60},
    {id: 'A104', status: 'returned', amount: 40},
    {id: 'A105', status: 'delivered', amount: 100}
  ];
  function update() {
    const [unique, cancel, returns] = controls.map(control => control.checked);
    const seen = new Set();
    const eligible = rows.filter(row => {
      if (unique && seen.has(row.id)) return false;
      seen.add(row.id);
      return !(cancel && row.status === 'cancelled') && !(returns && row.status === 'returned');
    });
    document.getElementById('lab-total').textContent = new Intl.NumberFormat('en-US', {style: 'currency', currency: 'USD', maximumFractionDigits: 0}).format(eligible.reduce((total, row) => total + row.amount, 0));
    document.getElementById('lab-explanation').textContent = `${eligible.length} included ${unique ? 'orders' : 'source rows'}. ${unique ? 'Duplicates removed.' : 'Repeated orders can be counted more than once.'}`;
    const complete = unique && cancel && returns;
    document.getElementById('lab-verdict').textContent = complete
      ? 'All three rules are explicit. The result matches this example’s agreed definition.'
      : 'The result changed because the definition changed. Review the disabled rules before treating this as delivered revenue.';
    document.getElementById('lab-contract').textContent = `metric: delivered_revenue\ngrain: ${unique ? 'order' : 'source_row'}\ncurrency: USD\nowner: revenue_operations\nrules:\n  unique_order: ${unique}\n  exclude_cancelled: ${cancel}\n  exclude_returned: ${returns}\nreview: ${complete ? 'business_definition_agreed' : 'definition_review_required'}`;
  }
  controls.forEach(control => control.addEventListener('change', update));
  update();
})();
