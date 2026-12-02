(() => {
  const root = document.documentElement;
  let saved;
  try {
    saved = localStorage.getItem('portfolio-theme');
  } catch {
    // The system preference still works when storage is unavailable.
  }
  if (saved === 'light' || saved === 'dark') {
    root.dataset.theme = saved;
  }
})();
