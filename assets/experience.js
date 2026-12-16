(() => {
  'use strict';
  const root = document.querySelector('.experience-canvas');
  if (!root || typeof HTMLDialogElement === 'undefined') return;
  const holder = root.querySelector('.exp-detail-sources');
  const sources = [...holder.querySelectorAll('.exp-detail-source')];
  const byId = new Map(sources.map(source => [source.id, source]));
  const dialog = document.createElement('dialog');
  dialog.className = 'experience-overlay';
  dialog.setAttribute('aria-labelledby','exp-dialog-title');
  dialog.innerHTML = '<header class="exp-dialog-header"><h2 id="exp-dialog-title"></h2><button type="button" aria-label="Close experience details">Close ×</button></header><div class="exp-dialog-body"></div>';
  document.body.append(dialog);
  const body = dialog.querySelector('.exp-dialog-body');
  const title = dialog.querySelector('h2');
  const close = dialog.querySelector('button');
  let active = null, session = null;
  sources.forEach(source => source.hidden = true);
  function openDetail(id, opener = null, previousUrl = location.href) {
    const source = byId.get(id);
    if (!source) return;
    if (!session) {
      session = {x:scrollX,y:scrollY,opener,url:previousUrl,styles:['position','top','left','width','overflow'].map(name=>[name,document.body.style.getPropertyValue(name),document.body.style.getPropertyPriority(name)])};
      document.body.style.position='fixed'; document.body.style.top=`-${session.y}px`;document.body.style.left=`-${session.x}px`;document.body.style.width='100%';document.body.style.overflow='hidden';
    }
    if (active) {active.hidden=true;holder.append(active);}
    active=source;source.hidden=false;body.append(source);title.textContent=source.dataset.experienceTitle;
    if (!dialog.open) dialog.showModal();
    body.scrollTop=0;
    const heading=source.querySelector('h2');heading.tabIndex=-1;heading.focus({preventScroll:true});
    history.replaceState(history.state,'','#'+id);
  }
  function closeDetail({restoreUrl=true,restorePosition=true}={}) {
    if (!session) return;
    const previous=session;session=null;
    if (active) {active.hidden=true;holder.append(active);active=null;}
    if (dialog.open) dialog.close();
    previous.styles.forEach(([name,value,priority])=>{if(value)document.body.style.setProperty(name,value,priority);else document.body.style.removeProperty(name);});
    if(restoreUrl)history.replaceState(history.state,'',previous.url);
    if(restorePosition){(previous.opener?.isConnected?previous.opener:root.querySelector('.exp-career-path a')).focus({preventScroll:true});window.scrollTo({left:previous.x,top:previous.y,behavior:'instant'});}
  }
  function reveal(hash) {
    const id=hash.slice(1);
    if(byId.has(id)) {const prior=new URL(location.href);prior.hash='';openDetail(id,null,prior.href);return;}
    if(dialog.open)closeDetail({restoreUrl:false,restorePosition:false});
    const target=document.getElementById(id);
    if(!target)return;
    if(id==='credentials')root.querySelector('.exp-more-credentials').open=true;
    for(let parent=target;parent;parent=parent.parentElement)if(parent.tagName==='DETAILS')parent.open=true;
    target.scrollIntoView({block:'start',behavior:'instant'});
  }
  document.addEventListener('click',event=>{
    if(event.defaultPrevented||event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
    const link=event.target.closest('a[href]');if(!link)return;
    const url=new URL(link.href,location.href);
    const same=url.origin===location.origin&&url.pathname===location.pathname&&url.search===location.search;
    if(same&&byId.has(url.hash.slice(1))){event.preventDefault();openDetail(url.hash.slice(1),link);}
    else if(dialog.contains(link)){closeDetail({restorePosition:false});}
  });
  close.addEventListener('click',()=>closeDetail());
  dialog.addEventListener('cancel',event=>{event.preventDefault();closeDetail();});
  dialog.addEventListener('close',()=>{if(session)closeDetail();});
  window.addEventListener('hashchange',()=>reveal(location.hash));
  window.addEventListener('popstate',()=>reveal(location.hash));
  const header=document.querySelector('.site-header');
  const path=root.querySelector('.exp-career-path');
  const measure=()=>{
    const headerHeight=header.getBoundingClientRect().height;
    const scrollPadding=parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop)||0;
    root.style.setProperty('--exp-header',`${headerHeight}px`);
    root.style.setProperty('--exp-anchor-offset',`${Math.max(0,headerHeight+path.getBoundingClientRect().height+20-scrollPadding)}px`);
  };
  const resize=new ResizeObserver(measure);resize.observe(header);resize.observe(path);measure();
  if(location.hash)requestAnimationFrame(()=>reveal(location.hash));
})();
