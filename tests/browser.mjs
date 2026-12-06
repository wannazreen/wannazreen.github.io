import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdir, readFile, readdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';

const require = createRequire(import.meta.url);
const { chromium, firefox, webkit } = require('playwright');
const axe = require.resolve('axe-core/axe.min.js');
const root = fileURLToPath(new URL('../', import.meta.url));
const options = { chrome: chromium, msedge: chromium, firefox, webkit };
const channel = process.env.PORTFOLIO_BROWSER ?? 'chrome';
const baselineCommit = '3aaf616c0aec10bf23d5819942c44733508e11c1';
const baseline = execFileSync('git', ['show', `${baselineCommit}:index.html`], { maxBuffer: 8 * 1024 * 1024 });
const server = await serve(0, baseline);
const base = `http://127.0.0.1:${server.address().port}`;
const results = new URL('../test-results/', import.meta.url);
const casePath = '/projects/dbfm/';
const widths = [320, 375, 390, 430, 768, 1024, 1440, 1621, 1820, 1920];
const themes = ['light', 'dark'];
const errors = new Set();
let browser;

async function monitor(page) {
  page.on('pageerror', error => errors.add(error.message));
  page.on('console', message => {
    if (message.type() === 'error' && !message.text().includes('404 (Not Found)')) errors.add(message.text());
  });
  page.on('requestfailed', request => {
    if (request.failure()?.errorText !== 'net::ERR_ABORTED') errors.add(request.url() + ' ' + request.failure()?.errorText);
  });
  page.on('response', response => {
    if (response.status() >= 400 && !response.url().endsWith('/missing-page')) {
      errors.add(response.status() + ' ' + response.url());
    }
  });
}

async function visibleImages(page) {
  for (const image of await page.locator('img:visible').all()) {
    await image.scrollIntoViewIfNeeded();
    await image.evaluate(element => element.decode());
    assert.ok(await image.evaluate(element => element.naturalWidth > 0), 'Image should load');
  }
}

async function exactCase(pathname) {
  const segments = pathname.split('/').filter(Boolean);
  let parent = root;
  for (const segment of segments) {
    assert.ok((await readdir(parent)).includes(segment), `Case mismatch or missing file: ${pathname}`);
    parent = join(parent, segment);
  }
}

async function links(page) {
  const entries = new Map();
  for (const path of ['/', casePath, '/404.html']) {
    await page.goto(base + path);
    const references = await page.locator('[href], [src], use').evaluateAll(elements => {
      return elements.flatMap(element => [element.getAttribute('href'), element.getAttribute('src')])
        .filter(Boolean)
        .map(value => new URL(value, document.baseURI).href);
    });
    for (const value of references) {
      const target = new URL(value);
      if (target.origin === base) entries.set(value, target);
    }
  }
  for (const target of entries.values()) {
    const response = await page.request.get(target.href);
    assert.equal(response.status(), 200, target.href);
    const path = target.pathname.endsWith('/') ? target.pathname + 'index.html' : target.pathname;
    await exactCase(path);
    if (target.hash && path.endsWith('.html')) {
      const html = await response.text();
      assert.ok(html.includes(`id="${target.hash.slice(1)}"`), `Missing anchor ${target.href}`);
    }
  }
  console.log(`Local links: ${entries.size} resources and anchors, including exact filename case`);
}

async function accessibility(page, name) {
  await page.addScriptTag({ path: axe });
  const audit = await page.evaluate(() => globalThis.axe.run({
    runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] }
  }));
  const details = audit.violations.map(violation => ({
    id: violation.id,
    nodes: violation.nodes.map(node => ({ target: node.target, note: node.failureSummary }))
  }));
  assert.deepEqual(details, [], `Axe violations: ${name}\n${JSON.stringify(details, null, 2)}`);
  console.log(`axe: ${name}, ${audit.passes.length} passed rules, ${audit.incomplete.map(rule => rule.id).join(', ') || 'none'} flagged for manual review`);
}

