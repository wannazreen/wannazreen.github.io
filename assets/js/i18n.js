(() => {
  const root = document.documentElement;
  const key = 'portfolio-language';
  const scriptUrl = new URL(document.currentScript.src);
  const dictionaryUrl = new URL('../i18n/ms-MY.json', scriptUrl);
  dictionaryUrl.search = scriptUrl.search;
  const toggle = document.querySelector('.language-toggle');
  const status = document.querySelector('#language-status');
  const attributes = ['text', 'content', 'aria-label', 'alt', 'title', 'data-preview', 'data-alt', 'data-enlarge-label'];
  const markers = attributes.map(attribute => attribute === 'text' ? 'data-i18n' : `data-i18n-${attribute}`);
  let originals;
  let dictionary;
  let download;
  let current = 'en';
  let requested = 'en';

  function savedLanguage() {
    try {
      return localStorage.getItem(key) === 'ms-MY' ? 'ms-MY' : 'en';
    } catch {
      return 'en';
    }
  }

  function loadMalay() {
    download ??= fetch(dictionaryUrl).then(response => {
      if (!response.ok) throw new Error('Malay translations unavailable');
      return response.json();
    }).catch(error => {
      download = null;
      throw error;
    });
    return download;
  }

  function text(message, english) {
    return current === 'ms-MY' ? dictionary[message] ?? english : english;
  }

  function apply(language) {
    originals ??= attributes.flatMap((attribute, index) => {
      const marker = markers[index];
      return [...document.querySelectorAll(`[${marker}]`)].map(element => ({
        element, attribute, message: element.getAttribute(marker),
        english: attribute === 'text' ? element.textContent : element.getAttribute(attribute)
      }));
    });

    const headerBottom = document.querySelector('.site-header')?.getBoundingClientRect().bottom ?? 0;
    const linkedSection = document.getElementById(location.hash.slice(1));
    const linkedTop = linkedSection?.getBoundingClientRect().top;
    const nearLink = linkedTop >= headerBottom - 24 && linkedTop <= headerBottom + 80;
    const anchor = scrollY > 0 ? (
      nearLink ? linkedSection : document.elementFromPoint(innerWidth * .4, Math.min(headerBottom + 56, innerHeight - 1))
        ?.closest('main p, main article, main figure, main section')
    ) : null;
    const top = anchor?.getBoundingClientRect().top;
    if (anchor) root.style.overflowAnchor = 'none';

    root.lang = current = language;
    for (const { element, attribute, message, english } of originals) {
      const value = text(message, english);
      if (attribute === 'text') element.textContent = value;
      else element.setAttribute(attribute, value);
    }
    document.dispatchEvent(new Event('portfolio:languagechange'));
    if (anchor?.isConnected) {
      window.scrollBy({ top: anchor.getBoundingClientRect().top - top, behavior: 'instant' });
    }
    if (anchor) root.style.removeProperty('overflow-anchor');
  }

  async function choose(language, remember = false) {
    requested = language;
    if (status) status.textContent = '';
    if (language === 'ms-MY' && !dictionary) {
      try {
        dictionary = await loadMalay();
      } catch {
        if (status && requested === language) {
          status.textContent = 'Bahasa Melayu tidak dapat dimuatkan. Cuba lagi.';
        }
        return;
      }
    }
    if (requested !== language) return;
    if (current !== language) apply(language);
    if (remember) {
      try { localStorage.setItem(key, language); } catch { /* The current page still works. */ }
    }
  }

  window.portfolioI18n = { text };
  if (toggle) {
    const prefetch = () => loadMalay().catch(() => {});
    toggle.addEventListener('pointerenter', prefetch, { once: true });
    toggle.addEventListener('focus', prefetch, { once: true });
    toggle.addEventListener('click', () => choose(current === 'en' ? 'ms-MY' : 'en', true));
    toggle.hidden = false;
  }
  choose(savedLanguage());
  window.addEventListener('pageshow', event => {
    if (event.persisted) choose(savedLanguage());
  });
})();
