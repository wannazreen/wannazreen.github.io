(() => {
  const text = window.portfolioI18n?.text ?? ((key, english) => english);
  const root = document.documentElement;
  const theme = window.matchMedia('(prefers-color-scheme: dark)');
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const themeButton = document.querySelector('.theme-toggle');
  const themeColor = document.querySelector('meta[name="theme-color"]');

  function syncTheme() {
    const dark = root.dataset.theme ? root.dataset.theme === 'dark' : theme.matches;
    themeButton?.setAttribute('aria-label', dark
      ? text('theme-light', 'Switch to light theme') : text('theme-dark', 'Switch to dark theme'));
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
  document.addEventListener('portfolio:languagechange', syncTheme);
  syncTheme();
  if (themeButton) themeButton.hidden = false;

  const nav = document.querySelector('#navigation');
  const menu = document.querySelector('.menu-toggle');
  const narrow = window.matchMedia('(max-width: 840px)');
  if (nav && menu) {
    function syncMenuLabel() {
      const open = menu.getAttribute('aria-expanded') === 'true';
      menu.setAttribute('aria-label', open ? text('menu-close', 'Close navigation') : text('menu-open', 'Open navigation'));
    }

    function setMenu(open) {
      nav.classList.toggle('is-open', open);
      nav.inert = narrow.matches && !open;
      if (open) nav.querySelector('a')?.focus({ preventScroll: true });
      menu.setAttribute('aria-expanded', String(open));
      syncMenuLabel();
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
    document.addEventListener('portfolio:languagechange', syncMenuLabel);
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

    function announceProjects() {
      const visible = projects.filter(project => !project.hidden).length;
      count.textContent = text('projects-shown', `${visible} ${visible === 1 ? 'project' : 'projects'} shown`)
        .replace('{count}', visible);
    }

    function applyFilter() {
      displayedCategory = requestedCategory;
      for (const button of choices) {
        button.setAttribute('aria-pressed', String(button.dataset.filter === displayedCategory));
      }
      for (const project of projects) {
        project.hidden = !matchesFilter(project, displayedCategory);
      }
      announceProjects();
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
    document.addEventListener('portfolio:languagechange', announceProjects);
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
    const details = preview.querySelector('.photo-details');
    const controls = preview.querySelector('.photo-controls');
    const thumbnails = preview.querySelector('.photo-thumbnails');
    const caption = preview.querySelector('.photo-caption');
    const counter = preview.querySelector('.photo-count');
    let trigger;
    let photos = [];
    let currentPhoto = 0;
    let swipeStart;

    const unavailable = () => text('preview-unavailable', 'The preview is unavailable. Use the original file link.');
    const activeLink = () => photos[currentPhoto] ?? trigger;
    const photoCaption = link => document.getElementById(link.getAttribute('aria-describedby'))?.textContent ?? link.textContent.trim();
    const imageAlt = link => link.dataset.alt ?? link.querySelector('img')?.alt ?? '';
    const photoCount = (index, total) => text('photo-count', 'Photo {current} of {total}')
      .replace('{current}', index + 1).replace('{total}', total);

    function syncPreviewLabels() {
      const link = activeLink();
      title.textContent = trigger.dataset.preview;
      const image = content.querySelector('img');
      if (image) image.alt = imageAlt(link);
      else content.firstElementChild.textContent = unavailable();
      if (!photos.length) return;
      caption.textContent = photoCaption(link);
      counter.textContent = photoCount(currentPhoto, photos.length);
      original.textContent = text('open-enlarged-photo', 'Open enlarged photo in a new tab');
      [...thumbnails.children].forEach((button, index) => {
        button.setAttribute('aria-label', `${photoCount(index, photos.length)} · ${photoCaption(photos[index])}`);
        if (index === currentPhoto) button.setAttribute('aria-current', 'true');
        else button.removeAttribute('aria-current');
      });
    }

    function showPreviewImage() {
      const link = activeLink();
      const image = new Image();
      image.decoding = 'async';
      if (photos.length) image.addEventListener('load', () => image.classList.add('is-loaded'), { once: true });
      image.addEventListener('error', () => {
        if (!content.contains(image)) return;
        const message = document.createElement('p');
        message.setAttribute('role', 'status');
        message.textContent = unavailable();
        content.replaceChildren(message);
      }, { once: true });
      image.src = link.href;
      original.href = link.href;
      original.target = '_blank';
      original.rel = 'noopener';
      content.replaceChildren(image);
      syncPreviewLabels();
    }

    function selectPhoto(index) {
      if (photos.length < 2) return;
      const next = (index + photos.length) % photos.length;
      if (next === currentPhoto) return;
      currentPhoto = next;
      showPreviewImage();
    }

    function openPhotos(link) {
      photos = link.matches('[data-photo]') ? [...link.closest('.photo-evidence').querySelectorAll('a[data-photo]')] : [];
      currentPhoto = 0;
      preview.classList.toggle('is-photo-preview', photos.length > 0);
      preview.classList.toggle('has-portrait-photo', link.hasAttribute('data-photo-portrait'));
      details.hidden = !photos.length;
      controls.hidden = photos.length < 2;
      thumbnails.replaceChildren(...(photos.length < 2 ? [] : photos.map((photo, index) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'photo-thumb';
        const thumb = new Image(52, 44);
        thumb.alt = '';
        thumb.decoding = 'async';
        thumb.src = photo.dataset.thumb ?? photo.querySelector('img').src;
        button.append(thumb);
        button.addEventListener('click', () => selectPhoto(index));
        return button;
      })));
      if (!photos.length) original.textContent = text('open-original-in-a-new-tab', 'Open original in a new tab');
    }

    if (details) {
      root.classList.add('has-photo-preview');
      for (const button of controls.querySelectorAll('[data-photo-step]')) {
        button.addEventListener('click', () => selectPhoto(currentPhoto + Number(button.dataset.photoStep)));
      }
      preview.addEventListener('keydown', event => {
        if (photos.length < 2 || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
        const direction = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
        if (!direction) return;
        event.preventDefault();
        selectPhoto(currentPhoto + direction);
      });
      content.addEventListener('touchstart', event => {
        swipeStart = photos.length > 1 && event.touches.length === 1 ? event.touches[0] : null;
      }, { passive: true });
      content.addEventListener('touchend', event => {
        if (!swipeStart) return;
        const end = event.changedTouches[0];
        const x = end.clientX - swipeStart.clientX;
        const y = end.clientY - swipeStart.clientY;
        swipeStart = null;
        if (Math.abs(x) >= 55 && Math.abs(x) > Math.abs(y) * 1.4) selectPhoto(currentPhoto + (x < 0 ? 1 : -1));
      }, { passive: true });
      content.addEventListener('touchcancel', () => { swipeStart = null; });
    }

    document.addEventListener('portfolio:languagechange', () => {
      if (preview.open && trigger) syncPreviewLabels();
    });
    document.addEventListener('click', event => {
      const link = event.target.closest('a[data-preview]');
      if (!link || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      trigger = link;
      if (details) openPhotos(link);
      showPreviewImage();
      preview.showModal();
      event.preventDefault();
    });
    preview.addEventListener('close', () => {
      swipeStart = null;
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
