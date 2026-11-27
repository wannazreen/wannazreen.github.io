(() => {
  'use strict';
  const root = document.documentElement;
  const themeButton = document.querySelector('.theme-toggle');
  const menuButton = document.querySelector('.menu-toggle');
  const nav = document.querySelector('#navigation');
  const links = [...nav.querySelectorAll('a')];
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  let theme = 'light';
  try { theme = localStorage.getItem('portfolio-theme') || 'light'; } catch (_) {}
  function applyTheme(value) {
    root.dataset.theme = value === 'dark' ? 'dark' : 'light';
    const dark = root.dataset.theme === 'dark';
    themeButton.setAttribute('aria-label', `Switch to ${dark ? 'light' : 'dark'} theme`);
    document.querySelector('meta[name="theme-color"]').content = dark ? '#101b20' : '#f7f8f5';
    try { localStorage.setItem('portfolio-theme', root.dataset.theme); } catch (_) {}
  }
  applyTheme(theme);
  themeButton.addEventListener('click', () => applyTheme(root.dataset.theme === 'dark' ? 'light' : 'dark'));
  function setMenu(open) { nav.classList.toggle('open', open); menuButton.setAttribute('aria-expanded', String(open)); menuButton.setAttribute('aria-label', open ? 'Close navigation' : 'Open navigation'); }
  menuButton.addEventListener('click', () => setMenu(!nav.classList.contains('open')));
  links.forEach(a => a.addEventListener('click', () => setMenu(false)));
  document.addEventListener('keydown', e => { if(e.key === 'Escape' && nav.classList.contains('open')) { setMenu(false); menuButton.focus(); } });
  window.addEventListener('resize', () => { if (window.innerWidth > 740) setMenu(false); });
  if ('IntersectionObserver' in window && !reduced.matches) {
    const observer = new IntersectionObserver(entries => entries.forEach(entry => { if(entry.isIntersecting) { entry.target.classList.add('visible'); observer.unobserve(entry.target); } }), {threshold:0.06,rootMargin:'0px 0px -12px 0px'});
    root.classList.add('js');
    document.querySelectorAll('.reveal').forEach(el => observer.observe(el));
    window.addEventListener('beforeprint', () => document.querySelectorAll('.reveal').forEach(el=>el.classList.add('visible')));
  }
  const sections = links.map(a => document.querySelector(a.hash));
  const bar = document.querySelector('.progress span');
  let ticking = false;
  function update() {
    const height = document.documentElement.scrollHeight - window.innerHeight;
    bar.style.width = `${height > 0 ? Math.min(100, Math.max(0, window.scrollY / height * 100)) : 0}%`;
    let current = -1;
    sections.forEach((section,i)=>{ if(section && section.getBoundingClientRect().top <= 160) current=i; });
    if (height > 0 && window.scrollY >= height-3) current=sections.length-1;
    links.forEach((a,i)=> i===current ? a.setAttribute('aria-current','location') : a.removeAttribute('aria-current'));
    ticking=false;
  }
  function requestUpdate(){ if(!ticking){ticking=true;requestAnimationFrame(update);} }
  window.addEventListener('scroll',requestUpdate,{passive:true});window.addEventListener('resize',requestUpdate);update();
})();
