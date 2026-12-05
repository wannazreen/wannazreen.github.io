(() => {
  const chart = document.querySelector('.duration-chart');
  const dataset = chart.querySelector('#duration-dataset');
  const metric = chart.querySelector('#duration-metric');
  const chartRows = [...chart.querySelectorAll('.chart-row:has(.chart-bar)')];
  const tables = new Map([...document.querySelectorAll('[data-duration-dataset]')]
    .map(table => [table.dataset.durationDataset, [...table.tBodies[0].rows]]));
  const ticks = chart.querySelector('.duration-ticks');
  const announcement = chart.querySelector('.duration-summary');
  // Shared axes keep comparisons across datasets meaningful. R² can be negative.
  const axes = [[0, 20], [0, 25], [-1.5, 0.5]];

  const formatTick = value => String(value).replace('-', '−');

  function draw() {
    const index = Number(metric.value);
    const [min, max] = axes[index];
    const fraction = value => (value - min) / (max - min);
    const zero = fraction(0);
    const rows = tables.get(dataset.value);
    const results = rows.map(row => row.cells[index + 1].textContent);
    chart.style.setProperty('--zero', `${zero * 100}%`);
    chart.classList.toggle('signed-scale', min < 0);

    for (const [i, row] of chartRows.entries()) {
      const bar = row.querySelector('.chart-bar');
      const end = fraction(Number(results[i].replace('−', '-')));
      bar.style.setProperty('--bar-start', `${Math.min(zero, end) * 100}%`);
      bar.style.setProperty('--bar-width', `${Math.abs(end - zero) * 100}%`);
      row.querySelector('.duration-value').textContent = results[i];
    }

    ticks.replaceChildren(...(min < 0 ? [min, 0, max] : [min, max]).map(value => {
      const tick = document.createElement('span');
      tick.textContent = formatTick(value);
      tick.style.setProperty('--tick', `${fraction(value) * 100}%`);
      return tick;
    }));
    announcement.textContent = `${dataset.selectedOptions[0].textContent} · ${metric.selectedOptions[0].textContent}. ` +
      rows.map((row, i) => `${row.cells[0].textContent} ${results[i]}`).join(', ');
  }

  draw();
  dataset.addEventListener('change', draw);
  metric.addEventListener('change', draw);
  document.addEventListener('portfolio:languagechange', draw);
  chart.hidden = false;
  document.querySelector('.duration-tables').open = false;
})();
