(function () {
  var root = document.documentElement;
  // 与 src/lib/storage.ts 的 THEME_COLORS 保持一致。
  var THEME_COLORS = { light: '#f8fafc', dark: '#0a1424' };

  function applyTheme(theme) {
    root.dataset.theme = theme;
    root.style.colorScheme = theme;
    // 同步浏览器顶栏颜色：否则浅色首屏顶栏会先按 index.html 的默认值渲染，再跳成浅色。
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', THEME_COLORS[theme]);
  }

  // 与 resolveInitialTheme 一致，首次访问默认深色。
  try {
    var stored = localStorage.getItem('algolab:theme');
    applyTheme(stored === 'light' ? 'light' : 'dark');
  } catch (error) {
    applyTheme('dark');
  }
  try {
    var lang = localStorage.getItem('algolab:lang');
    root.lang = lang === 'en' ? 'en' : 'zh-CN';
  } catch (error) {
    root.lang = 'zh-CN';
  }
})();
