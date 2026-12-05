const root = document.documentElement;

function mountRace() {
 const controls = document.querySelector('.top-actions');
 const style = document.querySelector('.typing-style-open');
 const prefs = controls?.querySelector('#race-preferences');
 if (controls && style) {
  if (prefs) prefs.after(style);
  else controls.prepend(style);
 }
 let title = document.querySelector('h1.game-title');
 if (!title && controls) {
  title = document.createElement('h1');
  title.className = 'game-title visually-hidden';
  controls.before(title);
 }
 if (title) {
  title.classList.add('visually-hidden');
  if (!title.textContent.trim()) title.textContent = 'Type Rivals';
 }

 const scene = document.querySelector('.scene');
 const course = document.querySelector('#circuit-name');
 if (scene && course) {
  const modeButtons = document.querySelector('.game-switch');
  let label = document.querySelector('#race-scene-label');
  if (!label) {
   label = document.createElement('span');
   label.id = 'race-scene-label';
   label.className = 'visually-hidden';
   scene.prepend(label);
  }
  scene.setAttribute('aria-labelledby', label.id);
  function updateSceneLabel() {
   const mode = modeButtons?.querySelector('[aria-pressed=true]')?.textContent.trim();
   const track = course.textContent.trim();
   const name = [mode, track?.toLowerCase() !== mode?.toLowerCase() ? track : ''].filter(Boolean).join(' · ') || 'Kart race';
   if (label.textContent !== name) label.textContent = name;
   scene.setAttribute('aria-label', name);
  }
  const labels = new MutationObserver(updateSceneLabel);
  labels.observe(course, {childList:true, subtree:true, characterData:true});
  if (modeButtons) labels.observe(modeButtons, {subtree:true, attributes:true, attributeFilter:['aria-pressed']});
  updateSceneLabel();
 }

 const radar = document.querySelector('#race-radar');
 if (scene && radar && !document.querySelector('.radar-dock')) {
  const anchor = document.createComment('Race radar position');
  radar.before(anchor);
  const dock = document.createElement('div');
  dock.className = 'race-radar-dock';
  scene.after(dock);
  const narrow = matchMedia('(max-width: 740px)');
  function arrangeRadar() {
   if (narrow.matches) dock.append(radar);
   else anchor.after(radar);
   dock.hidden = !narrow.matches;
  }
  narrow.addEventListener('change', arrangeRadar);
  arrangeRadar();
 }
}

function mountProgress() {
 const panel = document.querySelector('#progress-track');
 if (!panel) return;
 function labelFormats() {
  const select = panel.querySelector('#progress-stream');
  if (!select) return;
  const groups = new Map();
  for (const option of select.options) {
   const label = option.dataset.originalLabel || option.textContent;
   option.dataset.originalLabel = label;
   if (!groups.has(label)) groups.set(label, []);
   groups.get(label).push(option);
  }
  for (const [label, options] of groups) {
   options.sort((left, right) => left.value.localeCompare(right.value));
   options.forEach((option, index) => {
    const distinction = /\bCustom\b/.test(label) ? 'Passage' : 'Variant';
    const text = options.length === 1 ? label : label + ' · ' + distinction + ' ' + (index + 1);
    if (option.textContent !== text) option.textContent = text;
   });
  }
 }
 new MutationObserver(labelFormats).observe(panel, {childList:true, subtree:true});
 labelFormats();
}

function mount() {
 if (root.dataset.sitePage === 'race') mountRace();
 if (root.dataset.sitePage === 'practice') mountProgress();
}
if (document.readyState === 'complete') mount();
else document.addEventListener('DOMContentLoaded', mount, {once:true});
