// routes.js — the site's route registry and SEO renderer.
//
// ROUTES is the single source of truth for all 44 public routes: the
// runtime (main.js), the dev server (vite.config.js) and the static build
// (scripts/finalize-static.mjs) all read it. The top of the file is data —
// one entry per route, grouped by section — and the logic at the bottom
// (routeByPath, the path builders, renderSeoGuideHtml) is the only code.
import { escapeHtml } from './util.js';

const configuredOrigin =
  import.meta.env?.VITE_SITE_ORIGIN ||
  globalThis.process?.env?.VITE_SITE_ORIGIN ||
  'https://200wpm.com';
export const ORIGIN = configuredOrigin.replace(/\/+$/, '');

export const LEGACY_REDIRECTS = [
  { from: '/foundations/qwerty/', to: '/foundations/', title: 'QWERTY Touch Typing Lessons' },
  { from: '/keyshift/', to: '/rivals/', title: 'Type Rivals has moved' },
  { from: '/type-rivals/', to: '/rivals/', title: 'Type Rivals has moved' }
];

const HOME_CRUMB = { name: '200 WPM', path: '/' };
const CODE_CRUMB = { name: 'Code Typing Test', path: '/typing-test/code/' };
const FOUNDATIONS_CRUMB = { name: 'Foundations', path: '/foundations/' };
const PERFORMANCE_CRUMB = { name: 'Performance', path: '/performance/' };
const RIVALS_CRUMB = { name: 'Type Rivals', path: '/rivals/' };

