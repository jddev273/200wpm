// foundations.js — the Foundations touch-typing curriculum.
//
// Owns the per-layout key introduction order, the lesson stages, round
// generation, review scheduling and lesson assessment. main.js renders
// the course; this module defines what is taught and when it is passed.
import { normalizeLayout } from './keyboard-layout.js';

export const introducedKeysByLayout = {
  qwerty: [
    'fj',
    'dksl',
    'a;',
    'eiru',
    'woqp',
    'tygh',
    'cmxzvbn',
    null,
    '',
    '.,\'"?!',
    '0123456789'
  ],
  colemak: [
    'tn',
    'seri',
    'ao',
    'fupl',
    'wyq;',
    'gjdh',
    'zxcvbkm',
    null,
    '',
    '.,\'"?!',
    '0123456789'
  ],
  dvorak: [
    'uh',
    'eton',
    'as',
    '.pcg',
    ",r'l",
    'yfid',
    ';qjkxbmwvz',
    null,
    '',
    '.,\'"?!',
    '0123456789'
  ]
};

export const introducedKeys = introducedKeysByLayout.qwerty;

export function introducedKeysFor(layout = 'qwerty') {
  return introducedKeysByLayout[normalizeLayout(layout)];
}

const commonStagesTail = [
  {
    name: 'Your tricky keys',
    keys: 'PERSONALIZED',
    instruction: 'Give extra attention to letters that have been slower or harder for you.',
    coach:
      'Use the suggested finger for each letter and return to the home row. Your drill adapts to completed practice.'
  },
  {
    name: 'Build a smooth rhythm',
    keys: 'FAMILIAR WORDS',
    instruction:
      'Type familiar words in a steady rhythm, without sacrificing your finger placement.',
    coach:
      'Let accuracy lead. If you start looking down or reaching with the wrong finger, slow down and reset.'
  },
  {
    name: 'Capitalization and punctuation',
    keys: 'SHIFT · PUNCTUATION',
    instruction:
      'Use Shift with the opposite hand to type a capital letter. Practice comma, period and apostrophe.',
    coach:
      'Keep the typing hand ready while the other hand holds Shift. Release Shift after the capital letter.'
  },
  {
    name: 'Numbers and symbols',
    keys: 'NUMBER ROW',
    instruction:
      'Reach to the number row, then return to the home row. Shift produces symbols such as $ and +.',
    coach:
      'Use the indicated finger for the number key and the opposite hand for Shift when a symbol is needed.'
  }
];

