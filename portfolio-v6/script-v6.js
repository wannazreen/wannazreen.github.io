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
  const rail = document.querySelector('.section-rail');
  const railLinks = [...rail.querySelectorAll('a')];
  const sections = railLinks.map(a => document.querySelector(a.hash));
  let ticking = false;
  function update() {
    const y = Math.max(0, window.scrollY);
    const max = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
    const header = document.querySelector('.header').getBoundingClientRect().height;
    const offset = header + 24;
    // The circles are equally spaced visually, but each represents a real section.
    const stops = sections.map((section,i) => i === 0 ? 0 : Math.max(0, Math.min(max, section.getBoundingClientRect().top + y - offset)));
    let current = 0;
    stops.forEach((stop,i) => { if (y >= stop - 1) current = i; });
    if (max > 0 && y >= max - 2) current = sections.length - 1;
    let progress = current;
    if (current < stops.length - 1) {
      const span = stops[current+1] - stops[current];
      if (span > 0) progress += Math.max(0, Math.min(1, (y-stops[current])/span));
    }
    rail.style.setProperty('--rail-progress', `${100 * progress/(sections.length-1)}%`);
    railLinks.forEach((a,i) => {
      a.classList.toggle('is-passed', i < current);
      if (i === current) a.setAttribute('aria-current','location'); else a.removeAttribute('aria-current');
    });
    links.forEach(a => a.hash === railLinks[current].hash ? a.setAttribute('aria-current','location') : a.removeAttribute('aria-current'));
    ticking = false;
  }
  function requestUpdate(){ if(!ticking){ticking=true;requestAnimationFrame(update);} }
  window.addEventListener('scroll',requestUpdate,{passive:true});
  window.addEventListener('resize',requestUpdate);
  window.addEventListener('load',requestUpdate);
  if ('ResizeObserver' in window) new ResizeObserver(requestUpdate).observe(document.body);
  root.classList.add('js-ready'); update();
})();

// V6: accessible image viewer; normal links remain usable without JavaScript.
(() => {
  const dialog = document.querySelector('#evidence-dialog');
  if (!dialog || typeof dialog.showModal !== 'function') return;
  const image = dialog.querySelector('#evidence-full');
  const title = dialog.querySelector('#evidence-title');
  const original = dialog.querySelector('#evidence-original');
  let trigger;
  document.querySelectorAll('.evidence-link').forEach(link => link.addEventListener('click', event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button !== 0) return;
    event.preventDefault();
    trigger = link;
    title.textContent = link.dataset.title;
    image.alt = link.dataset.title;
    image.src = link.href;
    original.href = link.href;
    dialog.showModal();
    dialog.querySelector('.evidence-close').focus();
  }));
  dialog.querySelector('.evidence-close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => { if (event.target === dialog) {const r=dialog.getBoundingClientRect();if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom) dialog.close();} });
  dialog.addEventListener('close', () => {image.removeAttribute('src');trigger?.focus({preventScroll:true});});
})();
