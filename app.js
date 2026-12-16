(() => {
  'use strict';
  const data = window.PORTFOLIO;
  document.querySelector('#resume-print')?.addEventListener('click', () => window.print());
  const theme = document.querySelector('#theme');
  try { if (localStorage.getItem('portfolio-theme') === 'dark') document.body.classList.add('dark'); } catch (_) {}
  const updateTheme = () => theme.setAttribute('aria-label', `Switch to ${document.body.classList.contains('dark') ? 'light' : 'dark'} theme`);
  updateTheme();
  theme.addEventListener('click', () => { document.body.classList.toggle('dark'); updateTheme(); try { localStorage.setItem('portfolio-theme', document.body.classList.contains('dark') ? 'dark' : 'light'); } catch (_) {} });
  const menuButton = document.querySelector('#menu');
  const navigation = document.querySelector('#navigation');
  let menuScrollStart = 0;
  const setMenuOpen = open => {
    if (open) menuScrollStart = window.scrollY;
    navigation.classList.toggle('open', open);
    menuButton.setAttribute('aria-expanded', String(open));
    menuButton.textContent = open ? 'Close' : 'Menu';
  };
  menuButton.addEventListener('click', () => setMenuOpen(!navigation.classList.contains('open')));
  navigation.addEventListener('click', event => {
    if (event.target.closest('a')) setMenuOpen(false);
  });
  document.addEventListener('click', event => {
    if (!event.target.closest('.site-header')) setMenuOpen(false);
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && navigation.classList.contains('open')) {
      setMenuOpen(false);
      menuButton.focus();
    }
  });
  window.addEventListener('scroll', () => {
    if (navigation.classList.contains('open') && Math.abs(window.scrollY - menuScrollStart) > 24) setMenuOpen(false);
  }, {passive: true});
  window.addEventListener('pageshow', () => setMenuOpen(false));

  const credentialsToggle = document.getElementById('credentials-toggle');
  if (credentialsToggle) {
    const credentialsList = document.getElementById('credentials-list');
    const mobileCredentials = window.matchMedia('(max-width: 820px)');
    let expandedOnMobile = false;
    const updateCredentials = () => {
      const expanded = !mobileCredentials.matches || expandedOnMobile;
      credentialsToggle.hidden = !mobileCredentials.matches;
      credentialsToggle.setAttribute('aria-expanded', String(expanded));
      credentialsToggle.textContent = expanded ? 'Show fewer credentials' : 'See all credentials';
      credentialsList.hidden = !expanded;
    };
    credentialsToggle.addEventListener('click', () => {
      expandedOnMobile = !expandedOnMobile;
      updateCredentials();
    });
    mobileCredentials.addEventListener('change', updateCredentials);
    updateCredentials();
  }
  const legacy = {home:'/',work:'/projects/',journey:'/experience/',recognition:'/recognition/',explore:'/innovation/',resume:'/resume/',connect:'/leadership/'};
  if (location.pathname === '/' && location.hash) {
    const hash = decodeURIComponent(location.hash.slice(1));
    const slug = hash.replace(/^(project\/|project-)/, '');
    if (hash.startsWith('recognition/')) location.replace(`/recognition/#${encodeURIComponent(hash.slice(12))}`);
    else if (hash.startsWith('work?')) location.replace(`/projects/?${hash.split('?').slice(1).join('?')}`);
    else if (legacy[hash]) location.replace(legacy[hash]);
    else if (data.projects.some(p => p.slug === slug)) location.replace(`/projects/#${slug}`);
  }
  const dialog = document.querySelector('#search-dialog');
  const query = document.querySelector('#global-search');
  const results = document.querySelector('#search-results');
  const entries = [
    ...data.projects.map(p => ({title:p.title,text:`${p.summary} ${p.contribution} ${p.outcome} ${p.roleLabel || ''} ${p.employer} ${p.industry || ''} ${p.customerRegion || ''} ${p.deliveryMode || ''} ${p.periodLabel || ''} ${p.durationLabel || ''} ${p.engagementType || ''} ${p.stage || p.status || ''} ${p.tags.join(' ').replaceAll('-', ' ')} ${(p.useCases || []).join(' ')} ${(p.challenges || []).join(' ')} ${(p.designDecisions || []).join(' ')} ${(p.dataObjects || []).join(' ')} ${(p.engineeringHighlights || []).join(' ')} ${(p.phases || []).join(' ')} ${(p.highlights || []).join(' ')} ${p.stack.join(' ')} ${p.tags.join(' ')}`,url:`/projects/#${p.slug}`,kind:p.employer})),
    ...data.recognition.filter(r => r.publicFeatured).map(r => ({title:r.title,text:r.description,url:`/recognition/#${r.id}`,kind:r.category})),
    ...data.publications.map(p => ({title:p.title,text:p.summary,url:p.url,kind:'Publication'})),
    ...data.career.map(c => ({title:`${c.title} - ${c.employer}`,text:c.summary,url:'/experience/',kind:'Career'})),
    {title:'Leadership',text:'Team management governance strategy collaboration',url:'/leadership/',kind:'Page'},
    {title:'Innovation & AI',text:'FHIR provisional patent AI-enabled data modeling',url:'/innovation/',kind:'Page'},
    {title:'Resume',text:'Print professional resume experience education skills',url:'/resume/',kind:'Page'},
    {title:'Experience',text:'Career history education skills capabilities credentials leadership',url:'/experience/',kind:'Page'}
  ];
  const focusSuggestions = [
    {title:'AI-assisted engineering', url:'/projects/?track=AI', kind:'Explore AI work'},
    {title:'Data platforms & cloud architecture', url:'/projects/?track=Cloud', kind:'Explore platform work'},
    {title:'Data governance & quality', url:'/projects/?track=Governance', kind:'Explore governance'},
    {title:'Analytics & machine learning foundations', url:'/projects/?track=Analytics', kind:'Explore analytics'},
    {title:'ERP / SAP modernization', url:'/projects/?track=SAP', kind:'Explore enterprise depth'},
    {title:'Technical leadership', url:'/leadership/', kind:'Explore leadership'}
  ];
  function search() {
    const term = query.value.trim().toLowerCase();
    const matches = term ? entries.filter(e => `${e.title} ${e.text}`.toLowerCase().includes(term)) : focusSuggestions;
    results.replaceChildren();
    for (const item of matches) { const link = document.createElement('a'); link.href = item.url; link.append(document.createTextNode(item.title)); const label = document.createElement('span'); label.textContent = item.kind; link.append(label); results.append(link); }
    document.querySelector('#search-status').textContent = term ? `${matches.length} results` : 'Explore by focus';
  }
  document.querySelector('#open-search').addEventListener('click', () => { dialog.showModal(); search(); query.focus(); });
  document.querySelector('#close-search').addEventListener('click', () => dialog.close());
  query.addEventListener('input', search);
  results.addEventListener('click', event => { if(event.target.closest('a')) dialog.close(); });
  dialog.addEventListener('click', event => { if (event.target === dialog) { const r = dialog.getBoundingClientRect(); if(event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) dialog.close(); } });
  document.addEventListener('keydown', event => { if(((event.key === '/' && !['INPUT','TEXTAREA','SELECT'].includes(document.activeElement.tagName)) || ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k')) && !dialog.open) { event.preventDefault(); dialog.showModal(); search(); query.focus(); } });
  function openLinkedDetail() {
    if (!location.hash) return;
    const target = document.getElementById(decodeURIComponent(location.hash.slice(1)));
    if (target && target.tagName === 'DETAILS') { target.open = true; target.scrollIntoView({block:'start'}); }
  }
  window.addEventListener('hashchange', openLinkedDetail);
  openLinkedDetail();
  const contextToggle = document.querySelector('#context-toggle');
  contextToggle?.addEventListener('click', () => {
    const withContext = contextToggle.getAttribute('aria-pressed') !== 'true';
    contextToggle.setAttribute('aria-pressed', String(withContext));
    document.querySelector('#context-total').textContent = withContext ? '$280' : '$520';
    document.querySelector('#context-explanation').textContent = withContext
      ? 'Count each order once. Exclude cancellations and returns. That changes the answer.'
      : 'The query runs. But did we ask the right question?';
  });
  const projectQuery = document.querySelector('#project-query');
  if(projectQuery) {
    const employer = document.querySelector('#project-employer');
    const industry = document.querySelector('#project-industry');
    const themeFilter = document.querySelector('#project-theme');
    const useCase = document.querySelector('#project-use-case');
    const showMore = document.querySelector('#show-more');
    const reset = document.querySelector('#reset-projects');
    const cards = [...document.querySelectorAll('[data-project]')];
    const trackButtons = [...document.querySelectorAll('[data-track]')];
    let track = new URLSearchParams(location.search).get('track') || '';
    if (!['SAP', 'Cloud', 'AI', 'Governance', 'Analytics'].includes(track)) track = '';
    let limit = new URLSearchParams(location.search).get('all') === '1' ? cards.length : 6;
    function filter() {
      const term = projectQuery.value.toLowerCase().trim();
      const active = Boolean(term || employer.value || industry.value || themeFilter.value || useCase.value || track);
      const matches = cards.filter(card => (!term || card.dataset.search.toLowerCase().includes(term)) && (!employer.value || card.dataset.employer === employer.value) && (!industry.value || card.dataset.industry === industry.value) && (!themeFilter.value || JSON.parse(card.dataset.themes).includes(themeFilter.value)) && (!useCase.value || JSON.parse(card.dataset.useCases).includes(useCase.value)) && (!track || JSON.parse(card.dataset.tracks).includes(track)));
      cards.forEach(card => { card.hidden = true; });
      const shown = active ? matches : matches.slice(0, limit);
      shown.forEach(card => { card.hidden = false; });
      document.querySelector('#project-count').textContent = `Showing ${shown.length} of ${matches.length} projects`;
      document.querySelector('#project-empty').hidden = matches.length > 0;
      showMore.hidden = active || shown.length === matches.length;
      reset.hidden = !active && limit === 6;
      trackButtons.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.track === track)));
      showMore.textContent = `Show all ${cards.length} projects`;
      if (document.getElementById('project-filter-dock')) window.dispatchEvent(new CustomEvent('projects-filtered'));
    }
    function revealHash() {
      let slug;
      try { slug = decodeURIComponent(location.hash.slice(1)); } catch (_) { return; }
      const target = cards.find(card => card.id === slug);
      if (!target) return;
      projectQuery.value = ''; employer.value = ''; industry.value = ''; themeFilter.value = ''; useCase.value = ''; track = '';
      limit = Math.max(limit, cards.indexOf(target) + 1);
      filter();
      const detail = target.querySelector('details');
      if (detail) detail.open = true;
      requestAnimationFrame(() => target.scrollIntoView({block:'start'}));
    }
    trackButtons.forEach(button => button.addEventListener('click', () => { track = button.dataset.track; limit = 6; filter(); }));
    projectQuery.addEventListener('input', filter);
    employer.addEventListener('change', filter);
    industry.addEventListener('change', filter);
    themeFilter.addEventListener('change', filter);
    useCase.addEventListener('change', filter);
    window.addEventListener('project-filter-apply', event => {
      const values = event.detail.values;
      [projectQuery, employer, industry, themeFilter, useCase].forEach(control => { control.value = values[control.id] || ''; });
      track = ['', 'SAP', 'Cloud', 'AI', 'Governance', 'Analytics'].includes(event.detail.track) ? event.detail.track : '';
      limit = 6;
      filter();
    });
    showMore.addEventListener('click', () => { const firstNew = cards.filter(card => card.hidden)[0]; limit = cards.length; filter(); if (firstNew) { firstNew.querySelector('h2 a').focus({preventScroll:true}); } });
    reset.addEventListener('click', () => { projectQuery.value = ''; employer.value = ''; industry.value = ''; themeFilter.value = ''; useCase.value = ''; track = ''; limit = 6; filter(); projectQuery.focus(); });
    projectQuery.value = new URLSearchParams(location.search).get('q') || '';
    window.addEventListener('hashchange', revealHash);
    document.querySelector('.project-grid').addEventListener('click', event => { const link = event.target.closest('h2 a'); if (link && link.hash === location.hash) revealHash(); });
    filter();
    revealHash();
  }
})();
