(() => {
 const key = '200wpm-site-appearance';
 const root = document.documentElement;
 const device = matchMedia('(prefers-color-scheme: dark)');
 const sun = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4M2 12h2m16 0h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>';
 const moon = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.9 13.35A9 9 0 0 1 10.65 3.1a9 9 0 1 0 10.25 10.25Z"/></svg>';
 function read() {
  try {
   const saved = localStorage.getItem(key);
   if (saved === 'light' || saved === 'night') return saved;
  } catch { /* storage unavailable: fall back to the system theme */ }
  return 'system';
 }
 let mode = read();
 let button;
 function apply() {
  const theme = mode === 'system' ? (device.matches ? 'night' : 'light') : mode;
  root.dataset.siteAppearance = mode;
  root.dataset.siteTheme = theme;
  const night = theme === 'night';
  if (button) {
   const label = night ? 'Switch to light mode' : 'Switch to night mode';
   button.innerHTML = night ? sun : moon;
   button.setAttribute('aria-label', label);
   button.title = label;
  }
  const meta = document.querySelector('meta[name=theme-color]');
  if (meta) meta.content = night ? (root.dataset.sitePage === 'race' ? '#142532' : '#101b17') : '#f6f5ef';
 }
 function mount() {
  const host = document.querySelector('.top-actions, .topbar .top-right') || document.querySelector('header');
  if (!host) return;
  button = document.createElement('button');
  button.className = 'site-theme-toggle';
  button.type = 'button';
  button.addEventListener('click', () => {
   mode = root.dataset.siteTheme === 'night' ? 'light' : 'night';
   try { localStorage.setItem(key, mode); } catch { /* storage unavailable: the theme still applies for this page */ }
   apply();
   window.dispatchEvent(new CustomEvent('site:theme-toggle', { detail: { theme: mode } }));
  });
  host.append(button);
  apply();
 }
 apply();
 if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount, {once:true});
 else mount();
 device.addEventListener('change', apply);
 window.addEventListener('storage', event => {
  if (event.key === key || event.key === null) {
   mode = read();
   apply();
  }
 });
})();
