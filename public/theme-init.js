(function () {
  try {
    var theme = localStorage.getItem('theme') || 'light';
    var isLight = theme === 'light';
    document.documentElement.classList.toggle('light', isLight);
    document.documentElement.classList.toggle('dark', !isLight);
    document.documentElement.style.colorScheme = isLight ? 'light' : 'dark';
  } catch (_) {
    // Storage may be disabled; the application applies its default theme.
  }
})();
