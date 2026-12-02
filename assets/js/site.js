(() => {
  const root = document.documentElement;
  const theme = window.matchMedia('(prefers-color-scheme: dark)');
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const themeButton = document.querySelector('.theme-toggle');
  const themeColor = document.querySelector('meta[name="theme-color"]');

  function syncTheme() {
    const dark = root.dataset.theme ? root.dataset.theme === 'dark' : theme.matches;
    themeButton?.setAttribute('aria-label', `Switch to ${dark ? 'light' : 'dark'} theme`);
    if (themeColor) themeColor.content = dark ? '#0e201f' : '#f7f9f6';
    root.classList.toggle('system-dark', dark && !root.dataset.theme);
  }

  themeButton?.addEventListener('click', () => {
    const dark = root.dataset.theme ? root.dataset.theme === 'dark' : theme.matches;
    root.dataset.theme = dark ? 'light' : 'dark';
    try {
      localStorage.setItem('portfolio-theme', root.dataset.theme);
    } catch {
      // Keep the current page usable when storage is unavailable.
    }
    syncTheme();
  });
  theme.addEventListener('change', syncTheme);
  syncTheme();
  if (themeButton) themeButton.hidden = false;

  const nav = document.querySelector('#navigation');
  const menu = document.querySelector('.menu-toggle');
  const narrow = window.matchMedia('(max-width: 760px)');
  if (nav && menu) {
    function setMenu(open) {
      nav.classList.toggle('is-open', open);
      nav.inert = narrow.matches && !open;
      if (open) nav.querySelector('a')?.focus({ preventScroll: true });
      menu.setAttribute('aria-expanded', String(open));
      menu.setAttribute('aria-label', open ? 'Close navigation' : 'Open navigation');
    }

    menu.addEventListener('click', () => {
      nav.classList.add('can-transition');
      setMenu(menu.getAttribute('aria-expanded') !== 'true');
    });
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape' && nav.classList.contains('is-open') && !event.defaultPrevented) {
        setMenu(false);
        menu.focus();
      }
    });
    nav.addEventListener('click', event => {
      const link = event.target.closest('a');
      if (!link || !narrow.matches || !nav.classList.contains('is-open')) return;
      setMenu(false);
      if (link.getAttribute('href').startsWith('#')) {
        const target = document.getElementById(link.hash.slice(1));
        if (target) {
          target.tabIndex = -1;
          target.focus({ preventScroll: true });
        }
      }
    });
    narrow.addEventListener('change', () => {
      nav.classList.remove('can-transition');
      setMenu(false);
    });
    setMenu(false);
    menu.hidden = false;
  }
  root.classList.add('js-ready');

  const filters = document.querySelector('.filters');
  if (filters) {
    const projects = [...document.querySelectorAll('[data-category]')];
    const choices = [...filters.querySelectorAll('[data-filter]')];
    const count = document.querySelector('#project-count');
    let requestedCategory = 'all';
    let displayedCategory = 'all';
    let transitionInProgress = false;

    function matchesFilter(project, category) {
      return category === 'all' || project.dataset.category.split(' ').includes(category);
    }

    function applyFilter() {
      displayedCategory = requestedCategory;
      for (const button of choices) {
        button.setAttribute('aria-pressed', String(button.dataset.filter === displayedCategory));
      }
      for (const project of projects) {
        project.hidden = !matchesFilter(project, displayedCategory);
      }
      const visible = projects.filter(project => !project.hidden).length;
      count.textContent = `${visible} ${visible === 1 ? 'project' : 'projects'} shown`;
    }

    function setFilter(category, animate = false) {
      requestedCategory = category;
      if (requestedCategory === displayedCategory) return;
      if (!animate || !document.startViewTransition || reduceMotion.matches) {
        applyFilter();
        return;
      }
      if (transitionInProgress) return;

      // Coalesce clicks during a transition and apply the latest requested filter.
      transitionInProgress = true;
      root.dataset.filterTransition = '';
      const transition = document.startViewTransition(applyFilter);
      const finish = () => {
        delete root.dataset.filterTransition;
        transitionInProgress = false;
        setFilter(requestedCategory, true);
      };
      transition.finished.then(finish, finish);
    }

    filters.addEventListener('click', event => {
      const button = event.target.closest('[data-filter]');
      if (button) setFilter(button.dataset.filter, true);
    });
    function showLinkedProject(hash) {
      const project = document.getElementById(hash.slice(1));
      if (project?.matches('[data-category]') && (project.hidden || !matchesFilter(project, requestedCategory))) {
        setFilter('all');
      }
    }
    document.querySelector('.skill-list')?.addEventListener('click', event => {
      const link = event.target.closest('a');
      if (link) showLinkedProject(link.hash);
    });
    window.addEventListener('hashchange', () => {
      const hash = location.hash;
      const wasHidden = document.getElementById(hash.slice(1))?.hidden;
      showLinkedProject(hash);
      if (wasHidden) document.getElementById(hash.slice(1))?.scrollIntoView();
    });
    filters.hidden = false;
  }

  if ('IntersectionObserver' in window && !reduceMotion.matches) {
    const observer = new IntersectionObserver(entries => {
      const orders = new Map();
      for (const entry of entries) {
        if (entry.isIntersecting) {
          const parent = entry.target.parentElement;
          const order = orders.get(parent) ?? 0;
          entry.target.style.setProperty('--order', Math.min(order, 3));
          orders.set(parent, order + 1);
          entry.target.classList.add('is-visible');
          observer.unobserve(entry.target);
        }
      }
    }, { threshold: .04 });
    const groups = [
      '.portrait', '.section-heading', '.projects > article', '.flagship-visual',
      '.education > :is(h3, p)', '.coursework li', '.skills > h3', '.skill-list > div',
      '.credential-list li', '.training article', '.award-lead', '.award', '.simple-details',
      '.contact-panel', '.site-footer', '.workflow li', '.architecture-flow li', '.evidence-card',
      '.case-stats > div', '.flow-title', '.line-length', '.table-scroll:has(.demo-results)',
      '.note', '.interpretation-grid > div', '.benchmark-chart'
    ];
    document.querySelectorAll(groups.join(',')).forEach(element => observer.observe(element));
  }

  if ('IntersectionObserver' in window) {
    const header = document.querySelector('.site-header');
    const hero = document.querySelector('.hero');
    if (header && hero) new IntersectionObserver(([entry]) => {
      header.classList.toggle('is-scrolled', !entry.isIntersecting);
    }).observe(hero);
  }

  const rail = document.querySelector('.section-rail');
  if (rail) {
    const dots = [...rail.querySelectorAll('a')];
    const sections = dots.map(link => document.getElementById(link.hash.slice(1)));
    const navLinks = [...nav.querySelectorAll('a')];
    const header = document.querySelector('.site-header');
    let active = -1;
    let stops = [];
    let max = 0;
    let frame = 0;

    function updateProgress() {
      frame = 0;
      const position = Math.max(0, window.scrollY);
      const lastIndex = stops.length - 1;
      const current = max > 0 && position >= max - 1
        ? lastIndex
        : stops.findLastIndex(stop => position >= stop);
      if (current !== active) {
        for (const link of [...dots, ...navLinks]) {
          if (link.hash === dots[current].hash) link.setAttribute('aria-current', 'location');
          else link.removeAttribute('aria-current');
        }
        active = current;
      }
      const nextStop = stops[current + 1] ?? max;
      const span = nextStop - stops[current];
      const fraction = span > 0 && current < lastIndex ? (position - stops[current]) / span : 0;
      rail.style.setProperty('--rail-progress', String((current + fraction) / lastIndex));
    }

    function measureSections() {
      const position = window.scrollY;
      const offset = header.offsetHeight + 24;
      max = Math.max(0, root.scrollHeight - window.innerHeight);
      stops = sections.map((section, index) => {
        if (index === 0) return 0;
        return Math.min(max, Math.max(0, section.getBoundingClientRect().top + position - offset));
      });
      if (!frame) frame = requestAnimationFrame(updateProgress);
    }

    window.addEventListener('scroll', () => {
      if (!frame) frame = requestAnimationFrame(updateProgress);
    }, { passive: true });
    window.addEventListener('resize', measureSections);
    const layout = new ResizeObserver(measureSections);
    layout.observe(header);
    for (const section of sections) layout.observe(section);
    rail.hidden = false;
    measureSections();
  }

  const preview = document.querySelector('#preview');
  if (preview?.showModal) {
    const title = preview.querySelector('#preview-title');
    const content = preview.querySelector('.preview-content');
    const original = preview.querySelector('.preview-original');
    let trigger;

    document.addEventListener('click', event => {
      const link = event.target.closest('a[data-preview]');
      if (!link || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const image = new Image();
      image.alt = link.dataset.alt;
      image.addEventListener('error', () => {
        if (content.contains(image)) content.textContent = 'The preview is unavailable. Use the original file link.';
      });
      image.src = link.href;
      trigger = link;
      title.textContent = link.dataset.preview;
      original.href = link.href;
      original.target = '_blank';
      original.rel = 'noopener';
      content.replaceChildren(image);
      preview.showModal();
      event.preventDefault();
    });
    preview.addEventListener('close', () => {
      trigger?.focus({ preventScroll: true });
    });
  }

  // V7 and V8 linked to the case study sections from the homepage.
  if (document.getElementById('dbfm')) {
    const oldAnchors = {
      '#dbfm-demo': '#scheduling',
      '#demo-title': '#scheduling',
      '#showcase-title': '#showcase-title',
      '#verification-title': '#testing',
      '#dbfm-showcase': '#showcase-title',
      '#dbfm-verification': '#testing',
      '#dbfm-benchmarks': '#benchmarks'
    };
    const destination = oldAnchors[location.hash];
    if (destination) location.replace(`projects/dbfm/${destination}`);
  }
})();