async function bilingualLayout(page, home) {
  const checks = await page.evaluate(isHome => {
    const language = document.querySelector('.language-toggle');
    const theme = document.querySelector('.theme-toggle');
    const style = getComputedStyle(language);
    const themeStyle = getComputedStyle(theme);
    const controlsMatch = ['blockSize', 'backgroundColor', 'borderStyle', 'borderRadius', 'borderWidth']
      .every(property => style[property] === themeStyle[property]);
    const count = document.querySelectorAll('.language-toggle').length;
    const footerButtons = document.querySelectorAll('.site-footer button').length;
    if (!isHome) return { controlsMatch, count, footerButtons, availabilityFits: true };

    const label = document.querySelector('.availability');
    const heading = document.querySelector('.hero h1');
    const dot = getComputedStyle(label, '::before');
    const range = document.createRange();
    range.selectNodeContents(label);
    const text = range.getBoundingClientRect();
    const box = label.getBoundingClientRect();
    const availabilityFits = dot.content === '""' && getComputedStyle(label, '::after').content === 'none'
      && label.children.length === 0 && text.left > box.left + parseFloat(dot.width)
      && text.right <= box.right + 1 && heading.getBoundingClientRect().top - text.bottom >= 10;
    return { controlsMatch, count, footerButtons, availabilityFits };
  }, home);
  assert.deepEqual(checks, { controlsMatch: true, count: 1, footerButtons: 0, availabilityFits: true });
}

async function layouts() {
  for (const colorScheme of themes) {
    const context = await browser.newContext({ colorScheme, reducedMotion: 'reduce' });
    const page = await context.newPage();
    await monitor(page);
    for (const width of widths) {
      await page.setViewportSize({ width, height: width === 1820 ? 901 : 850 });
      for (const [name, path] of [['home', '/'], ['dbfm', casePath]]) {
        await page.goto(base + path);
        const layout = await page.evaluate(() => {
          return { width: innerWidth, document: document.documentElement.scrollWidth, scheme: getComputedStyle(document.documentElement).colorScheme };
        });
        assert.equal(layout.document, layout.width, `Horizontal overflow: ${name} ${width}px ${colorScheme}`);
        if (name === 'home') {
          const bounds = await page.locator('.hero-facts').evaluate(panel => {
            const style = getComputedStyle(panel);
            const box = panel.getBoundingClientRect();
            const hero = panel.closest('.hero').getBoundingClientRect();
            const rail = document.querySelector('.section-rail').getBoundingClientRect();
            return {
              outlined: parseFloat(style.borderBottomWidth) > 0 && parseFloat(style.borderBottomLeftRadius) > 0 && parseFloat(style.borderBottomRightRadius) > 0,
              gap: hero.bottom - box.bottom,
              railFits: !rail.width || (rail.left > box.right && rail.right < innerWidth)
            };
          });
          assert.ok(bounds.outlined && bounds.gap >= 16 && bounds.railFits, JSON.stringify({ width, bounds }));
        }
        assert.ok(layout.scheme.includes(colorScheme));
        assert.equal(await page.locator('h1').count(), 1);
        await bilingualLayout(page, name === 'home');
        if ([390, 1440].includes(width)) {
          await visibleImages(page);
          await page.evaluate(() => scrollTo(0, 0));
          const nameWithTheme = `${name}-${colorScheme}-${width}`;
          if (process.env.PORTFOLIO_SCREENSHOTS !== '0') {
            await page.screenshot({ path: fileURLToPath(new URL(`${channel}-${nameWithTheme}.png`, results)), fullPage: true });
          }
          if (process.env.PORTFOLIO_SCREENSHOTS !== '0') {
            for (const section of await page.locator('main > section').all()) {
              const id = await section.getAttribute('id');
              const file = [channel, nameWithTheme, id].join('-') + '.png';
              await section.screenshot({ path: fileURLToPath(new URL(file, results)) });
            }
          }
          await accessibility(page, nameWithTheme);
        }
      }
    }
    await context.close();
  }
  console.log('Responsive layout: both pages at 10 widths in both themes');
}