const stagesByLayout = {
  qwerty: [
    {
      name: 'Find F and J',
      keys: 'F · J',
      instruction:
        'Place your index fingers on the bumps. Type each letter with its matching index finger.',
      coach:
        'Left index on F, right index on J. Keep your other fingers resting lightly on the home row. Use either thumb for spaces.'
    },
    {
      name: 'Meet the middle',
      keys: 'D · K · S · L',
      instruction: 'Keep F and J as anchors while you add your middle and ring fingers.',
      coach:
        'D and K use your middle fingers; S and L use your ring fingers. Keep your fingers on their own keys.'
    },
    {
      name: 'Finish the home row',
      keys: 'A · ;',
      instruction: 'Add your pinkies to complete the home row: ASDF and JKL;.',
      coach:
        'Place your left pinky on A and right pinky on semicolon. Keep both index fingers resting on F and J.'
    },
    {
      name: 'Reach up gently',
      keys: 'E · I · R · U',
      instruction: 'Reach up from home position, then bring the same finger back down.',
      coach:
        'E and I use your middle fingers. R and U use your index fingers. Reach only as far as needed.'
    },
    {
      name: 'More upper keys',
      keys: 'W · O · Q · P',
      instruction: 'Use your ring fingers for W and O, and pinkies for Q and P.',
      coach:
        'Return to S or L after W or O; return to A or semicolon after Q or P. Move slowly and keep your hands relaxed.'
    },
    {
      name: 'Reach with index fingers',
      keys: 'T · Y · G · H',
      instruction: 'Your index fingers cover two columns. Reach and return to F or J.',
      coach:
        'Use your left index for T and G; your right index for Y and H. Feel F and J again after each reach.'
    },
    {
      name: 'Explore the lower row',
      keys: 'C · M · X · Z · V · B · N',
      instruction: 'Reach down to the lower row and return to home position after each key.',
      coach:
        'Follow the finger guide below. Keep your wrists easy, and slow down as much as you need.'
    },
    ...commonStagesTail
  ],
  colemak: [
    {
      name: 'Find T and N',
      keys: 'T · N',
      instruction:
        'Place your index fingers on the bumps (Colemak T and N). Type each letter with its matching index finger.',
      coach:
        'Left index on T, right index on N. Keep your other fingers resting lightly on ARST and NEIO. Use either thumb for spaces.'
    },
    {
      name: 'Meet the middle',
      keys: 'S · E · R · I',
      instruction:
        'Keep T and N as anchors while adding your middle (S, E) and ring (R, I) fingers.',
      coach:
        'S and E use your middle fingers; R and I use your ring fingers. Notice how many English words already live on the Colemak home row.'
    },
    {
      name: 'Finish the home row',
      keys: 'A · O',
      instruction: 'Add your pinkies to complete the Colemak home row: ARST and NEIO.',
      coach:
        'Left pinky on A, right pinky on O. Keep both index fingers resting lightly on T and N.'
    },
    {
      name: 'Reach up gently',
      keys: 'F · U · P · L',
      instruction: 'Reach up from home position, then return the same finger straight back down.',
      coach:
        'F and U use your middle fingers; P and L use your index fingers. Keep your hands calm and anchored.'
    },
    {
      name: 'More upper keys',
      keys: 'W · Y · Q · ;',
      instruction: 'Use your ring fingers for W and Y, and pinkies for Q and semicolon.',
      coach: 'Return to R or I after W or Y; return to A or O after Q or semicolon.'
    },
    {
      name: 'Reach with index fingers',
      keys: 'G · J · D · H',
      instruction:
        'Your index fingers cover the center columns: G and D on the left, J and H on the right.',
      coach: 'Reach cleanly with your index finger and immediately feel T or N again.'
    },
    {
      name: 'Explore the lower row',
      keys: 'Z · X · C · V · B · K · M',
      instruction: 'Reach down to the bottom row and return to ARST / NEIO after each key.',
      coach:
        'Follow the translucent hand guide below. Keep your wrists relaxed and prioritize clean accuracy.'
    },
    ...commonStagesTail
  ],
  dvorak: [
    {
      name: 'Find U and H',
      keys: 'U · H',
      instruction:
        'Place your index fingers on the bumps (Dvorak U and H). Type each letter with its matching index finger.',
      coach:
        'Left index on U, right index on H. In Dvorak, vowels sit under your left hand (AOEU) and common consonants under your right (HTNS).'
    },
    {
      name: 'Meet the middle',
      keys: 'E · T · O · N',
      instruction:
        'Keep U and H as anchors while adding your middle (E, T) and ring (O, N) fingers.',
      coach:
        'E and T use your middle fingers; O and N use your ring fingers. Feel the natural hand alternation.'
    },
    {
      name: 'Finish the home row',
      keys: 'A · S',
      instruction: 'Add your pinkies to complete the Dvorak home row: AOEU and HTNS.',
      coach:
        'Left pinky on A, right pinky on S. Most everyday English typing stays right here on home row.'
    },
    {
      name: 'Reach up gently',
      keys: '. · P · G · C',
      instruction: 'Reach up from home position to period, P, G, and C, then return.',
      coach:
        'Left middle reaches up to period, left index to P; right index reaches up to G, right middle to C.'
    },
    {
      name: 'More upper keys',
      keys: ", · R · ' · L",
      instruction: 'Use your ring fingers for comma and R, and pinkies for apostrophe and L.',
      coach:
        'Left ring reaches to comma, right ring to R; left pinky to apostrophe, right pinky to L.'
    },
    {
      name: 'Reach with index fingers',
      keys: 'Y · F · I · D',
      instruction:
        'Your index fingers cover the center columns: Y and I on the left, F and D on the right.',
      coach:
        'Reach from U for Y and I, and from H for F and D, returning straight to your anchor bumps.'
    },
    {
      name: 'Explore the lower row',
      keys: '; · Q · J · K · X · B · M · W · V · Z',
      instruction: 'Reach down to the bottom row and return to AOEU / HTNS after each key.',
      coach:
        'Follow the translucent hand guide below. Slow down for lower-row reaches until they feel effortless.'
    },
    ...commonStagesTail
  ]
};

