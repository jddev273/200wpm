(() => {
const prompt = document.querySelector('#foundation-track #text-display');

if (prompt) {
 function followCharacter() {
  const next = prompt.querySelector('.cursor');
  if (!next || !prompt.clientWidth) return;
  const viewport = prompt.getBoundingClientRect();
  const character = next.getBoundingClientRect();
  const leading = Math.min(64, viewport.width * .13);
  prompt.scrollLeft = Math.max(0, character.left - viewport.left + prompt.scrollLeft - leading);
 }
 new MutationObserver(followCharacter).observe(prompt, {childList:true});
 new ResizeObserver(followCharacter).observe(prompt);
 followCharacter();
}
})();