async function interactions() {
  const context = await browser.newContext({ acceptDownloads: true, colorScheme: 'light', reducedMotion: 'reduce' });
  const page = await context.newPage();
  await monitor(page);
  await links(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(base);
  await page.keyboard.press('Tab');
  assert.equal(await page.locator(':focus').innerText(), 'Skip to content');
  await page.keyboard.press('Enter');
  assert.equal(await page.locator(':focus').getAttribute('id'), 'main');

  const filterGroup = page.getByRole('group', { name: 'Filter projects' });
  for (const [category, expected] of [['Web', 2], ['AI', 3], ['AI Automation', 1], ['IoT', 1], ['All', 5]]) {
    await filterGroup.getByRole('button', { name: category, exact: true }).press('Enter');
    assert.equal(await page.locator('[data-category]:visible').count(), expected);
    assert.equal(await filterGroup.getByRole('button', { name: category, exact: true }).getAttribute('aria-pressed'), 'true');
  }
  await filterGroup.getByRole('button', { name: 'IoT' }).click();
  await page.locator('.training a[href="#lipintar-project"]').click();
  assert.equal(await page.locator('#lipintar-project').isVisible(), true);
  await filterGroup.getByRole('button', { name: 'IoT' }).click();
  await page.locator('.skill-list a[href="#dbfm"]').click();
  assert.equal(await page.locator('#dbfm').isVisible(), true);
  await page.locator('.section-rail a[href="#contact"]').click();
  await page.waitForFunction(() => document.querySelector('.section-rail a[href="#contact"]').hasAttribute('aria-current'));
  const bottom = Number(await page.locator('.section-rail').evaluate(element => element.style.getPropertyValue('--rail-progress')));
  await page.evaluate(() => scrollTo(0, 0));
  await page.waitForFunction(() => document.querySelector('.section-rail a[href="#home"]').hasAttribute('aria-current'));
  assert.ok(bottom > Number(await page.locator('.section-rail').evaluate(element => element.style.getPropertyValue('--rail-progress'))));

  const certificate = page.getByRole('link', { name: 'View Unit 1 certificate' });
  await certificate.press('Enter');
  await page.waitForFunction(() => document.querySelector('dialog').open);
  assert.equal(await page.locator(':focus').getAttribute('aria-label'), 'Close preview');
  await page.locator('dialog img').evaluate(image => image.decode());
  await page.keyboard.press('Tab');
  assert.equal(await page.locator('dialog :focus').innerText(), 'Open original in a new tab');
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => document.activeElement.matches('[data-preview]'));
  assert.equal(await certificate.evaluate(link => document.activeElement === link), true);

  const pdfLinks = await page.locator('.credential-links a[href$=".pdf"], a[href="resume.pdf"]').evaluateAll(elements => elements.map(element => element.href));
  for (const url of new Set(pdfLinks)) {
    const pdf = await page.request.get(url);
    assert.equal(pdf.headers()['content-type'], 'application/pdf');
    assert.equal((await pdf.body()).subarray(0, 5).toString(), '%PDF-');
  }
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('link', { name: 'Download resume (PDF)' }).click()
  ]);
  assert.equal(download.suggestedFilename(), 'Wan_Muhammad_Nazreen_Resume.pdf');

  await page.getByRole('button', { name: 'Switch to dark theme' }).press('Enter');
  assert.equal(await page.locator('html').getAttribute('data-theme'), 'dark');
  await page.getByRole('link', { name: 'Read the DBFM case study' }).click();
  await page.waitForURL(base + casePath);
  await page.reload();
  assert.equal(await page.locator('html').getAttribute('data-theme'), 'dark');
  await page.goBack();
  assert.equal(new URL(page.url()).pathname, '/');
  await page.goForward();
  assert.equal(new URL(page.url()).pathname, casePath);

  const scenario = page.locator('#chart-scenario');
  const metric = page.locator('#chart-metric');
  const expected = {
    A: [[0, 0, 0, 0], [0, 0, 0, 0], [14, 14, 10, 10]],
    B: [[24, 24, 17, 14], [4, 4, 4, 3], [34, 34, 27, 24]],
    C: [[7, 7, 6, 5], [3, 3, 2, 2], [26, 26, 25, 24]],
    D: [[7, 7, 6, 6], [4, 4, 3, 2], [22, 22, 21, 21]],
  };
  for (const [testCase, metrics] of Object.entries(expected)) {
    await scenario.selectOption(testCase);
    for (const [index, scores] of metrics.entries()) {
      await metric.selectOption(String(index));
      const actual = await page.locator('.chart-row strong').allTextContents();
      assert.deepEqual(actual.map(Number), scores, `Scenario ${testCase} metric ${index}`);
    }
  }
  const durationResults = {
    all: [['3.69', '3.83', '3.68'], ['6.06', '7.10', '6.14'], ['0.365', '0.130', '0.349']],
    accepted: [['3.13', '3.34', '3.14'], ['4.43', '5.63', '4.63'], ['0.473', '0.150', '0.426']],
    stress: [['15.53', '16.96', '15.52'], ['18.90', '21.06', '18.95'], ['−1.007', '−1.493', '−1.018']],
  };
  for (const [dataset, metrics] of Object.entries(durationResults)) {
    await page.locator('#duration-dataset').selectOption(dataset);
    for (const [index, scores] of metrics.entries()) {
      await page.locator('#duration-metric').selectOption(String(index));
      assert.deepEqual(await page.locator('.duration-value').allTextContents(), scores);
    }
  }
  const chartGeometry = await page.locator('.duration-chart').evaluate(chart => {
    const track = chart.querySelector('.chart-track');
    const zero = track.clientWidth * parseFloat(chart.style.getPropertyValue('--zero')) / 100;
    const bar = track.querySelector('.chart-bar');
    return bar.offsetLeft < zero && Math.abs(bar.offsetLeft + bar.offsetWidth - zero) < 2;
  });
  assert.ok(chartGeometry, 'A negative R² bar extends to the left of zero');
  await page.locator('.duration-tables summary').press('Enter');
  assert.equal(await page.locator('[data-duration-dataset]:visible').count(), 3);
  for (const name of ['Enlarge the prefilled production form', 'Enlarge the supported duration example', 'Enlarge the example with no estimate']) {
    await page.getByRole('link', { name, exact: true }).press('Enter');
    await page.locator('dialog[open] img').evaluate(image => image.decode());
    await page.keyboard.press('Escape');
  }
  await page.getByRole('link', { name: 'Enlarge GA scheduling comparison' }).press('Enter');
  const dialog = page.locator('dialog');
  assert.equal(await dialog.isVisible(), true);
  await dialog.locator('img').evaluate(img => img.decode());
  await page.getByRole('button', { name: 'Close preview' }).click();
  assert.equal(await dialog.isVisible(), false);

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(base);
  const menu = page.getByRole('button', { name: 'Open navigation' });
  await menu.press('Enter');
  assert.equal(await page.getByRole('button', { name: 'Close navigation' }).getAttribute('aria-expanded'), 'true');
  await page.keyboard.press('Escape');
  assert.equal(await menu.evaluate(button => document.activeElement === button), true);
  await menu.click();
  await page.getByRole('navigation', { name: 'Main navigation' }).getByRole('link', { name: 'Credentials' }).click();
  assert.ok(page.url().endsWith('#credentials'));
  assert.equal(await menu.getAttribute('aria-expanded'), 'false');
  assert.equal(await page.locator(':focus').getAttribute('id'), 'credentials');
  assert.equal(await page.locator('.section-rail').isVisible(), false);
  assert.equal(await page.locator('html').evaluate(element => getComputedStyle(element).scrollBehavior), 'auto');

  await page.goto(base + '/portfolio-v8/#dbfm-benchmarks');
  await page.waitForURL(base + casePath + '#benchmarks');
  await page.goto(base + '/#dbfm-demo');
  await page.waitForURL(base + casePath + '#scheduling');
  assert.equal((await page.goto(base + '/missing-page')).status(), 404);
  assert.equal(await page.getByRole('link', { name: 'Portfolio home' }).isVisible(), true);
  await context.close();

  const fallback = await browser.newContext({ javaScriptEnabled: false, colorScheme: 'dark' });
  const fallbackPage = await fallback.newPage({ viewport: { width: 390, height: 844 } });
  await fallbackPage.goto(base);
  assert.equal(await fallbackPage.getByRole('navigation', { name: 'Main navigation' }).isVisible(), true);
  assert.equal(await fallbackPage.locator('[data-category]:visible').count(), 5);
  await fallbackPage.goto(base + casePath);
  assert.equal(await fallbackPage.locator('.benchmark-tables').getAttribute('open'), '');
  assert.equal(await fallbackPage.locator('table[data-scenario]').count(), 4);
  assert.equal(await fallbackPage.locator('[data-duration-dataset]:visible').count(), 3);
  await fallback.close();
  console.log('Interaction, keyboard, 404, PDF, benchmark and no-JavaScript tests passed');
}

