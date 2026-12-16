(() => {
  const source = document.getElementById('career-connections-data');
  if (!source) return;
  const data = JSON.parse(source.textContent);
  const chapters = [...document.querySelectorAll('[data-company]')];
  const waypoints = [...document.querySelectorAll('[data-waypoint]')];
  const buttons = [...document.querySelectorAll('[data-career-skill]')];
  const panel = document.querySelector('.career-connections');
  const status = document.getElementById('career-connection-status');
  const links = document.getElementById('career-connection-links');
  const clear = document.getElementById('clear-career-skill');
  const toggle = document.getElementById('career-skills-toggle');
  const content = document.getElementById('career-skills-content');
  const mobile = window.matchMedia('(max-width:820px)');
  function syncSkillPanel() {
    toggle.hidden = !mobile.matches;
    content.hidden = mobile.matches;
    toggle.setAttribute('aria-expanded', String(!content.hidden));
  }
  toggle.addEventListener('click', () => {
    content.hidden = !content.hidden;
    toggle.setAttribute('aria-expanded', String(!content.hidden));
  });
  mobile.addEventListener('change', syncSkillPanel);
  let selected = '', active = chapters[0].dataset.company;
  function showConnections() {
    const connection = selected ? data.skills[selected] : data.chapters[active];
    // Announce user selections only, not every chapter crossed while scrolling.
    status.setAttribute('aria-live', selected ? 'polite' : 'off');
    status.textContent = selected ? `${selected}: ${connection.companies.map(id => data.chapters[id].name).join(', ')}.` : `In this chapter: ${connection.name}`;
    links.replaceChildren(...connection.projects.map(project => {
      const a = document.createElement('a');
      a.href = project.url;
      a.textContent = project.title;
      return a;
    }));
    clear.hidden = !selected;
    panel.classList.toggle('has-selection', Boolean(selected));
    chapters.forEach(chapter => chapter.classList.toggle('skill-match', Boolean(selected) && connection.companies.includes(chapter.dataset.company)));
    buttons.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.careerSkill === selected)));
  }
  buttons.forEach(button => button.addEventListener('click', () => {
    selected = selected === button.dataset.careerSkill ? '' : button.dataset.careerSkill;
    showConnections();
  }));
  clear.addEventListener('click', () => {
    const previous = buttons.find(button => button.dataset.careerSkill === selected);
    selected = ''; showConnections(); previous?.focus();
  });
  function updateWaypoint() {
    const top = (document.querySelector('.site-header')?.getBoundingClientRect().bottom || 86) + 45;
    const current = [...chapters].reverse().find(chapter => chapter.getBoundingClientRect().top <= top) || chapters[0];
    waypoints.forEach(link => {
      if (link.dataset.waypoint === current.dataset.company) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    });
    if (active !== current.dataset.company) { active = current.dataset.company; if (!selected) showConnections(); }
  }
  let scheduled = false;
  window.addEventListener('scroll', () => {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(() => { updateWaypoint(); scheduled = false; });
  }, {passive: true});
  window.addEventListener('resize', updateWaypoint);
  panel.hidden = false;
  syncSkillPanel();
  showConnections(); updateWaypoint();
})();
