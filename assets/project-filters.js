(() => {
  'use strict';
  const dock = document.getElementById('project-filter-dock');
  if (!dock) return;
  const panel = document.getElementById('project-filter-dialog');
  const opener = document.getElementById('project-filter-open');
  const fields = document.getElementById('project-filter-fields');
  const inline = document.querySelector('.library .filters');
  const header = document.querySelector('.site-header');
  const grid = document.querySelector('.library .project-grid');
  const mobile = matchMedia('(max-width: 820px)');
  const controls = [...inline.querySelectorAll('input,select')];
  const copies = new Map();
  let scrollBefore = 0;
  let overflowBefore = '';
  let applying = false;
  let frame = 0;
  let dockActive = false;

  // Reuse the exact option labels from the rendered public project filters.
  controls.forEach(control => {
    const label = control.closest('label').cloneNode(true);
    const copy = label.querySelector('input,select');
    copy.id = 'panel-' + control.id;
    copies.set(control.id, copy);
    fields.append(label);
  });
  const trackLabel = document.createElement('label');
  trackLabel.textContent = 'Explore by focus';
  const trackSelect = document.createElement('select');
  trackSelect.id = 'panel-project-track';
  document.querySelectorAll('[data-track]').forEach(button => {
    const option = document.createElement('option');
    option.value = button.dataset.track;
    option.textContent = button.textContent;
    trackSelect.append(option);
  });
  trackLabel.append(trackSelect);
  fields.prepend(trackLabel);
  const currentTrack = () => document.querySelector('[data-track][aria-pressed="true"]')?.dataset.track || '';
  const state = () => Object.fromEntries(controls.map(control => [control.id, control.value]));

  function positionDock() {
    frame = 0;
    const headerHeight = header.getBoundingClientRect().height;
    const inlineBounds = inline.getBoundingClientRect();
    dock.style.top = headerHeight + 'px';
    // Keep the dock available when Apply places results just below it. Hide it
    // again when the reader returns to the beginning of the inline controls.
    if (!mobile.matches || inlineBounds.top >= headerHeight) dockActive = false;
    else if (inlineBounds.bottom <= headerHeight) dockActive = true;
    dock.hidden = !dockActive;
    grid.style.scrollMarginTop = (headerHeight + (dock.hidden ? 0 : dock.offsetHeight) + 16) + 'px';
  }
  function queuePosition() {
    if (!frame) frame = requestAnimationFrame(positionDock);
  }
  function moveToResults() {
    positionDock();
    if (mobile.matches) {
      dockActive = true;
      dock.hidden = false;
      grid.style.scrollMarginTop = (header.getBoundingClientRect().height + dock.offsetHeight + 16) + 'px';
    }
    const destination = document.querySelector('#project-empty:not([hidden])') || grid;
    destination.style.scrollMarginTop = grid.style.scrollMarginTop;
    destination.tabIndex = -1;
    destination.focus({preventScroll: true});
    const offset = parseFloat(grid.style.scrollMarginTop);
    window.scrollTo({top: scrollY + destination.getBoundingClientRect().top - offset, behavior: 'instant'});
  }
  function apply(values, track) {
    window.dispatchEvent(new CustomEvent('project-filter-apply', {detail: {values, track}}));
  }
  function updateChips() {
    const active = document.getElementById('project-active-filters');
    active.replaceChildren();
    const addChip = (label, remove) => {
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.textContent = label + ' ×';
      chip.setAttribute('aria-label', 'Remove filter: ' + label);
      chip.addEventListener('click', () => { remove(); moveToResults(); });
      active.append(chip);
    };
    const track = currentTrack();
    if (track) addChip(trackSelect.querySelector(`option[value="${track}"]`).textContent, () => apply(state(), ''));
    controls.forEach(control => {
      if (!control.value) return;
      const label = control.tagName === 'SELECT' ? control.selectedOptions[0].textContent : 'Search: ' + control.value;
      addChip(label, () => apply({...state(), [control.id]: ''}, currentTrack()));
    });
    active.hidden = !active.childElementCount;
    document.getElementById('project-filter-count').textContent = document.getElementById('project-count').textContent.replace(/^Showing /, '');
    positionDock();
  }
  function cancel() { panel.close('cancel'); }
  opener.addEventListener('click', () => {
    controls.forEach(control => { copies.get(control.id).value = control.value; });
    trackSelect.value = currentTrack();
    scrollBefore = scrollY;
    overflowBefore = document.body.style.overflow;
    applying = false;
    panel.showModal();
    document.body.style.overflow = 'hidden';
    document.getElementById('project-filter-cancel').focus({preventScroll: true});
  });
  document.getElementById('project-filter-cancel').addEventListener('click', cancel);
  panel.addEventListener('cancel', event => { event.preventDefault(); cancel(); });
  panel.addEventListener('close', () => {
    document.body.style.overflow = overflowBefore;
    if (applying) moveToResults();
    else {
      window.scrollTo({top: scrollBefore, behavior: 'instant'});
      (mobile.matches ? opener : controls[0]).focus({preventScroll: true});
    }
    positionDock();
  });
  document.getElementById('project-filter-clear').addEventListener('click', () => {
    copies.forEach(control => { control.value = ''; });
    trackSelect.value = '';
  });
  document.getElementById('project-filter-form').addEventListener('submit', event => {
    event.preventDefault();
    applying = true;
    apply(Object.fromEntries([...copies].map(([id, control]) => [id, control.value])), trackSelect.value);
    panel.close('apply');
  });
  window.addEventListener('projects-filtered', updateChips);
  window.addEventListener('scroll', queuePosition, {passive: true});
  window.addEventListener('resize', queuePosition);
  new ResizeObserver(queuePosition).observe(header);
  mobile.addEventListener('change', () => { if (panel.open) cancel(); positionDock(); });
  updateChips();
})();
