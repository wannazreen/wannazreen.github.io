# Wan Muhammad Nazreen · Portfolio V9

[Public portfolio](https://wannazreen.github.io/) · [DBFM technical case study](https://wannazreen.github.io/projects/dbfm/)

Static GitHub Pages portfolio for an Information Technology undergraduate at Universiti Malaysia Kelantan. V9 features a recruiter-focused homepage, four academic projects and a dedicated DBFM case study with application screenshots, architecture, synthetic benchmarks and recorded test evidence.

## Structure

- `index.html` contains the homepage, project filters, academic background, credentials and recognition.
- `projects/dbfm/index.html` contains the DBFM case study and benchmark data tables. The interactive chart reads from these tables.
- `assets/css/` contains shared styles and case study styles. `assets/js/` handles theme preferences, navigation, previews and charts.
- `assets/images/`, `assets/icons/` and `assets/documents/credentials/` hold public images, icons and original credential PDFs.
- `resume.pdf` is the public résumé at its established URL.
- `portfolio-v6/`, `portfolio-v7/` and `portfolio-v8/` preserve old entry URLs as redirects. Git history retains the original releases.
- `robots.txt`, `sitemap.xml`, `404.html` and `.nojekyll` support the existing GitHub Pages setup.

## Local preview

With Node.js installed, run:

```powershell
node tests/serve.mjs 4173
```

Open [the homepage](http://127.0.0.1:4173/) or [the case study](http://127.0.0.1:4173/projects/dbfm/). The publishing files run directly on GitHub Pages.

## Testing

The Playwright script starts its own loopback server. It exercises responsive rendering, theme persistence, navigation, keyboard interactions, project filters, galleries, PDFs, benchmark data and no-JavaScript fallbacks. It also checks local links and runs axe. On Windows with Chrome installed, run:

```powershell
$portfolioQa = Join-Path $env:TEMP 'portfolio-v9-qa'
npm install --prefix $portfolioQa --no-save playwright axe-core html-validate
$env:NODE_PATH = Join-Path $portfolioQa 'node_modules'
node tests/browser.mjs
& "$portfolioQa/node_modules/.bin/html-validate.cmd" index.html projects/dbfm/index.html 404.html portfolio-v6/index.html portfolio-v7/index.html portfolio-v8/index.html
Get-ChildItem assets/js,tests -Recurse -File -Include '*.js','*.mjs' | ForEach-Object { node --check $_.FullName }
git diff --check
```

Set `PORTFOLIO_BROWSER` to `msedge`, `firefox` or `webkit` to use another installed browser. Set `PORTFOLIO_PERFORMANCE=1` to compare the previous production homepage and V9 in Chromium with an uncached, throttled mobile run. The reference revision is `3aaf616c0aec10bf23d5819942c44733508e11c1`. Visual QA screenshots go to the Git-ignored `test-results/` directory.

## Content and privacy

- Keep `/resume.pdf` available. Before replacing it, export a fresh public PDF and check its text, annotations and metadata for phone numbers, private addresses and referee details.
- Give each image one canonical file. Keep readable full-size evidence and use smaller WebP previews for screenshots shown in the layout. Update image dimensions when replacing assets.
- Publish fictional, authorised or permanently redacted DBFM evidence. Keep raw logs, private project source, customer data and credentials outside the publishing tree.
- Update benchmark data tables from recorded evidence. Check every value against its source and retain the test conditions and limitations. Application demo scores, synthetic benchmark scores and historical DBFM tests have separate sections.
- Retain original issuer PDFs and verified badge URLs. Describe course units, training completion and programme participation at the level evidenced.

## Deployment and rollback

The repository already publishes from `main` through its GitHub Pages workflow. After checking a release, integrate the approved commit into `main` through a fast-forward or the repository’s review workflow. Keep the domain, publishing settings and `.nojekyll` file. Verify the Pages workflow and check the public homepage, case study and assets.

For rollback, revert the release commit on the publishing branch and push the revert normally. The previous production reference is `3aaf616c0aec10bf23d5819942c44733508e11c1`. Verify the replacement Pages deployment before closing the rollback.