export function foundationStages(layout = 'qwerty') {
  return stagesByLayout[normalizeLayout(layout)];
}

const practiceByLayout = {
  qwerty: [
    [
      ['fff jjj fff jjj', 'jjj fff jjj fff'],
      ['fj jf ff jj fj jf', 'jf fj jj ff jf fj'],
      ['f j ff jj fjf jfj', 'j f jj ff jfj fjf']
    ],
    [
      ['ddd kkk sss lll', 'sss lll ddd kkk'],
      ['fdf jkj fsf jlj', 'dff kjj sff ljj'],
      ['fds jkl ddk ssl fds jkl', 'jkl fds kdd lss jkl fds']
    ],
    [
      ['aaa ;;; a;a ;a;', ';;; aaa ;a; a;a'],
      ['asdf jkl; a;s; d;k;', 'jkl; asdf ;a;s k;d;'],
      ['sad; lad; ask; fall;', 'dad; salad; flask; all;']
    ],
    [
      ['ded kik frf juj', 'frf juj ded kik'],
      ['red rid fire file sure rule', 'read real rise rude side air'],
      ['dad read a red file', 'a sad lad read a red file']
    ],
    [
      ['sws lol aqa ;p;', 'aqa ;p; sws lol'],
      ['quip wipe low pour paper', 'quill well paper pool'],
      ['we all read aloud', 'we see a pair of quills']
    ],
    [
      ['ftf jyj fgf jhj', 'fgf jhj ftf jyj'],
      ['the girl had a good day', 'they had to go together'],
      ['they were glad to go out today', 'the girl read a story to her dad']
    ],
    [
      ['cdc jmj sxs aza fvf fbf jnj', 'jnj fbf fvf aza sxs jmj cdc'],
      ['mix vivid boxes and cozy zones', 'move six boxes back by noon'],
      ['we can jump over the boxes', 'bring the yellow box back home']
    ]
  ],
  colemak: [
    [
      ['ttt nnn ttt nnn', 'nnn ttt nnn ttt'],
      ['tn nt tt nn tn nt', 'nt tn nn tt nt tn'],
      ['t n tt nn tnt ntn', 'n t nn tt ntn tnt']
    ],
    [
      ['sss eee rrr iii', 'iii rrr eee sss'],
      ['tst nen trt nin', 'ses rtt nsn iei'],
      ['sent rest nest tree rent site', 'ten nine rise tire enter stern']
    ],
    [
      ['aaa ooo aao ooa', 'ooo aaa ooa aao'],
      ['arst neio arst neio', 'neio arst oia rts'],
      ['star rain train stone note tone', 'near rose east seat oats roast']
    ],
    [
      ['sfs eue tpt nln', 'tpt nln sfs eue'],
      ['fuel full puff pull flap flip', 'plan leaf tall pine peel pure'],
      ['a flat leaf fell near a tall pine', 'a pale lantern lit our front steps']
    ],
    [
      ['rwr iyi aqa o;o', 'aqa o;o rwr iyi'],
      ['way pay; quiet quite; yellow yawn;', 'sway away; play stay; water quality;'],
      ['we saw a quiet yellow owl on a pine;', 'a tiny toy plane flew away quietly;']
    ],
    [
      ['tgt njn tdt nhn', 'tdt nhn tgt njn'],
      ['the hand had a good day right here', 'they joined a quiet ridge trail today'],
      ['she held the jade lantern high on the ridge', 'they had a good day riding along the shore']
    ],
    [
      ['aza rxr scs tvt tbt nkn nmn', 'nmn nkn tbt tvt scs rxr aza'],
      ['mix vivid boxes and cozy jokes', 'make six warm boxes back by noon'],
      ['we can jump over the boxes quickly', 'bring the calm yellow box back home']
    ]
  ],
  dvorak: [
    [
      ['uuu hhh uuu hhh', 'hhh uuu hhh uuu'],
      ['uh hu uu hh uh hu', 'hu uh hh uu hu uh'],
      ['u h uu hh uhu huh', 'h u hh uu huh uhu']
    ],
    [
      ['eee ttt ooo nnn', 'nnn ooo ttt eee'],
      ['ueu hth uou hnh', 'eue tht ouo nhn'],
      ['the ten one tone note tune hunt', 'not ton net hen noon tent teeth']
    ],
    [
      ['aaa sss aaa sss', 'sss aaa sss aaa'],
      ['aoeu htns aoeu htns', 'htns aoeu snt oea'],
      ['hat sat east seat nest stone house', 'the sun shone on a neat stone house']
    ],
    [
      ['e.e upu tct hgh', 'upu hgh e.e tct'],
      ['cup cap gap page pace space.', 'each coat caught a gust on the coast.'],
      ['a cat sat on a neat step.', 'each guest sang a song at sunset.']
    ],
    [
      ["o,o nrn a'a sls", "a'a sls o,o nrn"],
      ["real roll rare alert, that's clear.", "tall trees, clean coast, that's a pleasure."],
      ["he's sure, so let's rest near a tall tree.", "she's here, so let's plan a clear route."]
    ],
    [
      ['uyu hfh uiu hdh', 'uiu hdh uyu hfh'],
      ['they did find a fine day inside', 'it is easy to read a steady story today'],
      [
        'she found a tidy field right outside the city.',
        'they stayed until friday, ready for a fresh day.'
      ]
    ],
    [
      ['a;a oqo ejk hmh tbt nwn svs szs uxb', 'uxb szs svs nwn tbt hmh ejk oqo a;a'],
      ['mix bold boxes; jump quick, cozy wave', 'make six warm boxes back by noon;'],
      ['we can move the boxes quietly back home;', 'bring a calm yellow box with extra wax;']
    ]
  ]
};

