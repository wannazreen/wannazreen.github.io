(() => {
  const simulator = document.querySelector('#intruder-simulator');
  const distance = document.querySelector('#object-distance');
  const motion = document.querySelector('#pir-motion');
  const distanceValue = document.querySelector('#distance-value');
  const status = document.querySelector('#intruder-status');
  const led = document.querySelector('#intruder-led');
  const buzzer = document.querySelector('#intruder-buzzer');
  const lcd = document.querySelector('#intruder-lcd');
  const proximityLimit = 25;
  const reasons = {
    none: 'No warning · No motion and distance above 25 cm',
    near: 'Warning · Object within 25 cm',
    motion: 'Warning · PIR motion detected',
    both: 'Warning · Nearby object and PIR motion detected'
  };
  const translate = (key, english) => window.portfolioI18n?.text(`intruder-${key}`, english) ?? english;

  function update() {
    const reading = distance.valueAsNumber;
    const near = reading >= 1 && reading <= proximityLimit;
    const moving = motion.checked;
    const triggered = near || moving;
    const reason = near && moving ? 'both' : near ? 'near' : moving ? 'motion' : 'none';
    const message = translate(`cause-${reason}`, reasons[reason]);
    const value = `${reading} cm`;
    const position = (reading - Number(distance.min)) / (Number(distance.max) - Number(distance.min));

    distanceValue.textContent = value;
    distance.setAttribute('aria-valuetext', value);
    simulator.style.setProperty('--position', `${position * 100}%`);
    simulator.toggleAttribute('data-triggered', triggered);
    if (status.textContent.trim() !== message) status.textContent = message;
    led.textContent = buzzer.textContent = triggered ? translate('on', 'On') : translate('off', 'Off');
    lcd.textContent = triggered ? translate('warning', 'Warning') : translate('safe', 'Safe');
  }

  distance.addEventListener('input', update);
  motion.addEventListener('change', update);
  document.addEventListener('portfolio:languagechange', update);
  update();
  simulator.hidden = false;
})();
