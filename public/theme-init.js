(function () {
  var root = document.documentElement;
  try {
    var stored = localStorage.getItem('algolab:theme');
    var theme =
      stored === 'light' || stored === 'dark'
        ? stored
        : window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches
          ? 'dark'
          : 'light';
    root.dataset.theme = theme;
    root.style.colorScheme = theme;
  } catch (error) {
    root.dataset.theme = 'light';
    root.style.colorScheme = 'light';
  }
  try {
    var lang = localStorage.getItem('algolab:lang');
    root.lang = lang === 'en' ? 'en' : 'zh-CN';
  } catch (error) {
    root.lang = 'zh-CN';
  }
})();
