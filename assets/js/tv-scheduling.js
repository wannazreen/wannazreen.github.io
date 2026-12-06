(() => {
  const scriptUrl = document.currentScript.src;
  const trial = document.querySelector('#tv-trial');
  const dataset = document.querySelector('#tv-dataset');
  const generation = document.querySelector('#tv-generation');
  const chart = document.querySelector('#tv-chart-svg');
  const selection = document.querySelector('#tv-selection');
  const scheduleRows = document.querySelector('#tv-schedule-rows');
  const coverageRows = document.querySelector('#tv-coverage-rows');
  const traceRows = document.querySelector('#tv-trace-rows');
  const ratingRows = document.querySelectorAll('#tv-ratings-rows tr');
  const format = score => score.toFixed(2);
  const translate = (key, english) => window.portfolioI18n?.text(`tv-${key}`, english) ?? english;
  let data;
  let marker;

  function message(key, english, replacements) {
    return translate(key, english).replace(/\{(\w+)\}/g, (match, name) => replacements[name] ?? match);
  }

  function programmeName(programme) {
    return translate(`programme-${programme}`, data.dataset.programmeLabels[programme]);
  }

  function row(label, ...values) {
    const element = document.createElement('tr');
    const heading = document.createElement('th');
    heading.scope = 'row';
    heading.textContent = label;
    element.append(heading);
    for (const value of values) element.insertCell().textContent = value;
    return element;
  }

  function renderRatings() {
    const { original, modified } = data.dataset;
    ratingRows.forEach((tableRow, slot) => {
      [...tableRow.cells].slice(1).forEach((cell, programme) => {
        const score = data.dataset[dataset.value][programme][slot];
        cell.textContent = format(score);
        cell.className = `tv-heat-${Math.round(score * 10)}`;
        cell.classList.toggle('tv-heat-changed', original[programme][slot] !== modified[programme][slot]);
      });
    });
  }

  function svg(tag, attributes, content) {
    const element = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, value);
    if (content !== undefined) element.textContent = content;
    return element;
  }

  const x = index => 46 + index * 4.56;
  const y = score => 183 - (score - 6) * 54;
  const currentRun = () => data.runs.find(run => run.trial === Number(trial.value));

  function moveMarker() {
    const index = Number(generation.value);
    const score = currentRun().history[index];
    marker.setAttribute('cx', x(index));
    marker.setAttribute('cy', y(score));
    document.querySelector('#tv-generation-score').value = `${index} · ${format(score)}`;
    generation.setAttribute('aria-valuetext',
      `${translate('generation', 'Generation')} ${index}, ${translate('fitness', 'Best fitness')} ${format(score)}`);
  }

  function renderChart(run) {
    const elements = [];
    for (const score of [6, 7, 8, 9]) {
      elements.push(svg('line', { class: 'tv-gridline', x1: x(0), x2: x(100), y1: y(score), y2: y(score) }));
      elements.push(svg('text', { x: 36, y: y(score) + 4, 'text-anchor': 'end' }, format(score)));
    }
    for (const index of [0, 25, 50, 75, 100]) {
      elements.push(svg('text', { x: x(index), y: 202, 'text-anchor': 'middle' }, index));
    }
    const path = run.history.slice(1).map((score, index) => `H ${x(index + 1)} V ${y(score)}`).join(' ');
    elements.push(svg('path', { class: 'tv-chart-line', d: `M ${x(0)} ${y(run.history[0])} ${path}` }));
    marker = svg('circle', { class: 'tv-chart-dot', r: 4 });
    chart.replaceChildren(...elements, marker);
    chart.setAttribute('aria-label', message('graph-alt', 'Recorded fitness trace for Trial {trial}', run));
    moveMarker();
  }

  function renderTrial() {
    const run = currentRun();
    selection.textContent = message('selected', 'Trial {trial} · {final} final fitness',
      { trial: run.trial, final: format(run.final) });
    scheduleRows.replaceChildren(...run.schedule.map(slot => row(slot.time, programmeName(slot.programme), format(slot.rating))));
    coverageRows.replaceChildren(...data.dataset.programmes.map(name => row(programmeName(name), run.coverage[name])));
    traceRows.replaceChildren(...run.history.map((score, index) => row(index, format(score))));
    document.querySelector('#tv-coverage-count').textContent =
      message('coverage-value', '{covered}/10 programmes · {slots}/18 slots filled',
        { covered: Object.keys(run.coverage).length, slots: run.slots });
    for (const item of document.querySelectorAll('.tv-bar-row')) {
      item.toggleAttribute('data-active', Number(item.dataset.trial) === run.trial);
    }
    renderChart(run);
  }

  fetch(new URL('../data/tv-scheduling.json', scriptUrl))
    .then(response => {
      if (!response.ok) throw new Error('TV scheduling data unavailable');
      return response.json();
    })
    .then(results => {
      data = results;
      renderTrial();
      document.querySelector('#tv-trial-control').hidden = false;
      document.querySelector('#tv-dataset-control').hidden = false;
      document.querySelector('#tv-chart').hidden = false;
      trial.addEventListener('change', renderTrial);
      dataset.addEventListener('change', renderRatings);
      generation.addEventListener('input', moveMarker);
      document.addEventListener('portfolio:languagechange', renderTrial);
    })
    .catch(() => {
      const showError = () => {
        selection.textContent = translate('load-error',
          'The interactive controls could not load. Trial 3 and the comparison tables are available below.');
      };
      showError();
      document.addEventListener('portfolio:languagechange', showError);
    });
})();
