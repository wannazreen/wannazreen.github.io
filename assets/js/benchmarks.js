(() => {
  const text = window.portfolioI18n?.text ?? ((key, english) => english);
  const chart = document.querySelector('.benchmark-chart');
  const scenario = document.querySelector('#chart-scenario');
  const metric = document.querySelector('#chart-metric');
  const rows = [...chart.querySelectorAll('.chart-row')];
  const tables = new Map([...document.querySelectorAll('table[data-scenario]')].map(table => {
    return [table.dataset.scenario, [...table.tBodies[0].rows]];
  }));
  const ceilings = [0, 0, 0];
  for (const entries of tables.values()) {
    for (const entry of entries) {
      for (const index of ceilings.keys()) {
        ceilings[index] = Math.max(ceilings[index], Number(entry.cells[index + 1].textContent));
      }
    }
  }
  const summary = chart.querySelector('.chart-summary');
  const scale = chart.querySelector('.chart-scale');

  function draw() {
    const metricIndex = Number(metric.value);
    const entries = tables.get(scenario.value);
    const limit = ceilings[metricIndex];
    const values = entries.map(row => Number(row.cells[metricIndex + 1].textContent));
    for (const [index, row] of rows.entries()) {
      row.querySelector('.chart-bar').style.setProperty('--fraction', String(values[index] / limit));
      row.querySelector('strong').textContent = values[index];
    }
    scale.textContent = text('chart-scale', `Scale: 0–${limit} across all scenarios`).replace('{limit}', limit);
    summary.textContent = `${scenario.selectedOptions[0].text}, ${metric.selectedOptions[0].text}. ` +
      entries.map((entry, index) => `${entry.cells[0].textContent}: ${values[index]}`).join(', ');
  }

  draw();
  scenario.addEventListener('change', draw);
  metric.addEventListener('change', draw);
  document.addEventListener('portfolio:languagechange', draw);
  chart.hidden = false;
  document.querySelector('.benchmark-tables').open = false;
})();