async function motion() {
  const page = await browser.newPage({ reducedMotion: 'no-preference', viewport: { width: 1440, height: 900 } });
  await monitor(page);
  await page.goto(base);
  const award = page.locator('.award').first();
  await award.evaluate(element => element.scrollIntoView({ behavior: 'instant', block: 'center' }));
  await page.waitForFunction(() => document.querySelector('.award').getAnimations().length > 0);
  const samples = await award.evaluate(element => {
    const animation = element.getAnimations()[0];
    animation.pause();
    const { duration, delay } = animation.effect.getTiming();
    const frames = [0, .45, 1].map(progress => {
      animation.currentTime = delay + duration * progress;
      const style = getComputedStyle(element);
      return {
        opacity: Number(style.opacity),
        y: style.transform === 'none' ? 0 : new DOMMatrixReadOnly(style.transform).m42,
      };
    });
    animation.finish();
    return frames;
  });
  const [entry, middle, resting] = samples;
  assert.ok(entry.opacity > 0 && entry.opacity < middle.opacity && middle.opacity < resting.opacity, JSON.stringify(samples));
  assert.ok(entry.y >= 20 && entry.y <= 40 && middle.y < entry.y);
  assert.deepEqual(resting, { opacity: 1, y: 0 });
  await page.evaluate(async () => {
    const pending = [];
    const startTransition = document.startViewTransition;
    if (startTransition) {
      document.startViewTransition = callback => {
        const transition = startTransition.call(document, callback);
        pending.push(transition.updateCallbackDone);
        return transition;
      };
    }
    try {
      document.querySelector('[data-filter="web"]').click();
      document.querySelector('[data-filter="all"]').click();
      await Promise.all(pending);
    } finally {
      if (startTransition) document.startViewTransition = startTransition;
    }
  });
  assert.equal(await page.locator('[data-filter][aria-pressed="true"]').getAttribute('data-filter'), 'all');
  assert.equal(await page.locator('[data-category]:visible').count(), 5);
  await page.getByRole('button', { name: 'IoT', exact: true }).click();
  await page.waitForFunction(() => document.querySelectorAll('[data-category]:not([hidden])').length === 1);

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(base);
  const menu = page.getByRole('button', { name: 'Open navigation' });
  await menu.press('Enter');
  assert.equal(await page.locator(':focus').getAttribute('href'), '#projects');
  await page.keyboard.press('Escape');
  assert.ok(await menu.evaluate(element => document.activeElement === element));

  await page.emulateMedia({ reducedMotion: 'reduce' });
  assert.equal(await award.evaluate(element => getComputedStyle(element).animationName), 'none');
  await page.close();
  console.log('Award entrance opacity and position at start, intermediate and end:', samples);
}

