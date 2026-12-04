const THEME_STORAGE_KEY = 'radar_widget_theme_v1';

export function getSavedThemePreference() {
  try {
    const preference = localStorage.getItem(THEME_STORAGE_KEY);
    return preference === 'dark' || preference === 'light' ? preference : 'system';
  } catch (error) {
    console.warn('Unable to restore the saved theme; using system preference.', error);
    return 'system';
  }
}

function applyThemePreference(themePreference) {
  const root = document.documentElement;
  if (themePreference === 'system') {
    root.removeAttribute('data-theme');
  } else {
    root.setAttribute('data-theme', themePreference);
  }

  const isDark = themePreference === 'dark' ||
    (themePreference === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
  const button = document.getElementById('themeToggle');
  if (button) {
    button.textContent = isDark ? '切換淺色模式' : '切換深色模式';
    button.setAttribute('aria-pressed', isDark ? 'true' : 'false');
  }
}

export function initializeTheme() {
    const preference = getSavedThemePreference();
    applyThemePreference(preference);
    return preference;
}

export function toggleTheme(currentTheme) {
    const isDark = currentTheme === 'dark' || 
        (currentTheme === 'system' &&window.matchMedia('(prefers-color-scheme: dark)').matches);
    const nextTheme = isDark ? 'light' : 'dark';
    try {
        localStorage.setItem(THEME_STORAGE_KEY,nextTheme);
    } catch(error) {
        console.warn('Unable to save theme.',error);
    }
    applyThemePreference(nextTheme);
    return nextTheme;
}