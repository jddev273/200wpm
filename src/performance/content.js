// content.js — practice and assessment text for the Performance
// trainer. The two pools are disjoint by construction (a hash split of
// the vocabulary and separate passage families) so drills can never
// inflate the measurements taken from assessment text.
import { corpus, mixedSentence, hashText } from './corpus.js';
const sentences = [
  'The best ideas often arrive while you are busy working on something else.',
  'A clear plan gives you direction, but the useful details emerge as you begin.',
  'Small improvements are easy to overlook until you compare them over several weeks.',
  'The train crossed the river just as the last light disappeared behind the hills.',
  'She opened the window, moved her chair closer, and started another chapter.',
  'We can change the approach without losing sight of the original question.',
  'Learning a difficult skill takes attention, honest feedback, and time to recover.',
  'There is usually more than one way to solve a problem worth solving.',
  'When the first attempt fails, write down what happened before trying again.',
  'The conversation became easier once everyone understood what they were trying to build.',
  'He left a note beside the coffee machine and headed out into the morning rain.',
  'A familiar pattern can hide a mistake that a fresh pair of eyes will notice.',
  'The quiet room gave her enough space to finish the work before lunch.',
  'We walked along the coast until the path turned inland toward the village.',
  'It is possible to move quickly while still making room for careful thought.',
  'The challenge is to keep a steady rhythm when the words become less familiar.',
  'After a short break, the team returned with a simpler explanation and a better plan.',
  'You do not need to rush every movement to make the whole process faster.',
  'The details matter most when they change what someone can actually do next.',
  'A good experiment helps you learn something even when the result is unexpected.',
  'The library was almost empty, apart from a student sitting near the entrance.',
  'Keep the instructions close enough to read without interrupting the flow of your work.',
  'Our first version was useful because it showed us which assumptions needed to change.',
  'Some days the progress is obvious. Other days, the useful work happens quietly.',
  'The garden looked different after the storm, but the old tree was still standing.',
  'They agreed to test the idea on a small scale before making a larger commitment.',
  'A thoughtful question can reveal more than a quick answer ever could.',
  'The next step should be small enough to try and clear enough to evaluate.',
  'Someone had drawn a map on the back of the envelope, complete with a tiny bridge.',
  'We tend to remember the result more clearly than the practice that made it possible.',
  'Read the next few words as a phrase, then let your fingers follow that rhythm.',
  'The road curved through the forest and opened onto a field of bright yellow flowers.',
  'Every measurement tells part of the story. The context helps explain the rest.',
  'There was no perfect moment to begin, so they started with the tools they already had.',
  'A reliable process makes it easier to notice when something unusual has happened.',
  'The afternoon passed quickly as they sorted the photographs into separate collections.',
  'If a sentence feels awkward, try reading it aloud before changing individual words.',
  'The project became much more interesting when the first real users began to explore it.',
  'A little preparation can turn a complicated morning into a surprisingly calm one.',
  'The careful observer noticed that the same error appeared in three different places.',
  "You can't improve what you never examine, but you don't need to measure everything.",
  "It's easier to stay consistent when the next action is simple and specific.",
  'The answer was less important than the method they used to check it.',
  'We carried the boxes upstairs, cleared the table, and made room for a fresh start.',
  'Good timing often comes from removing hesitation rather than adding more effort.',
  'Their explanation connected the new information to something the audience already understood.',
  'The strongest argument included both the evidence and the limits of that evidence.',
  'Once the equipment was ready, the group repeated the procedure and compared the results.',
  'A smooth movement feels different from a hurried one, even at the same speed.',
  'The small workshop at the end of the street stayed open long after the shops closed.'
];
const originalWords = [
  ...new Set(
    (
      sentences
        .join(' ')
        .toLowerCase()
        .match(/[a-z]+/g) || []
    ).concat([
      'through',
      'though',
      'thought',
      'thread',
      'thrive',
      'three',
      'throw',
      'strength',
      'strong',
      'strange',
      'street',
      'structure',
      'stretch',
      'string',
      'straight',
      'strike',
      'stream',
      'spring',
      'spread',
      'sprint',
      'screen',
      'script',
      'description',
      'expression',
      'pressure',
      'precision',
      'practice',
      'process',
      'progress',
      'program',
      'project',
      'problem',
      'proper',
      'perhaps',
      'person',
      'present',
      'purpose',
      'information',
      'attention',
      'condition',
      'direction',
      'action',
      'motion',
      'connection',
      'question',
      'position',
      'section',
      'function',
      'instruction',
      'collection',
      'decision',
      'discussion',
      'suggestion',
      'transition',
      'translation',
      'intention',
      'mention',
      'station',
      'thinking',
      'building',
      'working',
      'learning',
      'writing',
      'reading',
      'moving',
      'finding',
      'looking',
      'bringing',
      'beginning',
      'running',
      'anything',
      'nothing',
      'something',
      'everything',
      'together',
      'another',
      'between',
      'because',
      'before',
      'become',
      'below',
      'behind',
      'quick',
      'quiet',
      'quite',
      'quality',
      'equal',
      'request',
      'require',
      'frequent',
      'unique',
      'sequence',
      'success',
      'necessary',
      'access',
      'different',
      'difficult',
      'effective',
      'offer',
      'effort',
      'little',
      'letter',
      'better',
      'matter',
      'pattern',
      'possible',
      'support',
      'level',
      'never',
      'every',
      'very',
      'even',
      'event',
      'several',
      'however',
      'whatever',
      'whether',
      'where',
      'which',
      'while',
      'whole',
      'ability',
      'available',
      'average',
      'advance',
      'advantage',
      'accurate',
      'accuracy',
      'rhythm',
      'comfortable',
      'complex',
      'context',
      'complete',
      'continue',
      'control',
      'compare',
      'consider',
      'consistent',
      'create',
      'change',
      'choose',
      'challenge',
      'character',
      'example',
      'experience',
      'experiment',
      'explain',
      'explore',
      'expected',
      'important',
      'improve',
      'include',
      'increase',
      'instead',
      'knowledge',
      'keyboard',
      'language',
      'measure',
      'method',
      'minute',
      'normal',
      'number',
      'observe',
      'opportunity',
      'performance',
      'personal',
      'physical',
      'practice',
      'previous',
      'probably',
      'professional',
      'recognize',
      'remember',
      'repeat',
      'research',
      'result',
      'science',
      'simple',
      'smooth',
      'software',
      'specific',
      'standard',
      'statement',
      'strategy',
      'system',
      'technique',
      'technology',
      'understand',
      'unusual',
      'usually',
      'valuable',
      'variety',
      'version',
      'without',
      'wonder',
      'world',
      'yourself',
      'zero',
      'zone'
    ])
  )
].filter(word => word === 'a' || word === 'i' || (word.length > 1 && word !== 'don'));
const vocabulary = [
  ...new Set([
    ...originalWords,
    ...Object.values(corpus)
      .flat()
      .flatMap(item => item.text.toLowerCase().match(/[a-z]+/g) || [])
  ])
];
export const words = vocabulary.filter(word => parseInt(hashText(word), 36) % 4 !== 0);
export const assessmentWords = vocabulary.filter(word => parseInt(hashText(word), 36) % 4 === 0);
export { corpus };
export function shuffle(items, random = Math.random) {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
function focusStream({ targetPools, leveled, random, density, style }) {
  const supporting = shuffle(leveled, random);
  const stream = [];

  let repeated = null;
  for (let i = 0; i < 1400; i++) {
    const candidates = targetPools[i % targetPools.length];
    if (style === 'chunk' && i % 3 !== 0 && repeated) {
      stream.push(repeated);
      continue;
    }
    const word =
      candidates && random() < density
        ? candidates[Math.floor(random() * candidates.length)]
        : supporting[i % supporting.length];
    stream.push(word);
    repeated = word;
  }
  return stream;
}

function wordsStream({ leveled, reviewPatterns, random }) {
  const stream = [];

  if (reviewPatterns?.length) {
    const matching = leveled.filter(word => reviewPatterns.some(pattern => word.includes(pattern)));
    for (let i = 0; i < 1500; i++)
      stream.push(
        matching.length && random() < 0.3
          ? matching[Math.floor(random() * matching.length)]
          : leveled[Math.floor(random() * leveled.length)]
      );
  } else for (let i = 0; i < 4; i++) stream.push(...shuffle(leveled, random));
  return stream;
}

function proseStream({ selected, content, level }) {
  const stream = [],
    streamIds = [];
  for (let i = 0; i < selected.length; i++) {
    const item = selected[i],
      text = content === 'mixed' ? mixedSentence(item, i) : item.text;
    if (level === 'simple' && text.split(' ').some(word => word.length > 12)) continue;
    const parts = text.split(' ');
    stream.push(...parts);
    streamIds.push(...parts.map(() => item.id));
    if (stream.length > 2200) break;
  }
  return { stream, streamIds };
}

export function makePages(
  content = 'prose',
  focus = [],
  random = Math.random,
  density = 0.75,
  options = {}
) {
  const pool = options.pool || 'practice',
    level = options.level || 'standard',
    recent = new Set(options.recent || []);
  const source = content === 'literary' ? literature[pool] : corpus[pool] || corpus.practice,
    available = source.filter(item => !recent.has(item.id));
  let selected = shuffle(available.length > 100 ? available : source, random);
  if (options.reviewPatterns?.length) {
    const matches = selected.filter(item =>
      options.reviewPatterns.some(pattern => item.text.toLowerCase().includes(pattern))
    );
    const other = selected.filter(item => !matches.includes(item));
    selected = [...matches, ...other];
  }
  const stream = [],
    streamIds = [];
  const lexicon = pool === 'assessment' ? assessmentWords : words;
  const leveled = level === 'simple' ? lexicon.filter(word => word.length <= 6) : lexicon;
  const targetPools = focus
    .map(pattern => words.filter(word => word.includes(pattern)))
    .filter(items => items.length);
  if (focus.length) {
    stream.push(...focusStream({ targetPools, leveled, random, density, style: options.style }));
  } else if (content === 'words') {
    stream.push(...wordsStream({ leveled, reviewPatterns: options.reviewPatterns, random }));
  } else {
    const proseResult = proseStream({ selected, content, level });
    stream.push(...proseResult.stream);
    streamIds.push(...proseResult.streamIds);
  }
  const pages = [];
  for (let i = 0; i < stream.length; i += 48) pages.push(stream.slice(i, i + 48).join(' ') + ' ');
  pages.ids = selected.map(item => item.id);
  pages.pageIds = [];
  for (let i = 0; i < streamIds.length; i += 48)
    pages.pageIds.push([...new Set(streamIds.slice(i, i + 48))]);
  pages.corpusVersion = 3;
  return pages;
}

const literature = { practice: [], assessment: [] };
let literaturePromise = null;
export function loadLiterature() {
  if (literaturePromise) return literaturePromise;
  literaturePromise = fetch('/assets/literary-corpus.json')
    .then(response => {
      if (!response.ok) throw new Error('Text library could not load');
      return response.json();
    })
    .then(rows => {
      for (const row of rows) literature[row.pool].push(row);
      return literature;
    })
    .catch(error => {
      literaturePromise = null;
      throw error;
    });
  return literaturePromise;
}
export function precisionPages(category = 'punctuation', random = Math.random) {
  const names = ['Maya', 'Noah', 'Lena', 'Owen', 'Nora', 'Theo'],
    days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
    stream = [];
  for (let i = 0; i < 140; i++) {
    const n = 10 + Math.floor(random() * 890);
    let sentence;
    if (category === 'capitalization')
      sentence = `${names[i % 6]} met ${names[(i + 2) % 6]} on ${days[i % 6]} in ${['London', 'Paris', 'Toronto', 'Seattle'][i % 4]}.`;
    else if (category === 'numbers')
      sentence = `Room ${n} is available at ${9 + (i % 8)}:30. The total is $${n}.50 for ${1 + (i % 9)} items.`;
    else if (category === 'spacing')
      sentence = `Keep a single space between these words and continue with a steady rhythm.`;
    else
      sentence = [
        `"It's ready," she said, "but don't move it yet."`,
        `First, check the list; then record the result.`,
        `The note read: "Bring the keys, paper, and a pen."`,
        `Is this the right address? Yes, it's the one we need.`
      ][i % 4];
    stream.push(...sentence.split(' '));
  }
  const pages = [];
  for (let i = 0; i < stream.length; i += 48) pages.push(stream.slice(i, i + 48).join(' ') + ' ');
  pages.pageIds = [];
  pages.corpusVersion = 3;
  return pages;
}
