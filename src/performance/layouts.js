export const layouts = {
  qwerty: { name: 'QWERTY', rows: ['qwertyuiop', 'asdfghjkl;', 'zxcvbnm,./'] },
  colemak: { name: 'Colemak', rows: ['qwfpgjluy;', 'arstdhneio', 'zxcvbkm,./'] },
  dvorak: { name: 'Dvorak', rows: ["',.pyfgcrl", 'aoeuidhtns', ';qjkxbmwvz'] }
};
export function keyPosition(char, layout = 'qwerty') {
  const rows = (layouts[layout] || layouts.qwerty).rows,
    key = char.toLowerCase();
  for (let row = 0; row < rows.length; row++) {
    const column = rows[row].indexOf(key);
    if (column >= 0) {
      const finger =
        column <= 2 ? column : column <= 4 ? 3 : column <= 6 ? 4 : Math.min(7, column - 2);
      return { row, column, finger, hand: finger < 4 ? 'left' : 'right' };
    }
  }
  return null;
}
export function patternClass(pattern, layout = 'qwerty') {
  const pairs = [];
  for (let i = 1; i < pattern.length; i++) {
    const a = keyPosition(pattern[i - 1], layout),
      b = keyPosition(pattern[i], layout);
    if (!a || !b) return 'other';
    pairs.push(
      pattern[i] === pattern[i - 1]
        ? 'repeated'
        : a.finger === b.finger
          ? 'same-finger'
          : Math.abs(a.row - b.row) >= 2
            ? 'row-jump'
            : a.hand === b.hand
              ? 'same-hand'
              : 'alternating'
    );
  }
  return (
    ['same-finger', 'row-jump', 'repeated', 'same-hand', 'alternating'].find(kind =>
      pairs.includes(kind)
    ) || 'other'
  );
}
