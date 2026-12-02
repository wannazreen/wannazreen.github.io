(() => {
  const sections = {
    '#dbfm-showcase': 'showcase-title',
    '#dbfm-demo': 'scheduling',
    '#dbfm-verification': 'testing',
    '#dbfm-benchmarks': 'benchmarks'
  };
  const section = sections[location.hash];
  const target = section ? `../projects/dbfm/#${section}` : `../${location.hash}`;
  location.replace(target);
})();
