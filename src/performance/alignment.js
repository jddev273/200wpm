// Align the typed prefix with the consumed reference prefix. The untyped tail
// is free; omissions and insertions cannot shift all later error attribution.
function exactPrefixAlignment(reference, n) {
  return {
    cursor: n,
    matches: n,
    distance: 0,
    typedMap: Array.from({ length: n }, (_, i) => ({ ref: i, kind: 'match' })),
    status: Array.from({ length: reference.length }, (_, i) => (i < n ? 'match' : 'pending')),
    edits: []
  };
}

function fillAlignmentTable(typed, reference, n, m, width, stride) {
  const inf = 30000;
  const costs = new Int16Array((n + 1) * stride).fill(inf),
    matches = new Int16Array(costs.length),
    ops = new Uint8Array(costs.length);
  costs[0] = 0;
  for (let j = 1; j <= Math.min(m, width); j++) {
    costs[j] = j;
    ops[j] = 3;
  }
  for (let i = 1; i <= n; i++) {
    if (i <= width) {
      costs[i * stride] = i;
      ops[i * stride] = 4;
    }
    for (let j = Math.max(1, i - width); j <= Math.min(m, i + width); j++) {
      const at = i * stride + j,
        diag = at - stride - 1,
        equal = typed[i - 1] === reference[j - 1];
      let cost = costs[diag] + (equal ? 0 : 1),
        count = matches[diag] + (equal ? 1 : 0),
        op = equal ? 1 : 2;
      const pick = (candidate, hits, kind) => {
        if (candidate < cost || (candidate === cost && hits > count)) {
          cost = candidate;
          count = hits;
          op = kind;
        }
      };
      if (i > 1 && j > 1 && typed[i - 1] === reference[j - 2] && typed[i - 2] === reference[j - 1])
        pick(costs[at - 2 * stride - 2] + 1, matches[at - 2 * stride - 2], 5);
      pick(costs[at - stride] + 1, matches[at - stride], 4);
      pick(costs[at - 1] + 1, matches[at - 1], 3);
      costs[at] = cost;
      matches[at] = count;
      ops[at] = op;
    }
  }
  return { costs, matches, ops };
}

function chooseAlignmentEnd(costs, matches, n, m, stride) {
  let end = 0;
  for (let j = 1; j <= m; j++) {
    const a = n * stride + j,
      b = n * stride + end;
    if (
      costs[a] < costs[b] ||
      (costs[a] === costs[b] &&
        (matches[a] > matches[b] ||
          (matches[a] === matches[b] && Math.abs(j - n) < Math.abs(end - n))))
    )
      end = j;
  }
  return end;
}

function backtrackAlignment(ops, reference, n, end, stride) {
  const typedMap = Array(n),
    status = Array(reference.length).fill('pending'),
    edits = [];
  let i = n,
    j = end;
  while (i || j) {
    const op = ops[i * stride + j];
    if (op === 1 || op === 2) {
      const kind = op === 1 ? 'match' : 'substitution';
      typedMap[i - 1] = { ref: j - 1, kind };
      status[j - 1] = kind;
      if (op === 2) edits.push({ kind, refs: [j - 1], typed: [i - 1] });
      i--;
      j--;
    } else if (op === 3) {
      status[j - 1] = 'omission';
      edits.push({ kind: 'omission', refs: [j - 1], typed: [] });
      j--;
    } else if (op === 4) {
      typedMap[i - 1] = {
        ref: null,
        anchor: Math.min(j, Math.max(0, reference.length - 1)),
        kind: 'insertion'
      };
      edits.push({
        kind: 'insertion',
        refs: [Math.min(j, Math.max(0, reference.length - 1))],
        typed: [i - 1]
      });
      i--;
    } else if (op === 5) {
      typedMap[i - 2] = { ref: j - 1, kind: 'transposition' };
      typedMap[i - 1] = { ref: j - 2, kind: 'transposition' };
      status[j - 1] = status[j - 2] = 'transposition';
      edits.push({ kind: 'transposition', refs: [j - 2, j - 1], typed: [i - 2, i - 1] });
      i -= 2;
      j -= 2;
    } else break;
  }
  return { typedMap, status, edits: edits.reverse() };
}

export function alignInput(reference, typed, band = 20) {
  const n = typed.length;
  if (reference.startsWith(typed)) return exactPrefixAlignment(reference, n);
  const width = Math.max(band, n - reference.length + 4),
    m = Math.min(reference.length, n + width),
    stride = m + 1;
  const { costs, matches, ops } = fillAlignmentTable(typed, reference, n, m, width, stride);
  const end = chooseAlignmentEnd(costs, matches, n, m, stride);
  if (costs[n * stride + end] >= width / 2 && width < Math.max(n, reference.length))
    return alignInput(reference, typed, Math.min(Math.max(n, reference.length), width * 2));
  const { typedMap, status, edits } = backtrackAlignment(ops, reference, n, end, stride);
  return {
    cursor: end,
    matches: matches[n * stride + end],
    distance: costs[n * stride + end],
    typedMap,
    status,
    edits
  };
}

export function diagnoseAlignment(reference, alignment, entries, corrected = new Set()) {
  const byReference = new Map(),
    affected = new Set(corrected),
    patterns = {},
    errors = { omission: 0, insertion: 0, substitution: 0, transposition: 0 };
  alignment.typedMap.forEach((map, index) => {
    if (map?.kind === 'match') byReference.set(map.ref, { ...entries[index], typedIndex: index });
  });
  for (const edit of alignment.edits) {
    errors[edit.kind]++;
    edit.refs.forEach(index => affected.add(index));
  }
  for (let end = 0; end < alignment.cursor; end++)
    for (const size of [2, 3]) {
      const begin = end - size + 1,
        pattern = reference.slice(begin, end + 1).toLowerCase();
      if (begin < 0 || !new RegExp(`^[a-z]{${size}}$`).test(pattern)) continue;
      const item = (patterns[pattern] ||= { attempts: 0, errors: 0, samples: [] });
      item.attempts++;
      if (
        Array.from({ length: size }, (_, offset) => begin + offset).some(index =>
          affected.has(index)
        )
      ) {
        item.errors++;
        continue;
      }
      const sequence = Array.from({ length: size }, (_, offset) => byReference.get(begin + offset));
      if (sequence.some(entry => !entry)) continue;
      const clean = sequence.every(
        (entry, index) =>
          !index ||
          (entry.id === sequence[index - 1].id + 1 &&
            entry.at - sequence[index - 1].at >= 8 &&
            entry.at - sequence[index - 1].at <= 1500)
      );
      if (clean) item.samples.push(sequence.at(-1).at - sequence[0].at);
    }
  return { patterns, errors, affected };
}
