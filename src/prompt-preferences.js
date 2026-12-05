import './prompt-preferences.css';

export const preferenceKey = '200wpm-prompt-preferences-v1';
const defaults = { theme: 'default', caret: 'default', font: 'default', sound: 'default' };
const choices = {
  theme: {
    default: 'Use each mode’s theme',
    paper: 'Paper',
    night: 'Night',
    contrast: 'High contrast'
  },
  caret: {
    default: 'Use each mode’s caret',
    line: 'Line',
    block: 'Block',
    underline: 'Underline',
    none: 'Hidden'
  },
  font: {
    default: 'Use each mode’s text size',
    18: '18 px',
    22: '22 px',
    28: '28 px',
    34: '34 px'
  },
  sound: { default: 'Use each mode’s setting', on: 'On', off: 'Off' }
};
export function readPreferences() {
  let saved;
  try {
    saved = JSON.parse(localStorage.getItem(preferenceKey));
  } catch {
    /* storage unavailable or corrupt: use the in-memory default for this key */
  }
  return Object.fromEntries(
    Object.entries(defaults).map(([key, value]) => [
      key,
      Object.hasOwn(choices[key], saved?.[key]) ? saved[key] : value
    ])
  );
}
export function setPreferences(changes) {
  try {
    localStorage.setItem(preferenceKey, JSON.stringify({ ...readPreferences(), ...changes }));
  } catch {
    return false;
  }
  window.dispatchEvent(new Event('prompt-preferences'));
  return true;
}
export function soundPreference(fallback) {
  const value = readPreferences().sound;
  return value === 'default' ? fallback : value === 'on';
}
export function mountPreferences(button) {
  if (!button) return;
  const dialog = document.createElement('dialog');
  dialog.className = 'prompt-preferences';
  dialog.setAttribute('aria-labelledby', 'prompt-preferences-title');
  dialog.innerHTML = `
  <form method="dialog"><h2 id="prompt-preferences-title">Typing preferences</h2><button aria-label="Close typing preferences">×</button></form>
  <p>These preferences apply across 200 WPM and Type Rivals on this browser.</p>
  <div class="preference-fields">${[
    ['theme', 'Prompt theme'],
    ['caret', 'Caret'],
    ['font', 'Text size'],
    ['sound', 'Key sounds and race cues']
  ]
    .map(
      ([key, label]) =>
        `<label>${label}<select name="${key}">${Object.entries(choices[key])
          .map(([id, name]) => `<option value="${id}">${name}</option>`)
          .join('')}</select></label>`
    )
    .join('')}</div>
  <div class="preference-actions"><button type="button" data-preset="classic">Classic Speed</button><button type="button" data-preset="default">Use mode defaults</button></div>
  <p class="preference-status" role="status"></p>`;
  document.body.append(dialog);
  const fields = [...dialog.querySelectorAll('select')],
    status = dialog.querySelector('.preference-status');
  function refresh() {
    const prefs = readPreferences(),
      html = document.documentElement;
    for (const key of ['theme', 'caret', 'sound']) {
      if (prefs[key] === 'default')
        delete html.dataset['prompt' + key[0].toUpperCase() + key.slice(1)];
      else html.dataset['prompt' + key[0].toUpperCase() + key.slice(1)] = prefs[key];
    }
    if (prefs.font === 'default') {
      delete html.dataset.promptFont;
      html.style.removeProperty('--prompt-font');
    } else {
      html.dataset.promptFont = prefs.font;
      html.style.setProperty('--prompt-font', prefs.font + 'px');
    }
    for (const field of fields) field.value = prefs[field.name];
  }
  function apply(values) {
    status.textContent = setPreferences(values)
      ? 'Preferences saved on this browser.'
      : 'Preferences could not be saved.';
    refresh();
  }
  button.addEventListener('click', () => {
    refresh();
    status.textContent = '';
    if (!dialog.open) dialog.showModal();
  });
  dialog.addEventListener('change', event => {
    if (fields.includes(event.target)) apply({ [event.target.name]: event.target.value });
  });
  dialog
    .querySelector('[data-preset=classic]')
    .addEventListener('click', () =>
      apply({ theme: 'night', caret: 'line', font: '22', sound: 'on' })
    );
  dialog.querySelector('[data-preset=default]').addEventListener('click', () => apply(defaults));
  window.addEventListener('prompt-preferences', refresh);
  window.addEventListener('storage', event => {
    if (event.key === preferenceKey || event.key === null) {
      refresh();
      window.dispatchEvent(new Event('prompt-preferences'));
    }
  });
  refresh();
}

export function installLessonAudio() {
  let audio,
    enabled = soundPreference(false);
  window.addEventListener('prompt-preferences', () => {
    enabled = soundPreference(false);
  });
  document.addEventListener('input', event => {
    if (
      !['daily-input', 'typing-input', 'perf-input'].includes(event.target.id) ||
      event.isComposing ||
      !event.inputType?.startsWith('insert') ||
      !event.data ||
      !enabled
    )
      return;
    try {
      audio ??= new AudioContext({ latencyHint: 'interactive' });
      if (audio.state === 'suspended')
        audio.resume().catch(() => {
          /* audio start is best-effort: a rejected resume promise is ignored */
        });
      const tone = audio.createOscillator(),
        gain = audio.createGain(),
        now = audio.currentTime;
      tone.type = 'triangle';
      tone.frequency.value = 365;
      gain.gain.setValueAtTime(0.02, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
      tone.connect(gain).connect(audio.destination);
      tone.start();
      tone.stop(now + 0.042);
    } catch {
      /* audio is decorative: a failed tone must never interrupt typing */
    }
  });
}
