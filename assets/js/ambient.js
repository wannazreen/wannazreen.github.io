(() => {
  const root = document.documentElement;
  const ambient = document.querySelector('.ambient');
  const spotlight = ambient.querySelector('.ambient-spotlight');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const finePointer = matchMedia('(hover: hover) and (pointer: fine)');
  const surfaces = [
    '.portrait', '.hero-facts', '.flagship', '.project-card', '.education', '.coursework',
    '.skill-list > div', '.credential-list li', '.training article', '.award', '.award-lead',
    '.contact-panel', '.workflow li', '.architecture-flow li', '.evidence-card',
    '.case-stats > div', '.benchmark-chart'
  ].join(', ');
  let frame = 0;
  let card;
  let cardBounds;
  let position;
  let target;
  let lastFrame;

  function resetCard() {
    if (!card) return;
    card.classList.remove('is-lit');
    card = null;
  }

  function stopTracking() {
    cancelAnimationFrame(frame);
    frame = 0;
    target = position = null;
    ambient.classList.remove('is-tracking');
    resetCard();
  }

  function syncMotion() {
    const running = !reduced.matches && !document.hidden;
    root.dataset.ambientMotion = running ? 'running' : 'paused';
    if (!running || !finePointer.matches) stopTracking();
  }

  function updateLight(time) {
    frame = 0;
    const elapsed = Math.max(0, Math.min(time - lastFrame, 50));
    const blend = 1 - Math.exp(-elapsed / 72);
    lastFrame = time;
    position.x += (target.x - position.x) * blend;
    position.y += (target.y - position.y) * blend;
    spotlight.style.translate = `${position.x}px ${position.y}px`;

    if (card) {
      const x = Math.max(0, Math.min(1, (position.x - cardBounds.left) / cardBounds.width));
      const y = Math.max(0, Math.min(1, (position.y - cardBounds.top) / cardBounds.height));
      card.style.setProperty('--light-x', `${x * 100}%`);
      card.style.setProperty('--light-y', `${y * 100}%`);
      card.style.setProperty('--tilt-x', `${(0.5 - y) * 6}deg`);
      card.style.setProperty('--tilt-y', `${(x - 0.5) * 6}deg`);
      card.classList.add('is-lit');
    }

    if (Math.hypot(target.x - position.x, target.y - position.y) > 0.4) {
      frame = requestAnimationFrame(updateLight);
    }
  }

  document.addEventListener('pointermove', event => {
    if (event.pointerType !== 'mouse' || !finePointer.matches || root.dataset.ambientMotion !== 'running') return;
    const focusedCard = event.target.closest(surfaces);
    if (focusedCard !== card) {
      resetCard();
      card = focusedCard;
      if (card) {
        cardBounds = card.getBoundingClientRect();
        card.classList.add('surface-light');
      }
    }
    target = { x: event.clientX, y: event.clientY };
    position ??= { ...target };
    ambient.classList.add('is-tracking');
    if (!frame) {
      lastFrame = performance.now();
      frame = requestAnimationFrame(updateLight);
    }
  }, { passive: true });

  document.addEventListener('pointerout', event => {
    if (!event.relatedTarget) stopTracking();
  });
  document.addEventListener('visibilitychange', syncMotion);
  window.addEventListener('scroll', resetCard, { passive: true });
  window.addEventListener('resize', stopTracking);
  window.addEventListener('blur', stopTracking);
  reduced.addEventListener('change', syncMotion);
  finePointer.addEventListener('change', syncMotion);
  syncMotion();
  window.addEventListener('load', () => {
    // Give the hero's first paint precedence over the looping layers.
    window.setTimeout(() => { root.dataset.ambientReady = ''; }, 250);
  }, { once: true });
})();