export const ROUTES = [
  // ── 1. Typing Speed Tests (Home + Timed + Formats + Languages + Code) ──────
  {
    path: '/',
    app: 'practice',
    priority: '1.0',
    changefreq: 'weekly',
    title: '200 WPM — Free Typing Speed Test, Touch Typing & Type Rivals',
    description:
      'Take a free typing speed test with live WPM, accuracy, and key heatmaps. Learn touch typing with guided hands, train weak keys, or race 49 karts in Type Rivals—no sign-up required.',
    h1: 'Typing test',
    subtitle: '',
    schemaType: 'WebApplication',
    breadcrumbs: [HOME_CRUMB],
    state: { track: 'tests', lab: { mode: 'time', seconds: 30, language: 'en' } },
    guide: null
  },
  {
    path: '/typing-test/15-seconds/',
    app: 'practice',
    priority: '0.8',
    changefreq: 'monthly',
    title: '15 Second Typing Test — Quick WPM Sprint | 200 WPM',
    description:
      'Take a free 15-second typing speed test to measure peak burst WPM and accuracy. Instant live chart, keystroke heatmap, and zero sign-up.',
    h1: '15-second typing test',
    subtitle: 'Short high-intensity WPM sprint for measuring peak burst speed.',
    schemaType: 'WebApplication',
    breadcrumbs: [HOME_CRUMB, { name: '15-Second Typing Test', path: '/typing-test/15-seconds/' }],
    state: { track: 'tests', lab: { mode: 'time', seconds: 15, language: 'en' } },
    guide: {
      heading: 'About the 15-second typing speed sprint',
      lead: 'A 15-second typing test isolates raw burst velocity and finger reaction speed before fatigue sets in. It is ideal for warming up or testing your ceiling WPM.',
      highlights: [
        {
          title: 'Peak burst measurement',
          text: 'See your raw WPM, net WPM, consistency, and per-second burst curve right after the clock hits zero.'
        },
        {
          title: 'Zero setup friction',
          text: 'Start typing immediately on load, press Alt+N for a fresh word set, or Alt+Enter to retry the same passage.'
        },
        {
          title: 'Pair with endurance',
          text: 'Compare your 15-second peak against a 1-minute or 2-minute run to see how much speed you hold over time.'
        }
      ],
      faqs: [
        {
          q: 'Is a 15-second typing test accurate for overall WPM?',
          a: 'A 15-second run measures peak burst speed. For a standard benchmark comparable to job tests or leaderboards, use the 1-minute typing test.'
        },
        {
          q: 'How is WPM calculated?',
          a: 'Every 5 correct characters (including spaces) count as one standard word. Net WPM deducts uncorrected errors.'
        }
      ],
      related: [
        '/typing-test/30-seconds/',
        '/typing-test/1-minute/',
        '/performance/speed-bursts/',
        '/rivals/'
      ]
    }
  },
  {
    path: '/typing-test/30-seconds/',
    app: 'practice',
    priority: '0.8',
    changefreq: 'monthly',
    title: '30 Second Typing Test — Free Online WPM Check | 200 WPM',
    description:
      'Test your typing speed in 30 seconds with live net WPM, raw WPM, error markers, and key timing insights. Fast, distraction-free, and saved locally.',
    h1: '30-second typing test',
    subtitle: 'Fast, repeatable half-minute speed and accuracy check.',
    schemaType: 'WebApplication',
    breadcrumbs: [HOME_CRUMB, { name: '30-Second Typing Test', path: '/typing-test/30-seconds/' }],
    state: { track: 'tests', lab: { mode: 'time', seconds: 30, language: 'en' } },
    guide: {
      heading: 'Why 30 seconds is the sweet spot for daily checks',
      lead: 'Thirty seconds is long enough to smooth out lucky short-word openings while staying fast enough for rapid back-to-back practice.',
      highlights: [
        {
          title: 'Live speed & error chart',
          text: 'Inspect your net WPM, dashed raw pace, burst spikes, and exact error timestamps on an interactive chart.'
        },
        {
          title: 'Weak-key detection',
          text: 'Every completed test highlights your slowest letter transitions so you can drill them directly in Performance.'
        },
        {
          title: 'Punctuation & numbers',
          text: 'Toggle punctuation, numbers, or literary word pools (200 to 5,000 words) whenever you want a realistic test.'
        }
      ],
      faqs: [
        {
          q: 'What is a good 30-second typing speed?',
          a: 'Average adult typing speed is 40–50 WPM. Above 70 WPM is strong for office work, and 100+ WPM puts you in the top tier of fast typists.'
        },
        {
          q: 'Are my 30-second test results saved?',
          a: 'Yes—your test history and personal bests are stored locally in your browser with JSON/CSV export anytime.'
        }
      ],
      related: ['/typing-test/1-minute/', '/typing-test/15-seconds/', '/daily/', '/performance/']
    }
  },
  {
    path: '/typing-test/1-minute/',
    app: 'practice',
    priority: '0.9',
    changefreq: 'monthly',
    title: '1 Minute Typing Test (60 Seconds) — Free WPM Benchmark | 200 WPM',
    description:
      'Take the standard 1-minute (60-second) typing speed test with live WPM, accuracy, speed chart, and keystroke heatmap. Free, private, no account needed.',
    h1: '1-minute typing test',
    subtitle: 'Standard 60-second WPM and accuracy benchmark.',
    schemaType: 'WebApplication',
    breadcrumbs: [HOME_CRUMB, { name: '1-Minute Typing Test', path: '/typing-test/1-minute/' }],
    state: { track: 'tests', lab: { mode: 'time', seconds: 60, language: 'en' } },
    guide: {
      heading: 'The 60-second typing speed benchmark',
      lead: 'One minute is the universal standard for measuring typing speed and accuracy. Sixty seconds tests both quick finger movement and steady rhythm without early burnout.',
      highlights: [
        {
          title: 'Typical WPM benchmarks',
          text: '40 WPM is average, 65–80 WPM is fast professional speed, 100+ WPM is advanced, and 150–200 WPM is competitive speed typing.'
        },
        {
          title: 'Standardized scoring',
          text: 'Net WPM uses the standard 5-character word formula with transparent raw WPM, character counts, and consistency score.'
        },
        {
          title: 'Shareable score cards',
          text: 'Copy or save a crisp PNG result card after any personal best or benchmark run.'
        }
      ],
      faqs: [
        {
          q: 'How do I get a higher score on a 1-minute typing test?',
          a: 'Aim for 97%+ accuracy first—fixing a single mistake costs far more time than typing 5% slower. Use the key heatmap to spot hesitant letters.'
        },
        {
          q: 'Can I take a shared 1-minute test with friends?',
          a: 'Yes! Try the Daily Test for a shared 60-second passage that resets every day at 00:00 UTC.'
        }
      ],
      related: ['/daily/', '/typing-test/2-minutes/', '/typing-test/30-seconds/', '/performance/']
    }
  },
  {
    path: '/typing-test/2-minutes/',
    app: 'practice',
    priority: '0.8',
    changefreq: 'monthly',
    title: '2 Minute Typing Test (120 Seconds) — Endurance WPM Test | 200 WPM',
    description:
      'Measure sustained typing speed and accuracy over a full 2-minute (120-second) test. Spot mid-test fatigue with a second-by-second WPM chart.',
    h1: '2-minute typing test',
    subtitle: 'Sustained 120-second typing test for stamina and consistency.',
    schemaType: 'WebApplication',
    breadcrumbs: [HOME_CRUMB, { name: '2-Minute Typing Test', path: '/typing-test/2-minutes/' }],
    state: { track: 'tests', lab: { mode: 'time', seconds: 120, language: 'en' } },
    guide: {
      heading: 'Testing real-world sustained typing speed',
      lead: 'A 2-minute typing test reveals whether your pace holds once initial adrenaline fades—making it closer to real writing, coding, and transcription.',
      highlights: [
        {
          title: 'Spot pace fade',
          text: 'Hover across the 120-second SVG speed chart to compare your opening 30 seconds against your finishing stretch.'
        },
        {
          title: 'Relaxed stamina',
          text: 'Focus on light keystrokes and reading one word ahead rather than forcing bursts you cannot sustain.'
        },
        {
          title: 'Adaptive endurance drills',
          text: 'Pair this test with the Endurance exercise in Performance to track first-third vs. last-third fade.'
        }
      ],
      faqs: [
        {
          q: 'Why is my 2-minute WPM lower than my 30-second WPM?',
          a: 'Short sprints benefit from bursts and fewer errors. Over 120 seconds, accuracy discipline and relaxed hands matter much more.'
        }
      ],
      related: [
        '/typing-test/1-minute/',
        '/performance/endurance/',
        '/typing-test/quotes/',
        '/daily/'
      ]
    }
  },
  {
    path: '/typing-test/words/',
    app: 'practice',
    priority: '0.8',
    changefreq: 'monthly',
    title: 'Word Count Typing Test (10, 25, 50, 100 Words) | 200 WPM',
    description:
      'Practice fixed word-count typing tests (10, 25, 50, or 100 words) across common English, extended vocabulary, or literary word lists.',
    h1: 'Words typing test',
    subtitle: 'Race a fixed word count—10, 25, 50, or 100 words—with custom word pools.',
    schemaType: 'WebApplication',
    breadcrumbs: [HOME_CRUMB, { name: 'Words Typing Test', path: '/typing-test/words/' }],
    state: { track: 'tests', lab: { mode: 'words', count: 25, language: 'en' } },
    guide: {
      heading: 'Fixed word-count typing practice',
      lead: 'Unlike timed tests, Words mode ends the moment you finish the final word—letting you pace a clean 25-, 50-, or 100-word run from start to finish.',
      highlights: [
        {
          title: 'Multiple word pools',
          text: 'Switch between Common English, Extended English, and Literary 200 / 1,000 / 5,000 pools.'
        },
        {
          title: 'Practice missed words',
          text: 'Finished with slips? Click “Practice missed words” on the result screen to drill the exact words you missed.'
        },
        {
          title: 'Optional punctuation & digits',
          text: 'Layer in capitalization, commas, periods, and numbers whenever you want realistic difficulty.'
        }
      ],
      faqs: [
        {
          q: 'Which word count is best for benchmarking?',
          a: '25 words is great for quick drills, while 50 or 100 words gives a reliable score similar to a 1-minute test.'
        }
      ],
      related: [
        '/typing-test/1-minute/',
        '/typing-test/quotes/',
        '/typing-test/numbers/',
        '/performance/transitions/'
      ]
    }
  },
  {
    path: '/typing-test/quotes/',
    app: 'practice',
    priority: '0.8',
    changefreq: 'monthly',
    title: 'Quote Typing Test — Practice Real Sentences & Literature | 200 WPM',
    description:
      'Type real quotes and classic literature passages with natural punctuation and capitalization. Choose short, medium, or long quotes—free online.',
    h1: 'Quotes typing test',
    subtitle: 'Type natural prose, punctuation, and classic literature passages.',
    schemaType: 'WebApplication',
    breadcrumbs: [HOME_CRUMB, { name: 'Quotes Typing Test', path: '/typing-test/quotes/' }],
    state: { track: 'tests', lab: { mode: 'quote', quoteSize: 'any' } },
    guide: {
      heading: 'Why practicing real quotes builds real-world speed',
      lead: 'Random lowercase word lists rarely test capital letters, commas, quotation marks, or sentence cadence. Quotes mode trains the rhythm you actually use every day.',
      highlights: [
        {
          title: 'Short, medium, and long',
          text: 'Filter quotes by length or browse the built-in quote library to pick a specific passage.'
        },
        {
          title: 'Public-domain classics',
          text: 'Includes curated excerpts from Jane Austen, Lewis Carroll, Arthur Conan Doyle, and original passages.'
        },
        {
          title: 'Natural Shift timing',
          text: 'Build fluid opposite-hand Shift control without interrupting your sentence flow.'
        }
      ],
      faqs: [
        {
          q: 'Why is quote typing slower than common-word tests?',
          a: 'Real sentences include Shift keys, punctuation, and less-frequent vocabulary, typically 10–15% slower than lowercase top-200 word tests.'
        }
      ],
      related: ['/daily/', '/typing-test/custom/', '/performance/accuracy/', '/rivals/']
    }
  },
  {
    path: '/typing-test/numbers/',
    app: 'practice',
    priority: '0.8',
    changefreq: 'monthly',
    title: 'Number Typing Test — Free 10-Key & Number Row Practice | 200 WPM',
    description:
      'Practice typing numbers fast and accurately on the top number row or 10-key numpad. Customize item count and track WPM, accuracy, and errors.',
    h1: 'Number typing test',
    subtitle: 'Build speed and accuracy on the top number row or 10-key numpad.',
    schemaType: 'WebApplication',
    breadcrumbs: [HOME_CRUMB, { name: 'Number Typing Test', path: '/typing-test/numbers/' }],
    state: { track: 'tests', lab: { mode: 'numbers', count: 25 } },
    guide: {
      heading: 'Train number-row reaches or 10-key data entry',
      lead: 'Whether you enter spreadsheets on a numeric keypad or type numbers from the top row while coding and writing, dedicated digit drills build fast muscle memory.',
      highlights: [
        {
          title: 'Works on numpad or top row',
          text: 'Practice standard 10-key entry with your right hand or full-keyboard number row reaches.'
        },
        {
          title: 'Custom item counts',
          text: 'Run quick 10- or 25-number sets or scale up to 100+ numbers for data-entry stamina.'
        },
        {
          title: 'Accuracy-first feedback',
          text: 'Spot digit slips immediately with live error highlighting and per-key timing stats.'
        }
      ],
      faqs: [
        {
          q: 'Should I learn the top number row or the 10-key numpad?',
          a: 'Use the 10-key numpad for heavy numeric data entry, and practice the top number row if you mix numbers with prose or code on a laptop.'
        }
      ],
      related: [
        '/foundations/',
        '/typing-test/code/',
        '/performance/accuracy/',
        '/typing-test/1-minute/'
      ]
    }
  },
  {
    path: '/typing-test/custom/',
    app: 'practice',
    priority: '0.7',
    changefreq: 'monthly',
    title: 'Custom Typing Test — Paste Your Own Text & Practice | 200 WPM',
    description:
      'Paste or write any passage to create a custom typing test. Practice study notes, essays, lyrics, or tricky paragraphs privately in your browser.',
    h1: 'Custom typing test',
    subtitle: 'Paste or type your own text to practice any passage privately.',
    schemaType: 'WebApplication',
    breadcrumbs: [HOME_CRUMB, { name: 'Custom Typing Test', path: '/typing-test/custom/' }],
    state: { track: 'tests', lab: { mode: 'custom' } },
    guide: {
      heading: 'Practice with your own text—100% private',
      lead: 'Paste essays, technical documentation, speeches, or vocabulary lists up to 12,000 characters. Your custom text never leaves your browser.',
      highlights: [
        {
          title: 'Stays on your device',
          text: 'Zero server uploads—everything runs locally in browser memory and local storage.'
        },
        {
          title: 'Full analytics included',
          text: 'Get the same net/raw WPM chart, accuracy breakdown, and key heatmap on any custom passage.'
        },
        {
          title: 'Instant repeat',
          text: 'Use “Repeat text” after finishing to drill the same passage until it feels effortless.'
        }
      ],
      faqs: [
        {
          q: 'Is my pasted custom text sent to a server?',
          a: 'No. 200 WPM is a static client-side app; custom passages stay completely local on your device.'
        }
      ],
      related: ['/typing-test/quotes/', '/typing-test/zen/', '/typing-test/code/', '/progress/']
    }
  },
  {
    path: '/typing-test/zen/',
    app: 'practice',
    priority: '0.7',
    changefreq: 'monthly',
    title: 'Zen Typing Mode — Distraction-Free Typing Practice | 200 WPM',
    description:
      'Type freely with no target text and zero clutter in Zen mode. Measure your natural thought-to-keyboard WPM and click Finish whenever you are done.',
    h1: 'Zen typing',
    subtitle: 'Open canvas with no prompt—type your own thoughts and measure natural WPM.',
    schemaType: 'WebApplication',
    breadcrumbs: [HOME_CRUMB, { name: 'Zen Typing', path: '/typing-test/zen/' }],
    state: { track: 'tests', lab: { mode: 'zen' } },
    guide: {
      heading: 'Measure your real composition typing speed',
      lead: 'Zen mode gives you a blank, distraction-free surface so you can type freely—journaling, warming up, or testing how fast you write original thoughts.',
      highlights: [
        {
          title: 'Full focus mode',
          text: 'Chrome and navigation fade away the moment you start typing so only your words remain.'
        },
        {
          title: 'Finish on your schedule',
          text: 'Click Finish whenever you are ready to view your pace chart and summary.'
        },
        {
          title: 'Optional key sounds & themes',
          text: 'Pair Zen mode with tactile/soft key sounds and Paper, Night, or Ocean palettes.'
        }
      ],
      faqs: [
        {
          q: 'How is speed measured in Zen mode?',
          a: 'Speed is computed from the characters you typed divided by 5 over the time between your first keystroke and clicking Finish.'
        }
      ],
      related: [
        '/typing-test/custom/',
        '/typing-test/quotes/',
        '/typing-test/1-minute/',
        '/foundations/'
      ]
    }
  },

  // ── Spoken Language Typing Tests ───────────────────────────────────────────
  ...[
    [
      'spanish',
      'es',
      'Spanish',
      'Test de mecanografía en español',
      'Practice common Spanish words and accents with live WPM, accuracy, and keystroke timing.'
    ],
    [
      'french',
      'fr',
      'French',
      'Test de dactylographie en français',
      'Practice French words, accents (é, è, ê, ç, œ), and speed with instant WPM analytics.'
    ],
    [
      'german',
      'de',
      'German',
      'Schreibtest auf Deutsch',
      'Practice German words, capitalized nouns, umlauts (ä, ö, ü), and ß with live WPM tracking.'
    ],
    [
      'portuguese',
      'pt',
      'Portuguese',
      'Teste de digitação em português',
      'Practice Portuguese vocabulary, tildes, and accents (ã, ç, é, ô) with instant WPM charts.'
    ],
    [
      'italian',
      'it',
      'Italian',
      'Test di digitazione in italiano',
      'Practice Italian words and accented vowels (à, è, ì, ò, ù) with live WPM and accuracy feedback.'
    ]
  ].map(([slug, code, name, nativeTag, lead]) => ({
    path: `/typing-test/${slug}/`,
    app: 'practice',
    priority: '0.75',
    changefreq: 'monthly',
    title: `${name} Typing Test — Free Online WPM Practice | 200 WPM`,
    description: `Take a free ${name} typing speed test (${nativeTag}). Measure WPM, accuracy, and consistency with ${name} vocabulary, optional punctuation, and zero sign-up.`,
    h1: `${name} typing test`,
    subtitle: `${nativeTag} — live WPM, accuracy, and speed chart.`,
    schemaType: 'WebApplication',
    breadcrumbs: [HOME_CRUMB, { name: `${name} Typing Test`, path: `/typing-test/${slug}/` }],
    state: { track: 'tests', lab: { mode: 'time', seconds: 60, language: code } },
    guide: {
      heading: `${name} typing speed practice`,
      lead,
      highlights: [
        {
          title: '15s, 30s, 60s, or 120s',
          text: `Switch durations or jump into Words mode while keeping ${name} vocabulary active.`
        },
        {
          title: 'Punctuation & numbers',
          text: `Add natural capitalization, commas, periods, and digits on top of ${name} words anytime.`
        },
        {
          title: 'Local history & export',
          text: `Your ${name} test runs are saved privately in your browser alongside your other languages.`
        }
      ],
      faqs: [
        {
          q: `Does the ${name} typing test support accents and diacritics?`,
          a: `Yes—accented characters are checked accurately using Unicode normalization, and you can switch to your OS ${name} keyboard layout seamlessly.`
        }
      ],
      related: [
        '/typing-test/1-minute/',
        '/typing-test/spanish/',
        '/typing-test/french/',
        '/typing-test/german/',
        '/typing-test/portuguese/',
        '/typing-test/italian/'
      ]
        .filter(p => p !== `/typing-test/${slug}/`)
        .slice(0, 4)
    }
  })),

  // ── Code Typing Tests (Hub + 8 Languages) ──────────────────────────────────
  {
    path: '/typing-test/code/',
    app: 'practice',
    priority: '0.85',
    changefreq: 'monthly',
    title: 'Code Typing Test — Practice Programming Syntax & Symbols | 200 WPM',
    description:
      'Free code typing test for programmers. Practice JavaScript, TypeScript, Python, Rust, Go, C++, SQL, and HTML syntax with live WPM, accuracy, and symbol timing.',
    h1: 'Code typing test',
    subtitle: 'Practice real syntax, brackets, indentation, and symbols across 8 languages.',
    schemaType: 'WebApplication',
    breadcrumbs: [HOME_CRUMB, CODE_CRUMB],
    state: { track: 'tests', lab: { mode: 'code', code: 'js' } },
    guide: {
      heading: 'Build muscle memory for programming symbols',
      lead: 'Coding speed is rarely bottlenecked by lowercase letters—it is slowed by brackets, arrows, quotes, colons, indentation, and Shift combinations. Code mode drills real snippets across 8 languages.',
      highlights: [
        {
          title: '8 programming languages',
          text: 'Jump straight into JavaScript, TypeScript, Python, Rust, Go, C++, SQL, or HTML.'
        },
        {
          title: 'Real indentation & newlines',
          text: 'Press Enter for line breaks and spaces for indentation—just like your editor.'
        },
        {
          title: 'Syntax-aware analytics',
          text: 'Track accuracy on curly braces, operators, and punctuation without leaving your browser.'
        }
      ],
      faqs: [
        {
          q: 'How fast should a programmer type?',
          a: 'Clean accuracy at 65–90 WPM on code syntax is plenty for fluent development; eliminating typos on brackets and operators saves far more time than raw prose speed.'
        }
      ],
      related: [
        '/typing-test/code/python/',
        '/typing-test/code/javascript/',
        '/typing-test/code/typescript/',
        '/typing-test/code/rust/',
        '/typing-test/code/go/',
        '/typing-test/code/cpp/',
        '/typing-test/code/sql/',
        '/typing-test/code/html/'
      ]
    }
  },
  ...[
    [
      'javascript',
      'js',
      'JavaScript',
      'const, arrow functions, Map methods, nullish coalescing (??), and brackets'
    ],
    [
      'typescript',
      'ts',
      'TypeScript',
      'type annotations, generics, array types, arrow callbacks, and colons'
    ],
    [
      'python',
      'py',
      'Python',
      'def, colons, 4-space indentation, generators, list literals, and snake_case'
    ],
    [
      'rust',
      'rust',
      'Rust',
      'fn signatures, slice refs (&[i32]), iterators, macros, and -> arrows'
    ],
    ['go', 'go', 'Go', 'func declarations, short := assignments, range loops, maps, and braces'],
    [
      'cpp',
      'cpp',
      'C++',
      'const references, std::vector<int>, :: scope resolution, and semicolons'
    ],
    ['sql', 'sql', 'SQL', 'SELECT, COUNT(*), GROUP BY, HAVING, ORDER BY, and SQL keyword rhythm'],
    [
      'html',
      'html',
      'HTML',
      'semantic tags, angle brackets (< >), closing slashes, and ARIA attributes'
    ]
  ].map(([slug, key, name, focus]) => ({
    path: `/typing-test/code/${slug}/`,
    app: 'practice',
    priority: '0.75',
    changefreq: 'monthly',
    title: `${name} Typing Test — Practice ${name} Code & Syntax | 200 WPM`,
    description: `Free ${name} code typing test. Practice ${focus} with live WPM, accuracy, and keystroke stats.`,
    h1: `${name} typing test`,
    subtitle: `Practice real ${name} syntax: ${focus}.`,
    schemaType: 'WebApplication',
    breadcrumbs: [HOME_CRUMB, CODE_CRUMB, { name, path: `/typing-test/code/${slug}/` }],
    state: { track: 'tests', lab: { mode: 'code', code: key } },
    guide: {
      heading: `Improve your ${name} typing fluency`,
      lead: `This ${name} typing test focuses on the exact punctuation, operators, and indentation patterns you type every day: ${focus}.`,
      highlights: [
        {
          title: 'Symbol-heavy accuracy',
          text: `Drill ${name} delimiters, operators, and Shift timing so syntax never breaks your train of thought.`
        },
        {
          title: 'Instant retry',
          text: 'Repeat the same snippet until you hit 98%+ accuracy, or switch to another language in one click.'
        },
        {
          title: 'Zero setup',
          text: 'Runs directly in your browser with local history and optional mechanical key sounds.'
        }
      ],
      faqs: [
        {
          q: `How do newlines work in the ${name} typing test?`,
          a: 'Press Enter at the end of each line and type the leading spaces to match the snippet indentation.'
        }
      ],
      related: [
        '/typing-test/code/',
        '/typing-test/code/javascript/',
        '/typing-test/code/typescript/',
        '/typing-test/code/python/',
        '/typing-test/code/rust/',
        '/typing-test/code/go/',
        '/typing-test/code/cpp/',
        '/typing-test/code/sql/',
        '/typing-test/code/html/'
      ]
        .filter(p => p !== `/typing-test/code/${slug}/`)
        .slice(0, 5)
    }
  })),

  // ── 2. Foundations — Touch Typing Courses (QWERTY, Colemak, Dvorak) ────────
  {
    path: '/foundations/',
    app: 'practice',
    priority: '0.95',
    changefreq: 'monthly',
    title: 'Free Touch Typing Lessons — Learn QWERTY with 3D Hand Guide | 200 WPM',
    description:
      'Learn touch typing from scratch with 11 guided QWERTY lessons, translucent 3D hands showing every finger reach, and personalized tricky-key drills. Free, no sign-up.',
    h1: 'Touch typing lessons',
    subtitle: '11 progressive QWERTY lessons with a live translucent 3D hand guide.',
    schemaType: 'Course',
    breadcrumbs: [HOME_CRUMB, FOUNDATIONS_CRUMB],
    state: { track: 'foundations', layout: 'qwerty' },
    guide: {
      heading: 'How the 11-lesson QWERTY Foundations course works',
      lead: 'Start with your index fingers on the F and J bumps (ASDF · JKL;), add one small group of keys per lesson, and watch the translucent 3D hand guide show exact finger reaches and opposite-hand Shift.',
      highlights: [
        {
          title: 'Home row to full keyboard',
          text: 'Lessons 1–7 build every letter row by row; Lesson 8 adapts to your slowest letters; Lessons 9–11 cover fluency, Shift/punctuation, and numbers.'
        },
        {
          title: 'Translucent 3D hands',
          text: 'See which finger reaches from the home row for every character—including opposite-hand Shift for capitals and symbols.'
        },
        {
          title: 'Colemak & Dvorak included',
          text: 'Want to learn an ergonomic layout? Switch directly to our full 11-lesson Colemak or Dvorak courses with optional QWERTY emulation.'
        }
      ],
      faqs: [
        {
          q: 'How long does it take to learn touch typing?',
          a: 'Practicing 15–20 minutes a day, most beginners learn all letter positions in 1–2 weeks and reach 40–45 WPM within a month.'
        },
        {
          q: 'Should I prioritize speed or accuracy first?',
          a: 'Always accuracy first. Looking at the screen and using the right finger builds clean muscle memory; speed follows automatically.'
        }
      ],
      related: [
        '/foundations/colemak/',
        '/foundations/dvorak/',
        '/performance/',
        '/typing-test/1-minute/'
      ]
    }
  },
  {
    path: '/foundations/colemak/',
    app: 'practice',
    priority: '0.9',
    changefreq: 'monthly',
    title: 'Learn Colemak — Free Touch Typing Lessons & QWERTY Emulator | 200 WPM',
    description:
      'Learn the Colemak keyboard layout with 11 dedicated lessons (ARST / NEIO), translucent 3D hand guides, and built-in Emulate on QWERTY mode—no OS install needed.',
    h1: 'Learn Colemak touch typing',
    subtitle:
      '11 dedicated Colemak lessons (ARST · NEIO) with 3D hands and optional QWERTY emulation.',
    schemaType: 'Course',
    breadcrumbs: [
      HOME_CRUMB,
      FOUNDATIONS_CRUMB,
      { name: 'Colemak', path: '/foundations/colemak/' }
    ],
    state: { track: 'foundations', layout: 'colemak' },
    guide: {
      heading: 'Learn Colemak without installing anything first',
      lead: 'Colemak places the 10 most common English letters right under your resting fingers (ARST · NEIO) while keeping Z, X, C, and V in familiar shortcut positions.',
      highlights: [
        {
          title: 'Built-in Emulate on QWERTY',
          text: 'Turn on “Emulate on QWERTY” to practice Colemak immediately on any standard QWERTY keyboard without changing your OS settings.'
        },
        {
          title: 'Colemak-native 11-lesson course',
          text: 'Starts on T and N bumps, builds ARST · NEIO home-row words early, and saves Colemak progress separately from QWERTY.'
        },
        {
          title: '3D Colemak hand guide',
          text: 'Translucent on-screen hands animate every Colemak finger reach and Shift pairing in real time.'
        }
      ],
      faqs: [
        {
          q: 'Can I practice Colemak if my computer is still set to QWERTY?',
          a: 'Yes! Check “Emulate on QWERTY” in the lesson sidebar and your physical QWERTY keys will automatically type Colemak characters inside the trainer.'
        },
        {
          q: 'Will learning Colemak erase my QWERTY progress here?',
          a: 'No. QWERTY, Colemak, and Dvorak each store their own independent lesson progress and key-timing insights.'
        }
      ],
      related: [
        '/foundations/',
        '/foundations/dvorak/',
        '/performance/colemak/',
        '/typing-test/1-minute/'
      ]
    }
  },
  {
    path: '/foundations/dvorak/',
    app: 'practice',
    priority: '0.9',
    changefreq: 'monthly',
    title: 'Learn Dvorak — Free Touch Typing Lessons & QWERTY Emulator | 200 WPM',
    description:
      'Learn the Dvorak keyboard layout with 11 guided lessons (AOEU / HTNS), translucent 3D hands, and optional Emulate on QWERTY mode right in your browser.',
    h1: 'Learn Dvorak touch typing',
    subtitle:
      '11 dedicated Dvorak lessons (AOEU · HTNS) with 3D hands and optional QWERTY emulation.',
    schemaType: 'Course',
    breadcrumbs: [HOME_CRUMB, FOUNDATIONS_CRUMB, { name: 'Dvorak', path: '/foundations/dvorak/' }],
    state: { track: 'foundations', layout: 'dvorak' },
    guide: {
      heading: 'Master Dvorak hand alternation step by step',
      lead: 'The Dvorak Simplified Keyboard puts all five vowels on the left home row (AOEU) and the most frequent consonants on the right (HTNS), creating smooth left-right alternation.',
      highlights: [
        {
          title: 'Practice immediately via emulation',
          text: 'Enable “Emulate on QWERTY” to try Dvorak right now on a standard keyboard before switching your operating system layout.'
        },
        {
          title: 'Dvorak-specific curriculum',
          text: 'Begins on the U and H anchor bumps, introduces AOEU · HTNS home-row words, and steps cleanly through top and bottom rows.'
        },
        {
          title: 'Live 3D Dvorak hands',
          text: 'Watch translucent hands model every Dvorak reach and opposite-hand Shift combination.'
        }
      ],
      faqs: [
        {
          q: 'Do I need to install Dvorak in Windows or macOS first?',
          a: 'No—toggle “Emulate on QWERTY” on this page to map your physical keyboard to Dvorak automatically while you learn.'
        },
        {
          q: 'Where can I build speed after finishing Dvorak Foundations?',
          a: 'Move to Performance → Dvorak to drill weak Dvorak bigrams, speed bursts, and endurance.'
        }
      ],
      related: [
        '/foundations/',
        '/foundations/colemak/',
        '/performance/dvorak/',
        '/typing-test/1-minute/'
      ]
    }
  },

  // ── 3. Performance — Adaptive Speed & Weak-Key Training ────────────────────
  {
    path: '/performance/',
    app: 'practice',
    priority: '0.9',
    changefreq: 'monthly',
    title: 'Adaptive Typing Practice — Improve Speed & Weak Keys | 200 WPM',
    description:
      'Break typing speed plateaus with adaptive practice. Measure your 60s baseline, pinpoint slow key transitions, run speed bursts, and track long-term retention.',
    h1: 'Adaptive typing practice',
    subtitle: 'Baseline benchmarks, weak-transition drills, speed bursts, and retention checks.',
    schemaType: 'WebApplication',
    breadcrumbs: [HOME_CRUMB, PERFORMANCE_CRUMB],
    state: { track: 'advanced', exercise: 'baseline', layout: 'qwerty' },
    guide: {
      heading: 'Structured training to go from 50 WPM toward 150–200 WPM',
      lead: 'Random typing tests measure speed, but structured practice builds it. Performance tracks per-transition timing (bigrams/trigrams), accuracy types, and pace fade to recommend your highest-value drill.',
      highlights: [
        {
          title: 'Check → Practice → Retest',
          text: 'Transition drills measure your target bigram before and after practice so you see real transfer into regular prose.'
        },
        {
          title: 'Six focused exercises',
          text: 'Baseline benchmark, Transition practice, Speed bursts, Accuracy practice, Reading & rhythm, and 2-minute Endurance.'
        },
        {
          title: 'Multi-keyboard & layout profiles',
          text: 'Track separate profiles for different keyboards and QWERTY, Colemak, or Dvorak layouts.'
        }
      ],
      faqs: [
        {
          q: 'Who is Performance mode designed for?',
          a: 'Typists who already know key positions (roughly 40+ WPM) and want systematic speed, accuracy, and consistency gains.'
        },
        {
          q: 'Why does clean baseline require 98% accuracy?',
          a: 'Building speed on top of sloppy accuracy reinforces error patterns. Clean 98%+ benchmarks ensure your speed gains actually stick.'
        }
      ],
      related: [
        '/performance/transitions/',
        '/performance/speed-bursts/',
        '/performance/accuracy/',
        '/performance/endurance/'
      ]
    }
  },
  {
    path: '/performance/transitions/',
    app: 'practice',
    priority: '0.8',
    changefreq: 'monthly',
    title: 'Weak Key & Bigram Transition Typing Practice | 200 WPM',
    description:
      'Fix slow letter pairs and typing hesitations with targeted bigram transition drills. Includes a pre-check, focused practice round, and fresh-text retest.',
    h1: 'Transition practice',
    subtitle: 'Check, drill, and retest your slowest two- and three-letter key transitions.',
    schemaType: 'WebApplication',
    breadcrumbs: [
      HOME_CRUMB,
      PERFORMANCE_CRUMB,
      { name: 'Transition Practice', path: '/performance/transitions/' }
    ],
    state: { track: 'advanced', exercise: 'patterns' },
    guide: {
      heading: 'Eliminate typing bottlenecks one transition at a time',
      lead: 'Typing speed is governed by your slowest finger transitions—especially same-finger bigrams and awkward ring/pinky reaches. Transition practice targets your highest-leverage pair.',
      highlights: [
        {
          title: '3-phase scientific loop',
          text: 'Round 1 measures your pattern in natural text, Round 2 drills it densely, and Round 3 retests on fresh words.'
        },
        {
          title: 'Same-finger awareness',
          text: 'Layout-aware analysis compares transitions against peer finger classes for QWERTY, Colemak, and Dvorak.'
        },
        {
          title: 'Race your weak pattern',
          text: 'Finished a drill? Launch that exact letter pair straight into Type Rivals practice.'
        }
      ],
      faqs: [
        {
          q: 'What is a typing transition (bigram)?',
          a: 'A transition is the time it takes to move from one key to the next—such as “th”, “ed”, or “ce”. Smoothing slow transitions raises your entire WPM floor.'
        }
      ],
      related: ['/performance/', '/performance/speed-bursts/', '/performance/accuracy/', '/rivals/']
    }
  },
  {
    path: '/performance/speed-bursts/',
    app: 'practice',
    priority: '0.8',
    changefreq: 'monthly',
    title: 'Typing Speed Bursts — 3×15s Plateau-Breaker Drill | 200 WPM',
    description:
      'Break through a typing speed plateau with 3×15-second speed bursts and a subtle visual pacer set just above your clean baseline WPM.',
    h1: 'Speed bursts',
    subtitle: 'Three 15-second high-pace efforts with an adaptive pace marker and recovery.',
    schemaType: 'WebApplication',
    breadcrumbs: [
      HOME_CRUMB,
      PERFORMANCE_CRUMB,
      { name: 'Speed Bursts', path: '/performance/speed-bursts/' }
    ],
    state: { track: 'advanced', exercise: 'bursts' },
    guide: {
      heading: 'Push your speed ceiling safely with 15-second intervals',
      lead: 'Just like interval training in running, short 15-second bursts slightly above your comfort zone train faster finger rollovers while keeping accuracy at 98%+.',
      highlights: [
        {
          title: 'Adaptive pace target',
          text: 'Automatically calibrates a subtle moving pace marker from your clean baseline—and eases back if accuracy dips.'
        },
        {
          title: 'Short recovery between rounds',
          text: 'Shake out hand tension between the three bursts so speed stays relaxed rather than strained.'
        },
        {
          title: 'Keystroke diagnostics',
          text: 'View median key hold (dwell), flight time, and rollover overlap after every round.'
        }
      ],
      faqs: [
        {
          q: 'How fast should I push during Speed Bursts?',
          a: 'Aim just 5–10% above your comfortable baseline while staying at or above 98% accuracy. If errors climb, ease back slightly.'
        }
      ],
      related: [
        '/performance/',
        '/performance/transitions/',
        '/performance/rhythm/',
        '/typing-test/15-seconds/'
      ]
    }
  },
  {
    path: '/performance/accuracy/',
    app: 'practice',
    priority: '0.8',
    changefreq: 'monthly',
    title: 'Typing Accuracy Practice — Punctuation, Capitals & Numbers | 200 WPM',
    description:
      'Train clean 98%+ typing accuracy on capitalization, punctuation, numbers, and fast error recovery with detailed substitution, omission, and transposition diagnostics.',
    h1: 'Accuracy practice',
    subtitle:
      '45-second precision drills for punctuation, Shift control, numbers, and clean recovery.',
    schemaType: 'WebApplication',
    breadcrumbs: [
      HOME_CRUMB,
      PERFORMANCE_CRUMB,
      { name: 'Accuracy Practice', path: '/performance/accuracy/' }
    ],
    state: { track: 'advanced', exercise: 'precision' },
    guide: {
      heading: 'Turn messy bursts into clean, effortless accuracy',
      lead: 'Every error costs a pause, a Backspace, and a re-type. Accuracy practice classifies your mistakes into omissions, insertions, substitutions, and transpositions so you know exactly what to fix.',
      highlights: [
        {
          title: 'Error-type breakdown',
          text: 'See whether your slips come from swapped letters (transpositions), skipped keys (omissions), or extra hits.'
        },
        {
          title: 'Real symbols & Shift',
          text: 'Drills punctuation, capital letters, and numbers at a controlled 45-second cadence.'
        },
        {
          title: 'Correction recovery time',
          text: 'Measures how fast you spot a mistake, correct it, and return to full rhythm.'
        }
      ],
      faqs: [
        {
          q: 'What typing accuracy should I aim for?',
          a: 'Aim for 98% or higher. Typists who hold 98–99% accuracy consistently outpace faster-but-sloppy typists over full paragraphs.'
        }
      ],
      related: ['/performance/', '/performance/rhythm/', '/typing-test/quotes/', '/foundations/']
    }
  },
  {
    path: '/performance/rhythm/',
    app: 'practice',
    priority: '0.75',
    changefreq: 'monthly',
    title: 'Typing Rhythm & Reading Ahead Practice | 200 WPM',
    description:
      'Train steady typing cadence and reading one to two words ahead. Smooth out word-start pauses with a comfortable pace marker and continuous text flow.',
    h1: 'Reading and rhythm',
    subtitle: '60-second cadence drill for reading ahead and eliminating word-start pauses.',
    schemaType: 'WebApplication',
    breadcrumbs: [
      HOME_CRUMB,
      PERFORMANCE_CRUMB,
      { name: 'Reading & Rhythm', path: '/performance/rhythm/' }
    ],
    state: { track: 'advanced', exercise: 'rhythm' },
    guide: {
      heading: 'Read ahead to remove hesitation between words',
      lead: 'Many intermediate typists burst fast inside words, then pause at every space to read the next word. Rhythm practice trains your eyes to stay one word ahead of your fingers.',
      highlights: [
        {
          title: 'Word-start vs. within-word timing',
          text: 'Post-session diagnostics compare your median delay starting a word against your speed inside words.'
        },
        {
          title: 'Smooth 95% pace guide',
          text: 'A gentle marker slightly below baseline encourages steady, metronome-like flow with zero rushing.'
        },
        {
          title: 'Continuous scroll flow',
          text: 'Upcoming text flows smoothly inline so your eyes never hit a page-break cliff.'
        }
      ],
      faqs: [
        {
          q: 'How far ahead should I look while typing?',
          a: 'Look at the next word while your fingers finish typing the current word—about 1 to 1.5 words ahead.'
        }
      ],
      related: ['/performance/', '/performance/endurance/', '/performance/accuracy/', '/daily/']
    }
  },
  {
    path: '/performance/endurance/',
    app: 'practice',
    priority: '0.8',
    changefreq: 'monthly',
    title: 'Typing Endurance Test — 2-Minute Stamina & Pace Fade Check | 200 WPM',
    description:
      'Measure how well your typing speed holds over 120 seconds. Compare first-third vs. last-third WPM fade and build relaxed long-form stamina.',
    h1: 'Endurance test',
    subtitle: '120-second sustained run measuring first-third vs. last-third pace fade.',
    schemaType: 'WebApplication',
    breadcrumbs: [
      HOME_CRUMB,
      PERFORMANCE_CRUMB,
      { name: 'Endurance Test', path: '/performance/endurance/' }
    ],
    state: { track: 'advanced', exercise: 'endurance' },
    guide: {
      heading: 'Hold your speed from the first word to the last',
      lead: 'Endurance tracks whether you start too hot and fade in the second minute—giving you concrete first-third vs. final-third speed numbers.',
      highlights: [
        {
          title: 'Automatic fade analysis',
          text: 'Measures percentage speed drop between the opening 40 seconds and the closing 40 seconds.'
        },
        {
          title: '10-second pace splits',
          text: 'Visual bar chart reveals exactly where tension or errors slowed your run.'
        },
        {
          title: 'Fresh assessment prose',
          text: 'Draws from unseen assessment passages so scores reflect genuine reading and typing stamina.'
        }
      ],
      faqs: [
        {
          q: 'How do I stop my typing speed from dropping after a minute?',
          a: 'Start at ~92% of your peak speed, drop your shoulders, keep your wrists level, and avoid slamming keys.'
        }
      ],
      related: ['/typing-test/2-minutes/', '/performance/', '/performance/rhythm/', '/rivals/']
    }
  },
  {
    path: '/performance/colemak/',
    app: 'practice',
    priority: '0.8',
    changefreq: 'monthly',
    title: 'Colemak Speed & Adaptive Typing Practice | 200 WPM',
    description:
      'Improve your Colemak WPM with layout-aware transition drills, speed bursts, 3D hand guide, and optional Emulate on QWERTY support.',
    h1: 'Colemak performance practice',
    subtitle:
      'Adaptive baselines, Colemak bigram drills, speed bursts, and optional QWERTY emulation.',
    schemaType: 'WebApplication',
    breadcrumbs: [
      HOME_CRUMB,
      PERFORMANCE_CRUMB,
      { name: 'Colemak', path: '/performance/colemak/' }
    ],
    state: { track: 'advanced', exercise: 'baseline', layout: 'colemak' },
    guide: {
      heading: 'Build high-speed Colemak fluency',
      lead: 'Once you know the Colemak keys, Performance measures your Colemak-specific finger transitions, detects hesitant bigrams, and guides your climb past 80, 100, and 150+ WPM.',
      highlights: [
        {
          title: 'Colemak transition profiling',
          text: 'Tracks same-finger and inward-roll timings tailored specifically to the Colemak layout.'
        },
        {
          title: 'Optional 3D hand guide & emulation',
          text: 'Toggle the translucent Colemak hand guide or Emulate on QWERTY whenever you need them.'
        },
        {
          title: 'Separate Colemak history',
          text: 'Your Colemak baselines and weak-key measurements stay cleanly isolated from QWERTY stats.'
        }
      ],
      faqs: [
        {
          q: 'Should I start with Colemak Foundations or Performance?',
          a: 'If you are still memorizing key locations, start in Foundations → Colemak. Once you can type sentences without hunting, move here to build speed.'
        }
      ],
      related: [
        '/foundations/colemak/',
        '/performance/',
        '/performance/dvorak/',
        '/performance/transitions/'
      ]
    }
  },
  {
    path: '/performance/dvorak/',
    app: 'practice',
    priority: '0.8',
    changefreq: 'monthly',
    title: 'Dvorak Speed & Adaptive Typing Practice | 200 WPM',
    description:
      'Boost your Dvorak typing speed with adaptive baselines, Dvorak bigram transition drills, speed bursts, 3D hands, and optional Emulate on QWERTY.',
    h1: 'Dvorak performance practice',
    subtitle:
      'Adaptive baselines, Dvorak bigram drills, speed bursts, and optional QWERTY emulation.',
    schemaType: 'WebApplication',
    breadcrumbs: [HOME_CRUMB, PERFORMANCE_CRUMB, { name: 'Dvorak', path: '/performance/dvorak/' }],
    state: { track: 'advanced', exercise: 'baseline', layout: 'dvorak' },
    guide: {
      heading: 'Push your Dvorak WPM with targeted drills',
      lead: 'Train smooth Dvorak hand alternation, diagnose awkward same-hand pairs, and track clean 60-second baselines separately from your QWERTY history.',
      highlights: [
        {
          title: 'Dvorak-aware timing',
          text: 'Identifies your slowest Dvorak transitions and builds check-practice-retest drills around them.'
        },
        {
          title: 'Optional 3D hand guide',
          text: 'Peek at translucent Dvorak hand placement anytime without leaving your exercise.'
        },
        {
          title: 'Works with or without OS Dvorak',
          text: 'Use your system Dvorak layout or enable Emulate on QWERTY in one click.'
        }
      ],
      faqs: [
        {
          q: 'Can I track both Dvorak and QWERTY stats?',
          a: 'Yes—Performance keeps separate baselines, history, and transition profiles per keyboard layout.'
        }
      ],
      related: [
        '/foundations/dvorak/',
        '/performance/',
        '/performance/colemak/',
        '/performance/transitions/'
      ]
    }
  },

  // ── 4. Daily Typing Test ───────────────────────────────────────────────────
  {
    path: '/daily/',
    app: 'practice',
    priority: '0.9',
    changefreq: 'daily',
    title: 'Daily Typing Test — Shared 60-Second Passage & Streak | 200 WPM',
    description:
      'Type today’s shared 60-second passage, build a daily streak, browse past daily archives, and share a crisp PNG score card with friends.',
    h1: 'Daily typing test',
    subtitle: 'One minute, one shared passage worldwide—resets daily at 00:00 UTC.',
    schemaType: 'WebApplication',
    breadcrumbs: [HOME_CRUMB, { name: 'Daily Typing Test', path: '/daily/' }],
    state: { track: 'daily' },
    guide: {
      heading: 'A fresh shared typing challenge every day',
      lead: 'Everyone gets the exact same 60-second prose passage each UTC day, making it effortless to compare WPM and accuracy with friends or track your daily streak.',
      highlights: [
        {
          title: 'Same passage worldwide',
          text: 'Share a challenge link or PNG trophy card so friends can race your exact daily text.'
        },
        {
          title: 'Daily streak & personal best',
          text: 'Track consecutive days completed and retry today’s passage to beat your daily best.'
        },
        {
          title: 'Full past archive',
          text: 'Open any previous date from the Past Daily Tests archive whenever you want extra runs.'
        }
      ],
      faqs: [
        {
          q: 'When does the Daily Typing Test reset?',
          a: 'A new shared passage unlocks every day at 00:00 UTC. The page shows the exact rollover time in your local timezone.'
        },
        {
          q: 'Is there a daily kart race too?',
          a: 'Yes! Try Type Rivals Daily Heat for a shared daily racing track with 25, 60, and 120 WPM pace ghosts.'
        }
      ],
      related: ['/rivals/daily-heat/', '/typing-test/1-minute/', '/progress/', '/rivals/']
    }
  },

  // ── 5. Progress & History Importer ─────────────────────────────────────────
  {
    path: '/progress/',
    app: 'practice',
    priority: '0.75',
    changefreq: 'monthly',
    title: 'Typing Progress & Monkeytype / TypeRacer History Importer | 200 WPM',
    description:
      'Track your typing WPM progress across tests, Daily runs, Performance, and Type Rivals. Import Monkeytype CSV or TypeRacer JSON history and back up everything locally.',
    h1: 'Typing progress & backups',
    subtitle: 'Unified local history, Monkeytype & TypeRacer import, and one-file JSON backups.',
    schemaType: 'WebApplication',
    breadcrumbs: [HOME_CRUMB, { name: 'Progress', path: '/progress/' }],
    state: { track: 'progress' },
    guide: {
      heading: 'All your typing history—owned by you, stored locally',
      lead: 'See trends across Typing Tests, Daily challenges, Adaptive Performance, and Type Rivals in one place, or import past results from Monkeytype and TypeRacer.',
      highlights: [
        {
          title: 'Monkeytype & TypeRacer import',
          text: 'Drop in Monkeytype CSV (pipe- or comma-delimited) or TypeRacer CSV/JSON exports to chart your full history.'
        },
        {
          title: 'One-click backup & restore',
          text: 'Export a single JSON backup of every test, lesson, and rival win to move across devices or browsers.'
        },
        {
          title: 'Zero accounts required',
          text: 'Your data stays in your browser storage—never locked behind a login wall.'
        }
      ],
      faqs: [
        {
          q: 'How do I import my Monkeytype results?',
          a: 'Export results.csv from Monkeytype Account Settings, then select it under Import in the Progress view—both pipe (|) and comma CSV files work automatically.'
        }
      ],
      related: ['/typing-test/1-minute/', '/daily/', '/performance/', '/privacy/']
    }
  },

  // ── 6. Type Rivals (Kart Typing Game) ──────────────────────────────────────
  {
    path: '/rivals/',
    app: 'rivals',
    priority: '0.95',
    changefreq: 'weekly',
    title: 'Type Rivals — Free Kart Typing Racing Game (12–200 WPM) | 200 WPM',
    description:
      'Race karts by typing in Type Rivals. Challenge 49 progressive rivals from 12 to 200 WPM across 4 divisions, share friend ghost links, and play Daily Heat—free in your browser.',
    h1: 'Type Rivals',
    subtitle: 'Challenge 49 progressive kart rivals from 12 to 200 WPM.',
    schemaType: 'VideoGame',
    breadcrumbs: [HOME_CRUMB, RIVALS_CRUMB],
    state: { rivalsMode: 'tour' },
    guide: {
      heading: 'About Type Rivals — 49 progressive typing duels',
      lead: 'Climb four coastal divisions—Sunbreak Coast (12–36 WPM), Vineyard Hills (42–78 WPM), Moonlight Marina (86–143 WPM), and Lighthouse Cup (150–200 WPM)—with sector splits, boost streaks, and friend ghost links.',
      highlights: [
        {
          title: 'Placement trial included',
          text: 'Already type 90+ WPM? Take the 30-second placement trial to jump straight near your true pace.'
        },
        {
          title: '4 clean words to boost',
          text: 'Type clean streaks without slips to charge kart boost, and use Backspace immediately to recover from errors.'
        },
        {
          title: 'Shareable ghost races',
          text: 'Every finished duel generates a replay ghost link so friends can race your exact lap.'
        }
      ],
      faqs: [
        {
          q: 'Do I need an account to save Type Rivals progress?',
          a: 'No—wins, clean gold medals, and best sector splits save automatically in your browser and can be backed up from the Progress page.'
        },
        {
          q: 'What happens when I make a typo in Type Rivals?',
          a: 'Your kart slows until you press Backspace to fix the slip, rewarding clean rhythm over sloppy mashing.'
        }
      ],
      related: [
        '/rivals/quick-race/',
        '/rivals/daily-heat/',
        '/typing-test/1-minute/',
        '/performance/transitions/'
      ]
    }
  },
  {
    path: '/rivals/quick-race/',
    app: 'rivals',
    priority: '0.85',
    changefreq: 'monthly',
    title: 'Type Rivals Quick Race — Custom WPM Typing Game | 200 WPM',
    description:
      'Play custom kart typing races in Quick Race mode. Choose Race, 30s Sprint, 60s Endurance, 45s Precision, or Weak Keys drill against 25–250 WPM pace ghosts.',
    h1: 'Type Rivals Quick Race',
    subtitle:
      'Jump into Race, Sprint, Endurance, Precision, or Weak Keys at any pace from 25 to 250 WPM.',
    schemaType: 'VideoGame',
    breadcrumbs: [HOME_CRUMB, RIVALS_CRUMB, { name: 'Quick Race', path: '/rivals/quick-race/' }],
    state: { rivalsMode: 'quick' },
    guide: {
      heading: 'Custom-pace kart racing & weak-key drills',
      lead: 'Pick your exact format and target speed (25 to 250 WPM) to race against three pace karts, chase your own personal-best ghost, or drill weak letter pairs on track.',
      highlights: [
        {
          title: 'Five arcade race modes',
          text: 'Switch freely between Finish-Line Race, 30s Sprint, 60s Endurance, 45s Precision, and 30s Weak Keys.'
        },
        {
          title: 'Custom 25–250 WPM ghosts',
          text: 'Set the pace target right at your edge and watch your personal-best ghost race beside you.'
        },
        {
          title: 'Post-race telemetry',
          text: 'Inspect 3-second pace graphs and weak letter pairs after every run.'
        }
      ],
      faqs: [
        {
          q: 'What is the difference between Rivals Tour and Quick Race?',
          a: 'Rivals Tour is a 49-opponent ladder from 12 to 200 WPM with unlockable progression; Quick Race lets you pick any mode and target WPM immediately.'
        }
      ],
      related: [
        '/rivals/',
        '/rivals/daily-heat/',
        '/performance/speed-bursts/',
        '/typing-test/30-seconds/'
      ]
    }
  },
  {
    path: '/rivals/daily-heat/',
    app: 'rivals',
    priority: '0.85',
    changefreq: 'daily',
    title: 'Type Rivals Daily Heat — Shared Daily Typing Race | 200 WPM',
    description:
      'Race today’s shared Daily Heat passage in Type Rivals against 25, 60, or 120 WPM pace ghosts. New track every day at 00:00 UTC with shareable score cards.',
    h1: 'Type Rivals Daily Heat',
    subtitle: 'Today’s shared kart race track with 25, 60, and 120 WPM pace ghosts.',
    schemaType: 'VideoGame',
    breadcrumbs: [HOME_CRUMB, RIVALS_CRUMB, { name: 'Daily Heat', path: '/rivals/daily-heat/' }],
    state: { rivalsMode: 'heat' },
    guide: {
      heading: 'One shared kart race track every day',
      lead: 'Daily Heat gives every player the same passage each UTC day so you can compare finish times, test yourself against 25 / 60 / 120 WPM ghosts, and share your run.',
      highlights: [
        {
          title: 'Three pace ghost tiers',
          text: 'Pick 25 WPM, 60 WPM, or 120 WPM as your on-track pace ghost—and retry as many times as you like.'
        },
        {
          title: 'Instant PNG score cards',
          text: 'Share a dark-track trophy card or challenge link right from the post-race debrief.'
        },
        {
          title: 'Pairs with the Daily Test',
          text: 'Want a pure 60-second prose test too? Run today’s Daily Typing Test next.'
        }
      ],
      faqs: [
        {
          q: 'When does Daily Heat reset?',
          a: 'Daily Heat switches to a brand-new shared passage every day at 00:00 UTC.'
        }
      ],
      related: ['/rivals/', '/rivals/quick-race/', '/daily/', '/progress/']
    }
  },

  // ── 7. Static Information Pages ────────────────────────────────────────────
  {
    path: '/about/',
    app: 'info',
    priority: '0.7',
    changefreq: 'monthly',
    title: 'About 200 WPM — Free Typing Speed Test, Touch Typing & Type Rivals',
    description:
      'Learn how 200 WPM works, how WPM and accuracy are measured, and how to use Foundations, Performance, Daily Test, and Type Rivals.',
    h1: 'About 200 WPM',
    schemaType: 'AboutPage',
    breadcrumbs: [HOME_CRUMB, { name: 'About', path: '/about/' }]
  },
  {
    path: '/changelog/',
    app: 'info',
    priority: '0.6',
    changefreq: 'weekly',
    title: 'Changelog — What’s New on 200 WPM',
    description:
      'Release notes and recent updates across Typing Tests, Foundations (QWERTY, Colemak, Dvorak), Performance, Daily Test, and Type Rivals.',
    h1: 'Changelog',
    schemaType: 'WebPage',
    breadcrumbs: [HOME_CRUMB, { name: 'Changelog', path: '/changelog/' }]
  },
  {
    path: '/privacy/',
    app: 'info',
    priority: '0.3',
    changefreq: 'yearly',
    title: 'Privacy Policy | 200 WPM',
    description:
      'How 200 WPM handles your local browser storage, backups, and privacy—no accounts required.',
    h1: 'Privacy Policy',
    schemaType: 'WebPage',
    breadcrumbs: [HOME_CRUMB, { name: 'Privacy', path: '/privacy/' }]
  },
  {
    path: '/feedback/',
    app: 'info',
    priority: '0.3',
    changefreq: 'yearly',
    title: 'Feedback & Bug Reports | 200 WPM',
    description: 'Send feedback, feature requests, or bug reports for 200 WPM and Type Rivals.',
    h1: 'Feedback',
    schemaType: 'ContactPage',
    breadcrumbs: [HOME_CRUMB, { name: 'Feedback', path: '/feedback/' }]
  }
];

