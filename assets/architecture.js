(() => {
  'use strict';
  const root = document.getElementById('architecture');
  if (!root) return;
  const tabs = [...root.querySelectorAll('[role="tab"]')];
  const panels = tabs.map(tab => document.getElementById(tab.getAttribute('aria-controls')));
  const map = root.querySelector('.architecture-map');
  function drawReturn() {
    if (!root.open || panels[0].hidden) return;
    const outer = map.getBoundingClientRect();
    if (!outer.width) return;
    const from = root.querySelector('[data-architecture-bank]').getBoundingClientRect();
    const to = root.querySelector('[data-architecture-normalize]').getBoundingClientRect();
    const endX = to.left + to.width / 2 - outer.left;
    root.querySelector('[data-architecture-wire]').setAttribute('d', `M ${from.right - outer.left} ${from.top + from.height / 2 - outer.top} H ${outer.width - 10} V 23 H ${endX} V ${to.top - outer.top - 4}`);
    const label = root.querySelector('[data-architecture-wire-label]');
    label.setAttribute('x', endX + 12);
    label.setAttribute('y', 14);
  }
  function selectTab(index, focus = false) {
    tabs.forEach((tab, i) => {
      tab.setAttribute('aria-selected', String(i === index));
      tab.tabIndex = i === index ? 0 : -1;
      panels[i].hidden = i !== index;
    });
    if (focus) tabs[index].focus();
    requestAnimationFrame(drawReturn);
  }
  function openLinkedDiagram(hash, focus = false) {
    const index = panels.findIndex(panel => '#' + panel.id === hash);
    if (index < 0) return;
    root.open = true;
    selectTab(index, focus);
    requestAnimationFrame(() => root.scrollIntoView({block: 'start', behavior: 'instant'}));
  }
  document.querySelectorAll('a[href="#architecture-fhir"], a[href="#architecture-models"]').forEach(link => {
    link.addEventListener('click', event => {
      event.preventDefault();
      const hash = link.getAttribute('href');
      if (location.hash !== hash) history.pushState(null, '', hash);
      openLinkedDiagram(hash, true);
    });
  });
  window.addEventListener('hashchange', () => openLinkedDiagram(location.hash));
  tabs.forEach((tab, index) => {
    panels[index].setAttribute('role', 'tabpanel');
    panels[index].setAttribute('aria-labelledby', tab.id);
    panels[index].tabIndex = 0;
    tab.addEventListener('click', () => {
      selectTab(index);
      history.replaceState(null, '', '#' + panels[index].id);
    });
    tab.addEventListener('keydown', event => {
      let next;
      if (event.key === 'ArrowRight') next = (index + 1) % tabs.length;
      if (event.key === 'ArrowLeft') next = (index + tabs.length - 1) % tabs.length;
      if (event.key === 'Home') next = 0;
      if (event.key === 'End') next = tabs.length - 1;
      if (next !== undefined) {
        event.preventDefault(); selectTab(next, true);
        history.replaceState(null, '', '#' + panels[next].id);
      }
    });
  });
  root.querySelector('.architecture-tabs').hidden = false;
  root.querySelector('.architecture-runs').hidden = false;
  root.querySelectorAll('[data-architecture-run]').forEach(button => button.addEventListener('click', () => {
    const next = button.dataset.architectureRun === 'next';
    root.querySelectorAll('[data-architecture-run]').forEach(item => item.setAttribute('aria-pressed', String(item === button)));
    root.querySelector('[data-architecture-rule]').textContent = next ? 'Updated shared rules loaded before validation.' : 'New failure pattern not yet covered.';
    root.querySelector('[data-architecture-validation]').textContent = next ? 'Illustration: the known pattern is normalized; all checks still apply.' : 'Identify an unfamiliar failure.';
    root.querySelector('[data-architecture-trace]').textContent = next ? '↳ Later run: reusable knowledge now informs normalization before validation.' : '↳ Later run: load updated rules back into Convert + normalize.';
    requestAnimationFrame(drawReturn);
  }));
  root.addEventListener('toggle', () => requestAnimationFrame(drawReturn));
  if (typeof ResizeObserver === 'function') new ResizeObserver(drawReturn).observe(map);
  else window.addEventListener('resize', drawReturn);
  selectTab(0);
  openLinkedDiagram(location.hash);
})();