async function ambientMotion() {
  const page = await browser.newPage({ reducedMotion: 'no-preference' });
  await monitor(page);
  const grid = page.locator('.ambient');
  const gridState = () => grid.evaluate(element => getComputedStyle(element, '::before').animationPlayState);
  await page.addInitScript(() => localStorage.setItem('portfolio-ambient-paused', 'true'));
  for (const path of ['/', casePath]) {
    await page.goto(base + path);
    await page.locator('html[data-ambient-ready]').waitFor();
    assert.equal(await grid.evaluate(element => getComputedStyle(element, '::before').animationName), 'drift-grid');
    assert.equal(await gridState(), 'running');
    assert.equal(await page.locator('.ambient-toggle').count(), 0);
    if (path === '/') {
      const dotAnimation = await page.locator('.availability').evaluate(element => {
        const style = getComputedStyle(element, '::before');
        return [style.animationName, style.animationIterationCount];
      });
      assert.deepEqual(dotAnimation, ['pulse-availability', '1']);
      await page.locator('.portrait').hover();
      await page.locator('.portrait.is-lit').waitFor();
    }
  }
  await page.emulateMedia({ reducedMotion: 'reduce' });
  assert.equal(await grid.evaluate(element => getComputedStyle(element, '::before').animationName), 'none');
  await page.close();
  console.log('Ambient motion ignores obsolete preferences and respects reduced motion');
}