const BY_PATH = new Map(ROUTES.map(route => [route.path, route]));

export function normalizePath(pathname = '/') {
  if (!pathname || pathname === '/') return '/';
  let clean = String(pathname).split(/[?#]/)[0].trim();
  if (!clean.startsWith('/')) clean = '/' + clean;
  clean = clean.replace(/\/index\.html$/i, '/');
  clean = clean.replace(/\/{2,}/g, '/');
  if (!clean.endsWith('/')) clean += '/';
  return clean.toLowerCase();
}

export function routeByPath(pathname) {
  return BY_PATH.get(normalizePath(pathname)) ?? null;
}

const CODE_SLUG_BY_KEY = {
  js: 'javascript',
  ts: 'typescript',
  py: 'python',
  rust: 'rust',
  go: 'go',
  cpp: 'cpp',
  sql: 'sql',
  html: 'html'
};

const LANG_SLUG_BY_CODE = {
  es: 'spanish',
  fr: 'french',
  de: 'german',
  pt: 'portuguese',
  it: 'italian'
};

const DURATION_PATH_BY_SECONDS = {
  15: '/typing-test/15-seconds/',
  30: '/typing-test/30-seconds/',
  60: '/typing-test/1-minute/',
  120: '/typing-test/2-minutes/'
};

const EXERCISE_PATH_BY_KEY = {
  baseline: '/performance/',
  patterns: '/performance/transitions/',
  bursts: '/performance/speed-bursts/',
  precision: '/performance/accuracy/',
  rhythm: '/performance/rhythm/',
  endurance: '/performance/endurance/',
  review: '/performance/'
};

export function pathForTestConfig(config, currentPath = '/') {
  if (!config) return '/';
  const norm = normalizePath(currentPath);
  if (config.mode === 'code') {
    const slug = CODE_SLUG_BY_KEY[config.code];
    if (norm === '/typing-test/code/' && config.code === 'js') return '/typing-test/code/';
    return slug ? `/typing-test/code/${slug}/` : '/typing-test/code/';
  }
  if (config.mode === 'words') return '/typing-test/words/';
  if (config.mode === 'quote') return '/typing-test/quotes/';
  if (config.mode === 'numbers') return '/typing-test/numbers/';
  if (config.mode === 'custom') return '/typing-test/custom/';
  if (config.mode === 'zen') return '/typing-test/zen/';
  if (config.mode === 'time') {
    if (config.language && config.language !== 'en' && LANG_SLUG_BY_CODE[config.language]) {
      return `/typing-test/${LANG_SLUG_BY_CODE[config.language]}/`;
    }
    if (config.seconds === 30 && norm === '/') return '/';
    return DURATION_PATH_BY_SECONDS[config.seconds] ?? '/';
  }
  return '/';
}

export function pathForFoundationsLayout(layout) {
  if (layout === 'colemak') return '/foundations/colemak/';
  if (layout === 'dvorak') return '/foundations/dvorak/';
  return '/foundations/';
}

export function pathForPerformanceState({ exercise = 'baseline', layout = 'qwerty' } = {}) {
  if (layout === 'colemak' && exercise === 'baseline') return '/performance/colemak/';
  if (layout === 'dvorak' && exercise === 'baseline') return '/performance/dvorak/';
  return EXERCISE_PATH_BY_KEY[exercise] ?? '/performance/';
}

export function pathForRivalsMode(mode) {
  if (mode === 'quick' || mode === 'arcade') return '/rivals/quick-race/';
  if (mode === 'heat') return '/rivals/daily-heat/';
  return '/rivals/';
}

export function renderSeoGuideHtml(route) {
  if (!route?.guide) return '';
  const { heading, lead, highlights = [], faqs = [], related = [] } = route.guide;
  const cards = highlights
    .map(
      item =>
        `<div class="seo-guide-card"><h3>${escapeHtml(item.title)}</h3><p>${escapeHtml(item.text)}</p></div>`
    )
    .join('');
  const faqHtml = faqs.length
    ? `<div class="seo-guide-faqs">${faqs
        .map(
          f => `<details><summary>${escapeHtml(f.q)}</summary><p>${escapeHtml(f.a)}</p></details>`
        )
        .join('')}</div>`
    : '';
  const relatedLinks = related
    .map(path => BY_PATH.get(path))
    .filter(Boolean)
    .map(
      target =>
        `<a href="${target.path}">${escapeHtml(target.breadcrumbs.at(-1)?.name || target.h1)}</a>`
    )
    .join('');
  const relatedHtml = relatedLinks
    ? `<nav class="seo-guide-related" aria-label="Related typing practice"><span>Related</span>${relatedLinks}</nav>`
    : '';
  return (
    `<section id="page-seo-guide" class="seo-guide" aria-labelledby="seo-guide-heading">` +
    `<div class="seo-guide-head"><h2 id="seo-guide-heading">${escapeHtml(heading)}</h2><p>${escapeHtml(lead)}</p></div>` +
    (cards ? `<div class="seo-guide-grid">${cards}</div>` : '') +
    faqHtml +
    relatedHtml +
    `</section>`
  );
}
