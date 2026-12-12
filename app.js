(() => {
  'use strict';
  const data = window.PORTFOLIO;
  const theme = document.querySelector('#theme');
  try { if (localStorage.getItem('portfolio-theme') === 'dark') document.body.classList.add('dark'); } catch (_) {}
  const updateTheme = () => theme.setAttribute('aria-label', `Switch to ${document.body.classList.contains('dark') ? 'light' : 'dark'} theme`);
  updateTheme();
  theme.addEventListener('click', () => { document.body.classList.toggle('dark'); updateTheme(); try { localStorage.setItem('portfolio-theme', document.body.classList.contains('dark') ? 'dark' : 'light'); } catch (_) {} });
  document.querySelector('#menu').addEventListener('click', event => { const open = document.querySelector('#navigation').classList.toggle('open'); event.currentTarget.setAttribute('aria-expanded', String(open)); });
  const legacy = {home:'/',work:'/projects/',journey:'/journey/',recognition:'/recognition/',explore:'/innovation/',resume:'/journey/',connect:'/leadership/'};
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
    ...data.projects.map(p => ({title:p.title,text:`${p.summary} ${p.stack.join(' ')} ${p.tags.join(' ')}`,url:`/projects/#${p.slug}`,kind:p.employer})),
    ...data.recognition.filter(r => r.publicFeatured).map(r => ({title:r.title,text:r.description,url:`/recognition/#${r.id}`,kind:r.category})),
    ...data.publications.map(p => ({title:p.title,text:p.summary,url:p.url,kind:'Publication'})),
    ...data.career.map(c => ({title:`${c.title} — ${c.employer}`,text:c.summary,url:'/journey/',kind:'Career'})),
    {title:'Leadership',text:'Team management governance strategy collaboration',url:'/leadership/',kind:'Page'},
    {title:'Innovation & AI',text:'FHIR provisional patent AI-enabled data modeling',url:'/innovation/',kind:'Page'},
    {title:'Experience',text:'Career history education skills capabilities credentials leadership',url:'/journey/',kind:'Page'}
  ];
  function search() {
    const term = query.value.trim().toLowerCase();
    const matches = term ? entries.filter(e => `${e.title} ${e.text}`.toLowerCase().includes(term)) : entries.slice(0,6);
    results.replaceChildren();
    for (const item of matches) { const link = document.createElement('a'); link.href = item.url; link.append(document.createTextNode(item.title)); const label = document.createElement('span'); label.textContent = item.kind; link.append(label); results.append(link); }
    document.querySelector('#search-status').textContent = term ? `${matches.length} results` : 'Explore selected projects';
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
  const projectQuery = document.querySelector('#project-query');
  if(projectQuery) {
    const employer = document.querySelector('#project-employer');
    function filter() { let count = 0; const term = projectQuery.value.toLowerCase().trim(); for(const row of document.querySelectorAll('[data-project]')) { const visible = (!term || row.dataset.search.toLowerCase().includes(term)) && (!employer.value || row.dataset.employer === employer.value); row.hidden = !visible; if(visible) count++; } document.querySelector('#project-count').textContent = `${count} project${count === 1 ? '' : 's'}`; document.querySelector('#project-empty').hidden = count > 0; }
    projectQuery.addEventListener('input', filter); employer.addEventListener('change', filter);
    projectQuery.value = new URLSearchParams(location.search).get('q') || '';
    filter();
  }
})();
