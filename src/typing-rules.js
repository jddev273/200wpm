export function strictSpaceDenied(config, char, target) {
  return Boolean(
    config.strictSpace &&
    ['time', 'words', 'numbers'].includes(config.mode) &&
    char === ' ' &&
    target !== ' '
  );
}
export function keepActiveWord(config, previous, incoming) {
  if (
    !config.wordLock ||
    !['time', 'words', 'numbers'].includes(config.mode) ||
    incoming.length >= previous.length
  )
    return incoming;
  const start = previous.lastIndexOf(' ') + 1;
  if (incoming.length < start && incoming.every((char, index) => char === previous[index]))
    return previous.slice(0, start);
  return incoming;
}
