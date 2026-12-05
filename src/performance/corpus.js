// Original text families. Assessment predicates are never used in practice
// passages; sentence IDs remain stable so recently seen assessment text can be avoided.
const families = [
  [
    'work',
    [
      'The analyst',
      'The editor',
      'The coordinator',
      'The researcher',
      'The project manager',
      'The consultant'
    ],
    [
      'reviewed the latest schedule',
      'organized the notes into sections',
      'prepared a short summary',
      'checked the figures carefully'
    ],
    [
      'compared the two proposals',
      'resolved a question about the budget',
      'outlined the next stage of work',
      'documented the reasons for the decision'
    ],
    [
      'before the meeting',
      'during the afternoon',
      'after a brief discussion',
      'at the end of the week'
    ]
  ],
  [
    'travel',
    [
      'The traveler',
      'The visitor',
      'The guide',
      'The passenger',
      'The photographer',
      'The student'
    ],
    [
      'followed the path toward the river',
      'checked the route on a paper map',
      'stopped beside the old station',
      'looked for a quieter place to sit'
    ],
    [
      'discovered a small courtyard',
      'noticed a different route through the town',
      'asked for directions to the museum',
      'found a sheltered spot near the entrance'
    ],
    [
      'early that morning',
      'before the rain arrived',
      'on the way to the hotel',
      'after a long walk'
    ]
  ],
  [
    'science',
    [
      'The technician',
      'The investigator',
      'The laboratory assistant',
      'The engineer',
      'The specialist',
      'The observer'
    ],
    [
      'recorded the temperature at regular intervals',
      'inspected the equipment for visible damage',
      'repeated the measurement with fresh materials',
      'arranged the samples in a clear order'
    ],
    [
      'identified an unexpected change in the results',
      'compared the readings with an independent sample',
      'described a possible source of uncertainty',
      'tested the procedure under different conditions'
    ],
    [
      'before starting the experiment',
      'after checking the instructions',
      'during the final inspection',
      'with particular attention to detail'
    ]
  ],
  [
    'home',
    [
      'The homeowner',
      'The neighbor',
      'The carpenter',
      'The designer',
      'The decorator',
      'The resident'
    ],
    [
      'moved the furniture away from the window',
      'measured the space beside the doorway',
      'sorted the tools into separate boxes',
      'cleared a place on the kitchen table'
    ],
    [
      'repaired the loose handle on the cabinet',
      'discovered an unused shelf above the stairs',
      'chose a brighter color for the room',
      'sketched a practical arrangement for the shelves'
    ],
    [
      'before lunch',
      'on a quiet weekend',
      'after finishing the other tasks',
      'while there was still daylight'
    ]
  ],
  [
    'learning',
    ['The learner', 'The tutor', 'The instructor', 'The graduate', 'The teacher', 'The apprentice'],
    [
      'read the explanation one more time',
      'worked through a familiar example',
      'wrote down the most useful details',
      'asked a question about the method'
    ],
    [
      'connected the new idea to an earlier lesson',
      'explained the reasoning in different words',
      'noticed an assumption in the original example',
      'applied the method to an unfamiliar problem'
    ],
    [
      'during the lesson',
      'after a short break',
      'with a notebook close by',
      'before moving to the next chapter'
    ]
  ],
  [
    'nature',
    [
      'The walker',
      'The naturalist',
      'The gardener',
      'The ranger',
      'The birdwatcher',
      'The volunteer'
    ],
    [
      'examined the leaves beside the stream',
      'watched the birds gathering in the trees',
      'followed the trail along the edge of the field',
      'collected fallen branches from the path'
    ],
    [
      'spotted a narrow opening between the rocks',
      'noticed new shoots beneath the fallen leaves',
      'heard a distant call from the wooded hillside',
      'discovered a patch of flowers near the water'
    ],
    [
      'in the early sunlight',
      'after the weather improved',
      'during a slow walk',
      'before returning to the main road'
    ]
  ],
  [
    'making',
    ['The artist', 'The maker', 'The craftsperson', 'The builder', 'The sculptor', 'The student'],
    [
      'arranged the materials across the workbench',
      'checked the proportions from several angles',
      'made a small adjustment to the surface',
      'set the unfinished piece aside'
    ],
    [
      'changed the shape of the supporting frame',
      'found a simpler way to join the sections',
      'added a detail that balanced the composition',
      'compared the finished piece with the original sketch'
    ],
    [
      'after considering the alternatives',
      'near the end of the session',
      'before putting the tools away',
      'under a bright overhead light'
    ]
  ],
  [
    'community',
    [
      'The organizer',
      'The librarian',
      'The host',
      'The volunteer',
      'The committee member',
      'The coordinator'
    ],
    [
      'prepared the room for the visitors',
      'checked the list of available materials',
      'placed clear instructions near the entrance',
      'welcomed the first group of participants'
    ],
    [
      'rearranged the seating to make more space',
      'answered a question about the afternoon program',
      'introduced two people with similar interests',
      'found an effective way to explain the changes'
    ],
    [
      'before the event began',
      'during a quieter moment',
      'after speaking with the team',
      'with help from a colleague'
    ]
  ],
  [
    'writing',
    [
      'The writer',
      'The reviewer',
      'The journalist',
      'The author',
      'The correspondent',
      'The editor'
    ],
    [
      'read the first paragraph aloud',
      'removed an unnecessary phrase',
      'checked the order of the main points',
      'compared the draft with the notes'
    ],
    [
      'rewrote the opening to clarify the subject',
      'noticed a contradiction in the final section',
      'added an example that supported the argument',
      'replaced a vague description with a precise detail'
    ],
    [
      'before sending the document',
      'after returning to the desk',
      'during the second revision',
      'with the intended reader in mind'
    ]
  ],
  [
    'technology',
    [
      'The developer',
      'The tester',
      'The administrator',
      'The engineer',
      'The maintainer',
      'The designer'
    ],
    [
      'checked the configuration against the documentation',
      'examined the output from the latest run',
      'reproduced the issue with a smaller example',
      'saved a copy of the working version'
    ],
    [
      'traced the unexpected result to an earlier change',
      'verified the behavior under a different configuration',
      'improved the explanation beside the relevant control',
      'measured the effect of the adjustment independently'
    ],
    [
      'before sharing the update',
      'after reviewing the recent changes',
      'during a careful investigation',
      'on a separate test system'
    ]
  ],
  [
    'food',
    ['The cook', 'The baker', 'The host', 'The chef', 'The apprentice', 'The assistant'],
    [
      'arranged the ingredients in separate bowls',
      'checked the instructions before beginning',
      'cleared the surface beside the sink',
      'waited for the mixture to cool'
    ],
    [
      'adjusted the seasoning after a careful taste',
      'divided the dough into equal portions',
      'placed the finished dish beside the warm plates',
      'noticed a difference in the texture of the mixture'
    ],
    [
      'before the guests arrived',
      'during the final preparation',
      'after washing the utensils',
      'with enough time to work carefully'
    ]
  ],
  [
    'music',
    [
      'The musician',
      'The pianist',
      'The violinist',
      'The performer',
      'The conductor',
      'The student'
    ],
    [
      'practiced the opening at a comfortable pace',
      'listened closely to the recorded passage',
      'marked a difficult section in the score',
      'repeated the phrase with less effort'
    ],
    [
      'adjusted the timing between the two phrases',
      'recognized a recurring pattern in the melody',
      'maintained a steady rhythm through the unfamiliar section',
      'found a clearer interpretation of the final passage'
    ],
    [
      'after a few minutes of preparation',
      'during a focused practice session',
      'before the rehearsal began',
      'in the quieter part of the afternoon'
    ]
  ],
  [
    'planning',
    [
      'The planner',
      'The assistant',
      'The researcher',
      'The coordinator',
      'The manager',
      'The adviser'
    ],
    [
      'listed the tasks in a sensible order',
      'checked which materials were already available',
      'estimated the time needed for each stage',
      'discussed the main constraints with the group'
    ],
    [
      'identified a dependency that could affect the schedule',
      'reserved extra time for an uncertain step',
      'proposed a smaller first version of the plan',
      'found an alternative that required fewer resources'
    ],
    [
      'before making a commitment',
      'after gathering the relevant information',
      'during a short planning session',
      'with the deadline in view'
    ]
  ],
  [
    'observation',
    [
      'The visitor',
      'The historian',
      'The curator',
      'The student',
      'The archivist',
      'The researcher'
    ],
    [
      'studied the photograph beside the window',
      'read the description beneath the display',
      'compared the dates in the two documents',
      'examined the markings on the wooden frame'
    ],
    [
      'recognized a detail that connected the separate accounts',
      'found a reference to an earlier version of the design',
      'noticed a small difference between the original and the copy',
      'asked how the object had been used'
    ],
    [
      'during the visit',
      'after taking a few notes',
      'before moving to the next room',
      'with permission from the staff'
    ]
  ],
  [
    'commerce',
    [
      'The shopkeeper',
      'The customer',
      'The supplier',
      'The buyer',
      'The assistant',
      'The distributor'
    ],
    [
      'checked the quantities on the order',
      'compared the available sizes',
      'reviewed the description of the product',
      'made a note of the delivery date'
    ],
    [
      'requested a clearer estimate of the total cost',
      'found an alternative that met the requirements',
      'confirmed that the replacement would arrive in time',
      'noticed a discrepancy between the package and the receipt'
    ],
    [
      'before completing the purchase',
      'after discussing the available options',
      'during the morning',
      'with the relevant documents nearby'
    ]
  ],
  [
    'everyday',
    ['The commuter', 'The parent', 'The neighbor', 'The visitor', 'The resident', 'The passenger'],
    [
      'put the keys beside the front door',
      'checked the time before leaving',
      'packed the remaining items into a bag',
      'looked through the messages on the table'
    ],
    [
      'remembered a detail from an earlier conversation',
      'found the missing note beneath the newspaper',
      'changed the plan after hearing the latest news',
      'left a clear message for the next person'
    ],
    [
      'before heading outside',
      'after finishing a cup of tea',
      'during a quiet moment',
      'while waiting for the rain to stop'
    ]
  ]
];
export const corpus = { practice: [], assessment: [] };
for (const [topic, subjects, practice, assessment, settings] of families)
  for (const [pool, actions] of [
    ['practice', practice],
    ['assessment', assessment]
  ]) {
    for (let s = 0; s < subjects.length; s++)
      for (let a = 0; a < actions.length; a++)
        for (let c = 0; c < settings.length; c++) {
          corpus[pool].push({
            id: `${pool}-${topic}-${s}-${a}-${c}`,
            topic,
            text: `${subjects[s]} ${actions[a]} ${settings[c]}.`
          });
        }
  }
export function hashText(text) {
  let hash = 2166136261;
  for (const char of text) {
    hash ^= char.charCodeAt(0);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(36);
}
export function mixedSentence(item, index) {
  const amount = 12 + ((index * 17) % 840),
    date = `${1 + (index % 28)}/${1 + (index % 12)}`;
  const additions = [
    ` The reference number is ${amount}.`,
    ` "Check ${amount} units," the note said.`,
    ` The update is due on ${date}, at ${9 + (index % 8)}:30.`,
    ` Status: complete; total: $${amount}.`
  ];
  return item.text + additions[index % additions.length];
}
