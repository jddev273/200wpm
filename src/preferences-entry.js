import { installLessonAudio, mountPreferences } from './prompt-preferences.js';
mountPreferences(document.getElementById('site-preferences'));
installLessonAudio();

document.addEventListener('click', event => {
  const target = event.target.closest('[data-focus-typing]');
  if (target) document.getElementById(target.dataset.focusTyping)?.focus({ preventScroll: true });
});
function reflectWindowFocus() {
  document.documentElement.classList.toggle('typing-window-blurred', !document.hasFocus());
}
window.addEventListener('focus', reflectWindowFocus);
window.addEventListener('blur', reflectWindowFocus);
reflectWindowFocus();

import './site-components.css';