const prose = [
  [
    'keep your eyes on the words and your hands on the keys',
    'move your fingers lightly and let the words set the pace'
  ],
  [
    'the small boat slid across the lake as the wind faded and the lights came on',
    'a steady pace makes it easier to keep your place even when the words get longer'
  ],
  [
    'every evening we took the quiet path home and stopped to watch the light move across the water',
    'by the time we reached the old bridge the clouds had cleared and the last train was leaving town'
  ]
];
const punctuation = [
  ['A Z a z. Wave, stop.', 'F J f j. Ready, steady.'],
  ['Maya asked, "Is it time?"', 'Noah said, "Let\'s go!"'],
  ['We\'re ready, so let\'s go. "Are you coming?"', 'Lena called, "Wait for me!" Then we left.']
];
const digitPractice = [
  ['1 2 3 4 5 6 7 8 9 0', '0 9 8 7 6 5 4 3 2 1'],
  ['Room 42 costs $25.50.', 'Take bus 18 at 07:45.'],
  ['5 + 4 = 9; 8 - 6 = 2; 10 / 2 = 5.', 'Order #247: 3 items at $6.50 each.']
];
const focusPool = (
  'quick quilt quote quiet fox box next exact extra zebra zero zone lazy ' +
  'the there their other that with which when where these from some time make like people right ' +
  'write words every great focus learn place change again around keyboard speed practice rhythm ' +
  'hand keep small start next still move work build feel keys letter reach just very soft jump'
).split(' ');

export function makeFoundationRounds(
  stage,
  _keyData = {},
  focus = ['e', 'r', 't'],
  random = Math.random,
  _coverage = {},
  layout = 'qwerty'
) {
  const choose = options => options[Math.floor(random() * options.length)];
  if (stage === 7) {
    return focus.map(key => {
      const words = focusPool.filter(word => word.includes(key));
      const blend = words.length
        ? Array.from({ length: 5 }, () => choose(words)).join(' ')
        : [key, key + key, key].join(' ');
      return key + ' ' + key + ' ' + blend;
    });
  }
  const practice = practiceByLayout[normalizeLayout(layout)];
  const groups =
    stage === 8
      ? prose
      : stage === 9
        ? punctuation
        : stage === 10
          ? digitPractice
          : practice[stage];
  return groups.map(choose);
}