async function languages() {
  const dictionary = JSON.parse(await readFile(new URL('../assets/i18n/ms-MY.json', import.meta.url), 'utf8'));
  for (const colorScheme of ['light', 'dark']) {
    const context = await browser.newContext({ locale: 'ms-MY', colorScheme, reducedMotion: 'reduce' });
    const page = await context.newPage();
    await page.setViewportSize({ width: 390, height: 844 });
    await monitor(page);
    await page.goto(base);
    assert.equal(await page.locator('html').getAttribute('lang'), 'en');
    const toggle = page.locator('button.language-toggle');
    assert.equal(await toggle.innerText(), 'EN');
    await page.getByRole('button', { name: 'EN, switch to Bahasa Melayu' }).press('Enter');
    await page.locator('html[lang="ms-MY"]').waitFor();
    assert.equal(await toggle.innerText(), 'BM');
    assert.equal(await toggle.getAttribute('aria-label'), 'BM, tukar bahasa kepada bahasa Inggeris (EN)');
    assert.ok(await toggle.evaluate(button => document.activeElement === button));
    assert.match(await page.title(), /Pelajar Teknologi Maklumat/);
    assert.match(await page.locator('meta[name="description"]').getAttribute('content'), /latihan industri/);
    assert.equal(await page.getByRole('link', { name: 'Lihat Resume (Bahasa Inggeris)' }).getAttribute('href'), 'resume.pdf');
    await page.getByRole('button', { name: 'Buka menu navigasi' }).press('Enter');
    assert.equal(await page.locator(':focus').textContent(), 'Projek');
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: 'IoT', exact: true }).click();
    assert.equal(await page.locator('#project-count').textContent(), '1 projek dipaparkan');
    await page.getByRole('button', { name: 'Semua', exact: true }).click();

    for (const [path, heading] of [['/', 'Projek Akademik'], [casePath, 'Penilaian Algoritma Genetik']]) {
      await page.goto(base + path);
      await page.locator('html[lang="ms-MY"]').waitFor();
      assert.ok(await page.getByRole('heading', { name: heading, exact: true }).isVisible());
      const missing = await page.evaluate(dictionary => {
        const absent = [];
        for (const element of document.querySelectorAll('*')) {
          for (const attr of element.attributes) {
            if (attr.name.startsWith('data-i18n') && !Object.hasOwn(dictionary, attr.value)) absent.push(attr.value);
          }
        }
        return absent;
      }, dictionary);
      assert.deepEqual(missing, []);
      for (const width of [320, 390, 768, 841, 1024, 1440]) {
        await page.setViewportSize({ width, height: 844 });
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth);
        assert.equal(overflow, false, `BM overflow at ${width}px on ${path}`);
        await bilingualLayout(page, path === '/');
      }
      await accessibility(page, `BM ${colorScheme} ${path}`);
    }

    await page.locator('#chart-scenario').selectOption('D');
    assert.deepEqual(await page.locator('.chart-row strong').allTextContents(), ['7', '7', '6', '6']);
    assert.match(await page.locator('.chart-summary').textContent(), /Komitmen.*Kelewatan berwajaran/);
    await page.locator('#duration-dataset').selectOption('stress');
    await page.locator('#duration-metric').selectOption('2');
    assert.deepEqual(await page.locator('.duration-value').allTextContents(), ['−1.007', '−1.493', '−1.018']);
    assert.match(await page.locator('.duration-summary').textContent(), /Set ujian tekanan.*Pepohon keputusan.*−1\.007/);
    await page.getByRole('link', { name: 'Besarkan rajah seni bina asal' }).click();
    assert.equal(await page.locator('dialog h2').textContent(), 'Rajah seni bina asal');
    await page.getByRole('button', { name: 'Tutup pratonton' }).click();
    const missing = await page.goto(base + '/missing-page');
    assert.equal(missing.status(), 404);
    await page.locator('html[lang="ms-MY"]').waitFor();
    assert.match(await page.title(), /Halaman tidak ditemui/);
    assert.equal(await toggle.innerText(), 'BM');
    await page.getByRole('button', { name: 'BM, tukar bahasa kepada bahasa Inggeris (EN)' }).press('Space');
    assert.equal(await toggle.innerText(), 'EN');
    assert.match(await page.title(), /Page not found/);
    await page.getByRole('link', { name: 'Portfolio home' }).click();
    assert.equal(await page.locator('html').getAttribute('lang'), 'en');
    await context.close();
  }
  console.log('Bilingual pages, localized controls and metadata, and language persistence verified');
}

