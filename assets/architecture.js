(() => {
  'use strict';
  const root = document.getElementById('architecture');
  if (!root || typeof HTMLDialogElement === 'undefined') return;
  const content = root.querySelector('.architecture-content');
  const tablist = root.querySelector('.architecture-tabs');
  const tabs = [...tablist.querySelectorAll('[role="tab"]')];
  const panels = tabs.map(tab => document.getElementById(tab.getAttribute('aria-controls')));
  const dialog = document.createElement('dialog');
  dialog.className = 'architecture architecture-dialog';
  dialog.id = 'architecture-dialog';
  dialog.setAttribute('aria-labelledby', 'architecture-dialog-title');
  const header = document.createElement('div');
  header.className = 'architecture-dialog-header';
  const top = document.createElement('div');
  top.className = 'architecture-dialog-top';
  const title = document.createElement('h2');
  title.id = 'architecture-dialog-title';
  title.textContent = 'Architecture in practice';
  const close = document.createElement('button');
  close.id = 'architecture-close';
  close.type = 'button';
  close.textContent = 'Close ×';
  close.setAttribute('aria-label', 'Close architecture');
  top.append(title, close);
  header.append(top, tablist);
  const scroller = document.createElement('div');
  scroller.className = 'architecture-dialog-scroll';
  scroller.append(content);
  dialog.append(header, scroller);
  document.body.append(dialog);
  root.open = false;
  // The two cards are the visible launchers; keep details only as a no-JS fallback.
  root.hidden = true;
  const entryFor = index => document.querySelector(`.architecture-choice[href="#${panels[index].id}"]`);
  document.querySelectorAll('.architecture-choice').forEach(link => {
    link.setAttribute('aria-haspopup', 'dialog');
    link.setAttribute('aria-controls', dialog.id);
  });
  const map = dialog.querySelector('.architecture-map');
  let session = null;
  function indexFor(hash) {
    return panels.findIndex(panel => '#' + panel.id === hash);
  }
  function drawReturn() {
    if (!dialog.open || panels[0].hidden) return;
    const outer = map.getBoundingClientRect();
    if (!outer.width) return;
    const from = dialog.querySelector('[data-architecture-bank]').getBoundingClientRect();
    const to = dialog.querySelector('[data-architecture-normalize]').getBoundingClientRect();
    const endX = to.left + to.width / 2 - outer.left;
    dialog.querySelector('[data-architecture-wire]').setAttribute('d', `M ${from.right - outer.left} ${from.top + from.height / 2 - outer.top} H ${outer.width - 10} V 23 H ${endX} V ${to.top - outer.top - 4}`);
    const label = dialog.querySelector('[data-architecture-wire-label]');
    label.setAttribute('x', endX + 12);
    label.setAttribute('y', 14);
  }
  function selectTab(index, focus = false) {
    tabs.forEach((tab, i) => {
      tab.setAttribute('aria-selected', String(i === index));
      tab.tabIndex = i === index ? 0 : -1;
      panels[i].hidden = i !== index;
    });
    scroller.scrollTop = 0;
    scroller.scrollLeft = 0;
    if (focus) tabs[index].focus({preventScroll: true});
    requestAnimationFrame(drawReturn);
  }
  function openDiagram(index, opener = entryFor(index), previousUrl = location.href) {
    if (!dialog.open) {
      const properties = ['position', 'top', 'left', 'width', 'overflow'];
      session = {
        x: window.scrollX, y: window.scrollY, opener, url: previousUrl,
        styles: properties.map(name => [name, document.body.style.getPropertyValue(name), document.body.style.getPropertyPriority(name)])
      };
      document.body.style.position = 'fixed';
      document.body.style.top = `-${session.y}px`;
      document.body.style.left = `-${session.x}px`;
      document.body.style.width = '100%';
      document.body.style.overflow = 'hidden';
      dialog.showModal();
    }
    selectTab(index, true);
    history.replaceState(history.state, '', '#' + panels[index].id);
  }
  function closeDiagram({restoreUrl = true, restorePosition = true} = {}) {
    if (!session) return;
    const previous = session;
    session = null;
    if (dialog.open) dialog.close();
    previous.styles.forEach(([name, value, priority]) => {
      if (value) document.body.style.setProperty(name, value, priority);
      else document.body.style.removeProperty(name);
    });
    if (restoreUrl) history.replaceState(history.state, '', previous.url);
    if (restorePosition) {
      const opener = previous.opener?.isConnected && previous.opener.getClientRects().length ? previous.opener : entryFor(0);
      opener.focus({preventScroll: true});
      window.scrollTo({left: previous.x, top: previous.y, behavior: 'instant'});
    }
  }
  function revealTarget(hash) {
    let id;
    try { id = decodeURIComponent(hash.slice(1)); } catch (_) { return; }
    const target = document.getElementById(id);
    if (!target) return;
    for (let node = target; node; node = node.parentElement) {
      if (node.tagName === 'DETAILS') node.open = true;
    }
    target.scrollIntoView({block: 'start', behavior: 'instant'});
  }
  document.addEventListener('click', event => {
    if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    const link = event.target.closest('a[href]');
    if (!link || link.hasAttribute('download') || (link.target && link.target !== '_self')) return;
    const url = new URL(link.href, location.href);
    const samePage = url.origin === location.origin && url.pathname === location.pathname && url.search === location.search;
    const index = samePage ? indexFor(url.hash) : -1;
    if (index >= 0 || (samePage && url.hash === '#architecture')) {
      event.preventDefault();
      openDiagram(Math.max(0, index), link);
    } else if (dialog.contains(link)) {
      closeDiagram({restorePosition: !samePage});
      if (samePage && url.hash) {
        event.preventDefault();
        location.hash = url.hash;
        revealTarget(url.hash);
      }
    }
  });
  close.addEventListener('click', () => closeDiagram());
  dialog.addEventListener('keydown', event => {
    if (event.key !== 'Tab') return;
    const stops = [...dialog.querySelectorAll('button, a[href], [tabindex]')]
      .filter(node => node.tabIndex >= 0 && !node.disabled && node.getClientRects().length);
    const first = stops[0], last = stops[stops.length - 1];
    if ((event.shiftKey && document.activeElement === first) || (!event.shiftKey && document.activeElement === last)) {
      event.preventDefault();
      (event.shiftKey ? last : first).focus();
    }
  });
  dialog.addEventListener('cancel', event => {
    event.preventDefault();
    closeDiagram();
  });
  dialog.addEventListener('close', () => {
    if (!dialog.open) closeDiagram();
  });
  window.addEventListener('hashchange', event => {
    const index = indexFor(location.hash);
    if (index >= 0) {
      const oldUrl = new URL(event.oldURL);
      if (indexFor(oldUrl.hash) >= 0 || oldUrl.hash === '#architecture') oldUrl.hash = '';
      openDiagram(index, entryFor(index), oldUrl.href);
    } else if (dialog.open) {
      closeDiagram({restoreUrl: false, restorePosition: false});
      revealTarget(location.hash);
    }
  });
  tabs.forEach((tab, index) => {
    panels[index].setAttribute('role', 'tabpanel');
    panels[index].setAttribute('aria-labelledby', tab.id);
    panels[index].tabIndex = 0;
    tab.addEventListener('click', () => {
      selectTab(index);
      history.replaceState(history.state, '', '#' + panels[index].id);
    });
    tab.addEventListener('keydown', event => {
      let next;
      if (event.key === 'ArrowRight') next = (index + 1) % tabs.length;
      if (event.key === 'ArrowLeft') next = (index + tabs.length - 1) % tabs.length;
      if (event.key === 'Home') next = 0;
      if (event.key === 'End') next = tabs.length - 1;
      if (next !== undefined) {
        event.preventDefault();
        selectTab(next, true);
        history.replaceState(history.state, '', '#' + panels[next].id);
      }
    });
  });
  tablist.hidden = false;
  dialog.querySelector('.architecture-runs').hidden = false;
  dialog.querySelectorAll('[data-architecture-run]').forEach(button => button.addEventListener('click', () => {
    const next = button.dataset.architectureRun === 'next';
    dialog.querySelectorAll('[data-architecture-run]').forEach(item => item.setAttribute('aria-pressed', String(item === button)));
    dialog.querySelector('[data-architecture-rule]').textContent = next ? 'Updated shared rules loaded before validation.' : 'New failure pattern not yet covered.';
    dialog.querySelector('[data-architecture-validation]').textContent = next ? 'Illustration: the known pattern is normalized; all checks still apply.' : 'Identify an unfamiliar failure.';
    dialog.querySelector('[data-architecture-trace]').textContent = next ? '↳ Later run: reusable knowledge now informs normalization before validation.' : '↳ Later run: load updated rules back into Convert + normalize.';
    requestAnimationFrame(drawReturn);
  }));
  if (typeof ResizeObserver === 'function') new ResizeObserver(drawReturn).observe(map);
  else window.addEventListener('resize', drawReturn);
  selectTab(0);
  const initialIndex = indexFor(location.hash);
  if (initialIndex >= 0 || location.hash === '#architecture') {
    const url = new URL(location.href);
    url.hash = '';
    // A direct link has no prior in-page opener: return to the architecture entry.
    entryFor(Math.max(0, initialIndex)).scrollIntoView({block: 'start', behavior: 'instant'});
    openDiagram(Math.max(0, initialIndex), entryFor(Math.max(0, initialIndex)), url.href);
  }
})();