export function foundationReviews(course, now = Date.now()) {
  return Object.entries(course.mastery || {})
    .filter(([, entry]) => entry.nextReview && entry.nextReview <= now)
    .map(([index]) => Number(index))
    .sort((a, b) => a - b);
}

const day = 86400000;
export const accuracyGoal = 95;

export function recordFoundationLesson(course, stage, result, keys, _focus = [], now = Date.now()) {
  course.mastery ??= {};
  const entry = (course.mastery[stage] ??= {
    cleanRuns: 0,
    coverage: {},
    reviewLevel: 0,
    state: 'learning'
  });
  for (const [key, item] of Object.entries(keys)) {
    const coverage = (entry.coverage[key] ??= { attempts: 0, misses: 0 });
    coverage.attempts += item.attempts;
    coverage.misses += item.misses;
  }

  // All target characters have been typed correctly once the final round ends.
  // Misses determine what to review, and the finished lesson still earns credit.
  if (!course.completed.includes(stage)) course.completed.push(stage);
  while (course.unlocked < introducedKeys.length - 1 && course.completed.includes(course.unlocked))
    course.unlocked++;
  const clean = result.accuracy >= 97;
  if (clean) entry.cleanRuns++;
  if (clean && entry.nextReview && entry.nextReview <= now) {
    entry.reviewLevel++;
    entry.nextReview = now + [3, 7, 14, 30][Math.min(entry.reviewLevel - 1, 3)] * day;
  } else if (!entry.nextReview || entry.nextReview <= now) {
    entry.nextReview = now + day;
  }
  entry.state = entry.reviewLevel >= 2 ? 'retained' : clean ? 'ready' : 'review';
  entry.lastPracticed = now;
  const missedKeys = Object.entries(keys)
    .filter(([, data]) => data.misses > 0)
    .sort(([, a], [, b]) => b.misses - a.misses)
    .slice(0, 3)
    .map(([key]) => (key === 'Shift' ? key : key.toUpperCase()));
  course.version = 2;
  return { ready: true, clean, missedKeys, retrySuggested: result.accuracy < accuracyGoal };
}

export function focusFoundationAction(button) {
  button.focus({ preventScroll: true });
  button.scrollIntoView({ block: 'nearest' });
}

export function showFoundationResult(result, assessment, stage, course) {
  const get = id => document.getElementById(id);
  const last = stage === introducedKeys.length - 1;
  const canContinue = stage < course.unlocked;
  get('result-kicker').textContent = 'LESSON COMPLETE';
  get('result-title').textContent =
    last && course.completed.length >= introducedKeys.length
      ? 'Foundations finished'
      : canContinue
        ? 'Ready for the next lesson'
        : 'Practice complete';
  const accuracy = result.accuracy.toFixed(2) + '% accuracy.';
  const practiceNote = assessment.missedKeys.length
    ? ' Practice again to work on ' + assessment.missedKeys.join(', ') + '.'
    : '';
  const guidance = assessment.retrySuggested
    ? ' Aim for ' + accuracyGoal + '% or better.' + practiceNote
    : canContinue
      ? ' You can continue or repeat this lesson.'
      : last
        ? ' Try adaptive practice when you’re ready.'
        : ' Finish the preceding lessons to unlock the next one.';
  get('result-copy').textContent = accuracy + guidance;
  const next = get('next-lesson');
  next.textContent = canContinue ? 'Continue to lesson ' + (stage + 2) : 'Practice again';
  const repeat = get('foundation-repeat');
  repeat.hidden = !canContinue;
  repeat.onclick = () => get('restart').click();
  get('foundation-train').hidden = !last;
  get('result').hidden = false;
  get('typing-hint').textContent = '';
  focusFoundationAction(next);
}
