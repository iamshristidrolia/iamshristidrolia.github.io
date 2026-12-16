(() => {
  const root = document.querySelector('.experience-workspace');
  if (!root) return;
  const panes = [...root.querySelectorAll('[data-experience-pane]')];
  const chapters = [...root.querySelectorAll('[data-company]')];
  const views = [...root.querySelectorAll('[data-experience-view]')];
  const companies = [...root.querySelectorAll('[data-company-choice]')];
  const select = document.getElementById('career-select');
  const header = document.querySelector('.site-header');
  const nav = root.querySelector('.experience-views');
  const picker = root.querySelector('.company-picker');
  let company = 'novocure';
  function measure() {
    root.style.setProperty('--experience-header', `${header.getBoundingClientRect().height}px`);
    root.style.setProperty('--experience-nav', `${nav.getBoundingClientRect().height}px`);
  }
  function show(hash, scroll = false) {
    const id = hash.replace(/^#/, '');
    const career = chapters.find(chapter => chapter.id === id);
    if (career) company = career.dataset.company;
    else if (!id || id === 'experience') company = 'novocure';
    const skill = id ? root.querySelector('.skill-topic#' + CSS.escape(id)) : null;
    const view = id === 'skills' || skill ? 'skills' : ['education','credentials'].includes(id) ? 'learning' : 'career';
    panes.forEach(pane => pane.hidden = pane.dataset.experiencePane !== view);
    chapters.forEach(chapter => chapter.hidden = chapter.dataset.company !== company);
    views.forEach(link => {
      if (link.dataset.experienceView === view) link.setAttribute('aria-current','page');
      else link.removeAttribute('aria-current');
    });
    companies.forEach(link => {
      if (link.dataset.companyChoice === company) link.setAttribute('aria-current','location');
      else link.removeAttribute('aria-current');
    });
    select.value = `career-${company}`;
    if (skill) skill.open = true;
    if (id === 'credentials') {
      document.getElementById('credentials-list').hidden = false;
      const toggle = document.getElementById('credentials-toggle');
      toggle.setAttribute('aria-expanded','true');
      toggle.textContent = 'Hide credentials';
    }
    measure();
    if (scroll) requestAnimationFrame(() => {
      const target = skill || (id === 'credentials' ? document.getElementById(id) : panes.find(p => p.dataset.experiencePane === view));
      const extra = view === 'career' && window.matchMedia('(max-width:820px)').matches ? picker.getBoundingClientRect().height : 0;
      const offset = header.getBoundingClientRect().height + nav.getBoundingClientRect().height + extra + 20;
      // The career pane starts with the mobile selector; align the chapter below it.
      const destination = view === 'career' ? chapters.find(c => !c.hidden) : target;
      if (skill || document.activeElement?.closest('[hidden]')) {
        const focusTarget = skill?.querySelector('summary') || destination.querySelector('h2');
        if (focusTarget) {
          if (focusTarget.tagName !== 'SUMMARY') focusTarget.setAttribute('tabindex','-1');
          focusTarget.focus({preventScroll:true});
        }
      }
      window.scrollTo({top:Math.max(0,window.scrollY + destination.getBoundingClientRect().top-offset),behavior:'instant'});
    });
  }
  function navigate(hash) {
    if (location.hash !== hash) history.pushState(null,'',hash);
    show(hash,true);
  }
  root.addEventListener('click', event => {
    const link = event.target.closest('a[href^="#"]');
    if (!link || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const hash = link.getAttribute('href');
    if (!document.getElementById(hash.slice(1))) return;
    event.preventDefault(); navigate(hash);
  });
  select.addEventListener('change', () => navigate('#' + select.value));
  window.addEventListener('hashchange', () => show(location.hash,true));
  window.addEventListener('popstate', () => show(location.hash,true));
  const observer = new ResizeObserver(measure);
  observer.observe(header); observer.observe(nav);
  root.classList.add('is-enhanced');
  show(location.hash, Boolean(location.hash));
})();