async function measure() {
  const samples = {};
  for (const path of ['/', casePath, '/__baseline']) {
    const runs = [];
    for (let repeat = 0; repeat < 3; repeat++) {
      const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, deviceScaleFactor: 1 });
      const cdp = await page.context().newCDPSession(page);
      await cdp.send('Network.enable');
      await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
      await cdp.send('Network.emulateNetworkConditions', {
        offline: false, latency: 80, downloadThroughput: 200_000, uploadThroughput: 100_000,
      });
      await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
      await page.addInitScript(() => {
        window.metrics = { lcp: null, cls: 0 };
        let session = 0;
        let previous = -1e6;
        let first = 0;
        new PerformanceObserver(list => {
          for (const entry of list.getEntries()) window.metrics.lcp = entry.startTime;
        }).observe({ type: 'largest-contentful-paint', buffered: true });
        new PerformanceObserver(list => {
          for (const entry of list.getEntries()) {
            if (entry.hadRecentInput) continue;
            if (entry.startTime - previous > 1000 || entry.startTime - first > 5000) {
              first = entry.startTime;
              session = 0;
            }
            session += entry.value;
            previous = entry.startTime;
            window.metrics.cls = Math.max(session, window.metrics.cls);
          }
        }).observe({ type: 'layout-shift', buffered: true });
      });
      await page.goto(base + path, { waitUntil: 'load', timeout: 65000 });
      await page.waitForFunction(() => window.metrics.lcp !== null);
      await page.waitForTimeout(750);
      runs.push(await page.evaluate(() => ({
        ...window.metrics,
        bytes: performance.getEntriesByType('navigation')[0].transferSize +
          performance.getEntriesByType('resource').reduce((total, entry) => total + entry.transferSize, 0)
      })));
      await page.close();
    }
    const median = key => runs.map(run => run[key]).sort((a, b) => a - b)[1];
    samples[path] = { lcpMs: median('lcp'), cls: median('cls'), transferBytes: median('bytes') };
    console.log(path, samples[path]);
  }
  console.log('Mobile performance medians (3 runs, 1.6 Mbps, 80ms, 4× CPU, local uncompressed HTTP)');
  console.log(JSON.stringify(samples, null, 2));
}

try {
  await mkdir(results, { recursive: true });
  assert.ok(channel in options, 'Set PORTFOLIO_BROWSER to chrome, msedge, firefox or webkit');
  browser = await options[channel].launch(options[channel] === chromium ? { channel } : {});
  console.log(`Browser: ${channel} ${browser.version()}`);
  await layouts();
  await interactions();
  await motion();
  await ambientMotion();
  await languages();
  assert.deepEqual([...errors], [], 'Unexpected browser console errors or failed requests');
  if (process.env.PORTFOLIO_PERFORMANCE === '1' && options[channel] === chromium) await measure();
  const source = await readFile(new URL('../index.html', import.meta.url));
  console.log(`Homepage HTML bytes: ${baseline.length} → ${source.length}`);
} finally {
  await browser?.close();
  server.close();
}
