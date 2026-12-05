// tour.js — the Type Rivals rival ladder.
//
// Owns the rival roster (the original ladder plus guest drivers), unlock
// progression, legacy tour-state migration and the fallback radio lines.
// game.js drives races against the ladder this module defines.
import { hasPair, weakest } from './engine.js';
import { guestDrivers } from './guest-drivers.js';
import { divisions } from './racecraft.js';

export const PIT_SECONDS = 15;

const roster = [
  [
    'rook',
    'Rook',
    12,
    '#f8946a',
    0.44,
    'Find your rhythm',
    'hold the wheel and look ahead keep the kart on the road take each word in turn and head for the flag',
    'First lap? Good. I can finally show off at twelve words a minute.',
    'Last one to the harbor buys lunch.',
    'I’d wave, but I’m busy winning.',
    'Okay. You can stay.',
    'Four clean words? So you were paying attention.',
    'Hands light. Eyes up. Keep that rhythm.',
    'There’s the harbor. No letting up now.',
    'You got me. My sandwich was definitely distracting.'
  ],
  [
    'pip',
    'Pip',
    20,
    '#ffc185',
    0.18,
    'Link short words',
    'we can see the sea from the road as we turn by the wall keep your pace through each short word leave room at the bend and race for the line',
    'Hi! I put racing stripes on my lunch box, too.',
    'Ready? I am. Mostly!',
    'Wait, I’m leading? Someone take a picture!',
    'Whoa! Did you find the fast pedal?',
    'That streak was so neat I almost clapped.',
    'Short words are stepping stones. Skip right along.',
    'I can see the flag! Did you see it too?',
    'That was brilliant. Can we go again?'
  ],
  [
    'tess',
    'Tess',
    30,
    '#91ead7',
    -0.16,
    'Keep your flow',
    'leave the harbor behind and follow the road through the green hills the track gets narrow near the top but a clean line will carry you all the way down to the flags',
    'Small moves, clean timing. Let’s see your line.',
    'I’ll be on your bumper by the hill.',
    'I found a little space. Now I’m keeping it.',
    'Nice timing. I felt you coming.',
    'Clean streak. That’s how you make space.',
    'The green hill is the easy part. Keep your hands loose.',
    'The last ten words count just as much.',
    'Good line. You made it look easy.'
  ],
  [
    'mira',
    'Mira',
    42,
    '#a9de99',
    0.04,
    'Capitals and commas',
    'The pit lane opens at dawn. Mira checks the tires, resets the timer, and sends the crew to the wall. She listens for the bell, then rolls out past the flags and into the first bend.',
    'I built this kart on a Tuesday. Tuesday was good to me.',
    'Steady through the bends, now.',
    'Same pace. Same grip. See you at the flag.',
    'Your rhythm held through that corner. Nice.',
    'That streak sounds like a well-tuned motor.',
    'Settle into the next sentence.',
    'No last-minute adjustments. Trust the setup.',
    'Well driven. I owe your kart a tune-up.'
  ],
  [
    'kito',
    'Kito',
    55,
    '#9bc7ff',
    -0.28,
    'Numbers in sentences',
    'At marker 7, the road climbs above the bay. The crew has 12 radios, 3 spare tires, and one chance to reset the clock. At 09:15, a blue flag goes up by the wall. The next driver takes the inside lane and stays there until the bridge.',
    'My notes predict a win for me. I leave room for bad data.',
    'Timing starts when your first key lands.',
    'I’m on the projected line. Are you?',
    'Unexpected pass. Updating my notes.',
    'Four clean words. That explains the acceleration.',
    'Read the numbers in groups. Then type them.',
    'Your last split is the one I want to see.',
    'The data is quite clear. You won.'
  ],
  [
    'nash',
    'Nash',
    70,
    '#ffa5ba',
    0.31,
    'Recover after a slip',
    'The wind picked up as the race crossed the cliff road. Nash held the wheel, watched the flag on the wall, and waited for the gust to pass. A loose banner snapped above the stand. Down in the bay, a small boat turned away from the rocks and headed for open water.',
    'I brought big tires and a bigger sandwich.',
    'Stay on my wheel if you can.',
    'Hear those tires? That’s me getting away.',
    'Ha! You just took a bite out of that lead.',
    'Good streak. That was all grip.',
    'One slip? Fix it and get back to work.',
    'I’m saving the last bite for after the flag.',
    'Fine. I’ll split the sandwich with you.'
  ],
  [
    'ion',
    'Ion',
    86,
    '#c1adeb',
    -0.46,
    'Hold pace late',
    'The crew went quiet when the road left the sun and dropped into the shade. Ion watched the gap through the first two bends, then began to close it. At the bridge, he put one tire on the white line. The harbor was in sight, but there was still enough road for one last change of lead.',
    'I’ll be interested when we get to the last turn.',
    'Take the first bend. I’ll take the last.',
    'Oh. Was that the lead?',
    'That was supposed to be my comeback.',
    'Useful streak. I may have to pay attention.',
    'Still with me? The second half is where I start.',
    'You didn’t think I’d coast home, did you?',
    'Fine. That was interesting.'
  ],
  [
    'zia',
    'Zia',
    105,
    '#ffa2e2',
    0.25,
    'Keep punctuation in rhythm',
    'The announcer called, "Three karts at the wall!" Zia could hear the crowd above the engine. She glanced once at the sign marked TURN 4, then looked through the bend. There was no time to count the banners: red, white, pink, and gold flew past in a blur. At the next split, she was two tenths clear.',
    'You heard the crowd, right? Tell them I said hello.',
    'Let’s give them something to cheer about!',
    'I can hear them from up here in first!',
    'Even I’d cheer for that pass.',
    'That clean streak deserves a replay.',
    'Quotes and commas. Same beat as the rest.',
    'The loudest corner is the one that’s coming.',
    'That was a show. Take your bow.'
  ],
  [
    'vale',
    'Vale',
    125,
    '#aac4ec',
    -0.22,
    'Sustain longer phrases',
    'From the top of the seawall, the circuit looked unreasonably simple: a straight line down to the wharf, a sweeping turn beneath the old signal tower, and a final climb toward the lighthouse. At racing speed the details returned. The shadows hid the edges, the breeze carried grit across the road, and there was still one awkward corner between the drivers and the finish.',
    'I’ve walked this circuit enough to know where it lies.',
    'A gentle launch is still a launch.',
    'The road gets quieter when you’re ahead.',
    'Well judged. You made that look inevitable.',
    'That was precise. Save some of it for the climb.',
    'Long sentence. Find the spaces and breathe.',
    'Here comes the corner the map never explains.',
    'You earned the quiet on that last stretch.'
  ],
  [
    'sol',
    'Sol',
    150,
    '#ffe49a',
    0.08,
    'Stay smooth for a full lap',
    'Sol kept an old paper map in the kart, folded along the same two lines for twenty seasons. The route had changed since then: more houses around the marina, a widened bridge, and a new turn just past the lighthouse. The important parts were still there. You could feel the wind ease before the climb, see the gulls lift when the tide came in, and hear the grandstand long before you could see the finish.',
    'I’ve been racing this road longer than it’s been paved.',
    'First rule: enjoy the lap. Second rule: win it.',
    'These old hands can still find a line.',
    'That pass was worth the entry fee.',
    'Four tidy words. Never goes out of style.',
    'The road takes its time here. So can your hands.',
    'Listen for the stands. You’re nearly home.',
    'Twenty seasons and I still like a good race.'
  ],
  [
    'echo',
    'Echo',
    175,
    '#a2f3ef',
    -0.32,
    'Control fast transitions',
    'Echo watched the lights reflect off the wet retaining wall. No two laps sounded quite the same: the gears rattled under the arch, the tires whispered on dry stone, and the crowd rose just as the road opened toward the water. The trick was to pick out the notes that mattered. A change in pitch at the crest meant the wheels were light. A sudden hush meant the next corner was waiting. At the last split, the sound of a rival engine was close enough to feel through the seat.',
    'I race by sound. Your keys are already giving you away.',
    'Find a tempo. I’ll find my own.',
    'I can hear a gap opening.',
    'That pass had a nice beat.',
    'There it is. Four words on tempo.',
    'Hear that change at the crest? Stay loose.',
    'Last split. Listen for my engine.',
    'Your rhythm held. Mine didn’t. Good race.'
  ],
  [
    'astra',
    'Astra',
    200,
    '#ffd2da',
    -0.24,
    'Beat a 200 WPM race pace',
    'At 06:40, the harbor was almost silent. The fishing boats had already left, and the east grandstand was still filling up. Astra rolled to the line, checked the mirrors, and waited for the last green light. On a clear day, the circuit offered a view all the way from the old bridge to the white cliffs beyond the bay. Today, there was time to notice only a narrow strip of asphalt, a row of flags, and the shadow of a rival kart. Through the final turn, she kept her hands still and let the road open in front of her. The whole coast seemed to lean toward the finish.',
    'Two hundred. Same road, same clock. Show me your line.',
    'I’ll see you at the last marker.',
    'You’ll need a clean finish to close this.',
    'You found the gap. Now hold it.',
    'Clean and fast. Keep both.',
    'One line at a time. You know the road.',
    'I’m right here. Race all the way to the flag.',
    'That’s a champion’s lap. You beat the whole tour.'
  ]
];

const originals = roster.map(
  (
    [
      id,
      name,
      pace,
      color,
      burst,
      skill,
      passage,
      duel,
      launch,
      ahead,
      passed,
      boost,
      half,
      stretch,
      cleared
    ],
    course
  ) => ({
    id,
    name,
    pace,
    color,
    burst,
    skill,
    course,
    words: passage.split(' '),
    portrait: id === 'rook' ? './assets/rook-portrait.webp' : './assets/rivals/' + id + '.webp',
    lines: { duel, launch, ahead, passed, boost, half, stretch, cleared }
  })
);

// Course numbers are permanent because shared replays carry that number.
const extra = [
  [
    'jun',
    'Jun',
    36,
    '#ffc39d',
    0.13,
    'Build a steady cadence',
    'keep left of the wall until the road opens up then let the kart roll past the old gate and follow the line to the bridge the last turn comes sooner than it looks',
    'Take it one clean word at a time.',
    'I found a little daylight.',
    'There you go. Your pace held.'
  ],
  [
    'remy',
    'Remy',
    49,
    '#9bc6e2',
    -0.14,
    'Hold speed through commas',
    'The wall runs close to the track, then it ends at the bridge. Remy waits for the lane to open, lets the front tires settle, and makes one quiet move down the inside.',
    'The inside line is yours if you can keep it.',
    'That was a tidy pass. I kept it simple.',
    'Good hands through that bend.'
  ],
  [
    'otto',
    'Otto',
    63,
    '#f4d388',
    0.18,
    'Read numbers in groups',
    'At 07:30 the flag went up at marker 9. Otto checked the 3 tires stacked by the booth, waved the crew clear, and headed up the road. The board at the bridge read 24, then 23, then 22.',
    'I counted the markers. Can you keep up with them?',
    'There goes another marker. Still in front.',
    'You read that last board quick.'
  ],
  [
    'ines',
    'Ines',
    78,
    '#d5b1ed',
    -0.26,
    'Recover and regain rhythm',
    'The road narrowed after the first flag. Ines gave the curb a little room, found the middle of the lane, and kept the wheel still. The corner was gone before she had time to think about the one before it.',
    'A slip is over as soon as you fix it.',
    'I was waiting to see who settled first.',
    'You got your rhythm back fast.'
  ],
  [
    'wren',
    'Wren',
    93,
    '#afd0f5',
    0.02,
    'Stay close through long words',
    'Wren stood under the awning until the first race was called. Across the road, the old lighthouse flashed once through the mist. By the time she reached the grid, the light was clear and the flags were moving again.',
    'I’ll keep it steady. Come find me.',
    'Same throttle all the way through.',
    'You stayed smooth right through the long words.'
  ],
  [
    'kenji',
    'Kenji',
    99,
    '#ffb195',
    0.27,
    'Read the next phrase',
    'Kenji knew the first bend by the color of the stone. The pale blocks came just before the turn, and the dark ones lined the exit. He kept his eyes farther down the road as the wheels crossed the seam.',
    'The best place to look is one move ahead.',
    'I saw that turn before you did.',
    'That pass started a whole corner ago.'
  ],
  [
    'milo',
    'Milo',
    112,
    '#afdcff',
    -0.2,
    'Keep punctuation in tempo',
    'The marshal leaned out of the booth and called, "Hold at junction 6." Milo counted the gaps between the flags. One was shorter than the rest: a narrow strip of road that led straight toward the seawall.',
    'Those quotes are just another set of keys.',
    'I picked up a little speed through the junction.',
    'You barely slowed through the punctuation.'
  ],
  [
    'alba',
    'Alba',
    118,
    '#bcd99a',
    0.24,
    'Stay accurate while accelerating',
    'Alba waited for the signal, then took the line past the old orchard. The road rose in three short steps before rolling into the shade. Along the edge, the crew had left three spare radios, two flags, and a folded paper map.',
    'You can go quick and still keep it clean.',
    'Took me half a lap to find that little gap.',
    'Clean all the way through. Nicely done.'
  ],
  [
    'nora',
    'Nora',
    131,
    '#f5d7b2',
    -0.18,
    'Sustain a full phrase',
    'The water was calm on the far side of the seawall, though the grass above it leaned hard in the wind. Nora picked out a white post by the shoulder, held her position past the bend, and waited for the road to widen under the signal bridge.',
    'A long sentence has room to breathe.',
    'The bridge is where I found my time.',
    'You held every word down the straight.'
  ],
  [
    'fin',
    'Fin',
    137,
    '#f4a8a3',
    0.12,
    'Carry pace through corrections',
    'Fin saw the crew move to the rail as the karts approached the marina. Their jackets stood out against the pale stone, then vanished behind the coiled lines by the dock. There was still one corner to run before the road opened into the final straight.',
    'One mistake doesn’t get the whole lap.',
    'I caught you looking at the last corner.',
    'You recovered before I could make it count.'
  ],
  [
    'linh',
    'Linh',
    143,
    '#9ee4dc',
    -0.12,
    'Switch cleanly between patterns',
    'At the far end of the marina, a painted sign warned that the turn came in 20 meters. Linh kept her eyes on the next marker, counted the colors on the rail, and chose a line that left space for a late pass. The road was still damp under the bridge.',
    'The next group of words is already there.',
    'I’ve still got a little room on this line.',
    'You kept your rhythm while everything changed.'
  ],
  [
    'tariq',
    'Tariq',
    155,
    '#e8a9af',
    0.05,
    'Build endurance at speed',
    'The harbor crew dragged two spare tires out of the shed and rolled them down to the rail. Tariq read the board, checked the flags, and looked along the strip of sunlight that marked the exit.',
    'The middle of this lap is the real race.',
    'The lead took a whole lap to build.',
    'You were still quick when it mattered.'
  ],
  [
    'rosa',
    'Rosa',
    160,
    '#ffc69d',
    0.21,
    'Follow the next clause',
    'Rosa knew the harbor by the color of its roofs. The red ones faced the bay, the white ones threw the light back at the road, and the slate roof above the gate was visible only from the inside lane.',
    'Look past the comma. The rest is waiting.',
    'I opened a gap on the way out.',
    'That was a full lap of good decisions.'
  ],
  [
    'dax',
    'Dax',
    165,
    '#b9dcaa',
    -0.16,
    'Prevent late-race fade',
    'Dax ran the first half with the tires cool, then started to use the whole road. A cloud moved over the cliffs and the air changed in an instant. The kart felt lighter at the crest, exactly where the crew said it would.',
    'The last ten words tell me how you raced.',
    'I’ve been saving this since the bridge.',
    'You still had speed at the very end.'
  ],
  [
    'mina',
    'Mina',
    170,
    '#ffcbd5',
    0.13,
    'Keep rhythm through dense text',
    'Rain darkened the stone wall in patches, making the pale flags stand out above the lane. Mina could see the next two turns from the top of the hill, though the shorter path disappeared into the shadow of the bridge.',
    'Every phrase has its own little rhythm.',
    'The dense bit is where I picked that up.',
    'You kept the rhythm through the mess.'
  ],
  [
    'bram',
    'Bram',
    179,
    '#bebaff',
    0.08,
    'Hold speed under pressure',
    'Bram let the kart drift half a tire toward the outer line, then brought it back before the change in surface. The crowd moved as one when the leaders came into view, and the shadow of the grandstand stretched halfway across the road.',
    'A little pressure can be useful.',
    'There was room, so I took it.',
    'You kept your head when the gap closed.'
  ],
  [
    'sana',
    'Sana',
    183,
    '#a9caff',
    -0.15,
    'Read ahead at top speed',
    'From the top of the rise, Sana could make out the marker at the far bend, the rail beside the steps, and a flashing light above the exit. She looked past the nearest corner and moved the kart only once.',
    'Look where you’re going to type next.',
    'I left myself room for that pass.',
    'I could tell you were reading ahead.'
  ],
  [
    'nico',
    'Nico',
    187,
    '#f1d99d',
    0.1,
    'Keep your clean-word streak',
    'Nico passed a long row of windows in the old stone building. Each one flashed briefly as the sun touched the glass, then the light disappeared and the road fell into shadow. The next flag was already swinging in the wind.',
    'Protect your rhythm through the bright bits.',
    'One good streak buys a lot of road.',
    'You put the whole lap together.'
  ],
  [
    'zora',
    'Zora',
    191,
    '#e2b5e7',
    -0.22,
    'Finish at full rhythm',
    'A banner pulled loose from the far rail just as Zora came through the bend. It snapped once, fluttered down, and caught against a post. The track marshal lifted the flag, and the crowd leaned out over the barrier.',
    'We’ll see what you’ve got in the last sector.',
    'I had a late move ready for you.',
    'You finished as quick as you started.'
  ],
  [
    'arun',
    'Arun',
    194,
    '#a4ebdf',
    0.11,
    'Make small clean gains',
    'The timing board showed four names separated by less than a second. Arun took a breath, drew a short line on the paper map, and looked up as the next kart went past the booth. Every small correction would show up on the clock.',
    'A fraction of a second is plenty.',
    'Half a word was all I needed there.',
    'That was a small gap and a clean win.'
  ],
  [
    'sera',
    'Sera',
    197,
    '#ffcedd',
    -0.12,
    'Keep a championship pace',
    'The sky was turning red beyond the lighthouse when Sera rolled through the gate. The crew had already folded the first flags, but the last two were still hanging over the road. The run to the harbor was empty and quiet.',
    'Three more words a minute is a whole race up here.',
    'I found something left in the last turn.',
    'That lap will give Astra something to think about.'
  ]
];

const marinaFinish =
  'A section of the road lay in shadow, with white paint shining along the inside edge. The front wheels crossed the line as the next flag rose by the rail. Beyond the last house, the stands came into view and the sound from the harbor faded into the noise of the engines.';
const cupFinish =
  'At the far end of the bridge, the road climbed back into the light. The crew on the wall held up a board with the next split, then stepped aside as the karts drew level. It was still possible to carry a little more speed through the final bend, provided the tires stayed on the dark part of the surface and the wheel stayed quiet. In the last few seconds the white line filled the windscreen, and the tower clock was the only thing still moving above the crowd.';

const expanded = extra.map(
  ([id, name, pace, color, burst, skill, passage, duel, ahead, cleared], index) => ({
    id,
    name,
    pace,
    color,
    burst,
    skill,
    course: originals.length + index,
    words: (
      passage + (pace >= 150 ? ' ' + cupFinish : pace >= 105 ? ' ' + marinaFinish : '')
    ).split(' '),
    portrait: './assets/rivals/' + id + '.webp',
    lines: {
      duel,
      launch: 'See you on the other side of the first turn.',
      ahead,
      passed: 'Good move. I’m still with you.',
      half: skill + '. There’s still road left.',
      cleared
    }
  })
);

export const originalRivalCount = originals.length;
// Original race text is retained for first-edition ghost links.
const campaign = {
  rook: { passage: 'keep the kart on the road and look ahead to the flag', pace: 12 },
  pip: {
    passage: 'we can see the sea from the road as we turn by the wall and run for the line',
    pace: 20
  },
  tess: {
    passage:
      'leave the harbor behind and follow the road through the green hills where the wind lifts the flags by the gate',
    pace: 30
  },
  jun: {
    passage:
      'keep left of the wall until the road opens up then let the kart roll past the old gate and follow the line back down to the shore',
    pace: 36
  },
  mira: {
    passage:
      'The pit lane opens at dawn. Mira checks the tires and rolls out past the flags. The crew watches from the wall as the kart turns toward the hill.',
    pace: 42
  },
  remy: { pace: 49 },
  kito: {
    passage:
      'At marker 7 the road climbs above the bay. The crew leans over the wall, watching for the next green flag. Kito takes turn 4 on the inside and leaves just enough room for another kart to follow.',
    pace: 55
  },
  otto: {
    passage:
      'Otto sees marker 12 beside the booth and knows the hill is almost over. He lets the kart run wide, then turns back toward the rail. The board reads 24 as he passes the crew and heads down the straight.',
    pace: 61
  },
  nash: {
    passage:
      'The wind picked up as the race crossed the cliff road. Nash held the wheel, watched the flag at turn 5, and waited for the gust to pass. Down in the bay a small boat turned away from the rocks and headed for open water.',
    pace: 69
  },
  ines: { ending: 'At marker 8 she could feel the kart settle again.', pace: 78 },
  ion: { pace: 86 },
  wren: {
    ending:
      'At 9 the bell rang above the water. She rolled through the arch just as the last boat slipped its rope.',
    pace: 93
  },
  kenji: {
    ending:
      'Two pale stones marked turn 3. Beyond them he could see the crew putting down their tools to watch the last pair of karts.',
    pace: 99
  },
  zia: {
    passage:
      'Zia could hear the crowd before she saw the stands. The sign for turn 4 stood beside the wall, where a marshal waved the first two karts through. She left a little room at the bend and heard the tires settle on the dry road. By the last row of banners she could see the line she wanted all the way to the gate.',
    pace: 103
  },
  milo: {
    passage:
      'Milo saw the marshal lift a hand at the junction. The radio crackled once. "Hold steady" was all he heard before the engines drowned it out. He waited for the blue kart to pass the booth, then followed its line through the gap. Beyond the rail the road ran straight and the flags hung still in the afternoon sun.',
    pace: 108
  },
  alba: {
    ending:
      'Only one note was written on the map: take the inside lane. She folded it away before the flag came down and remembered the line.',
    pace: 115
  },
  vale: { pace: 123 },
  nora: {
    ending:
      'A loose rope tapped the mast of a fishing boat. By turn 6 she could hear it in the gaps between engines, then the wind carried the sound out across the water.',
    pace: 131
  },
  fin: {
    ending:
      'The last man at the rail lifted his cap. "All clear" came over the radio as Fin passed the gate and saw the blue boat drawing level with him out on the water.',
    pace: 137
  },
  linh: {
    ending:
      'The dark strip was dry enough for one kart. She took it in a single sweep and felt the tires find their grip just where the stone gave way to the softer gray road beside the quay.',
    pace: 143
  },
  sol: { ending: 'Today he folded the map and drove the last bend from memory.', pace: 150 },
  tariq: {
    ending:
      'A gull had landed on the spare tire nearest the water. It stayed there through the first lap, watching the karts with one bright eye. When the leader came back the bird rose just high enough to clear the wall. Tariq caught its shadow on the road ahead and followed it across the stripe.',
    pace: 155
  },
  rosa: {
    ending:
      'She used the roofs to judge distance when the marshals took down the practice boards. There was a chimney above turn 8 that looked as thin as a pencil from the start. By the time she could count the bricks she already had the wheel turned and the kart aimed at the open gate below.',
    pace: 160
  },
  dax: {
    ending:
      'He could feel the rough edge of the lane through the seat. For two bends he let that faint rattle tell him how much road was left. Then the surface smoothed out and the little kart seemed to go quiet beneath him. He carried that quiet all the way to the flag with the other driver just off his shoulder.',
    pace: 165
  },
  mina: {
    ending:
      'The bridge had a voice of its own: a low hum when the wheels touched the boards and a quick double knock at the far end. She listened for the second knock before she opened the throttle. A flash of red in the mirror told her the other kart had followed her across and would be there for the run to the tower.',
    pace: 170
  },
  echo: {
    ending:
      'The last note belonged to the bell beside the timing shed. It rang once as the nose of the kart crossed the white paint.',
    pace: 175
  },
  bram: {
    ending:
      'He remembered sitting in that stand as a boy and trying to guess which driver would brake first. From the seat the choice felt different. He could see a little sand near the edge and the clean sweep left by the kart ahead. He chose the clean road and felt the rear wheels settle. For a moment the crowd was so close he could pick out a single yellow hat.',
    pace: 179
  },
  sana: {
    ending:
      'There was room to go either side of the painted island. The lane by the rail looked shorter, but a ridge of loose stone lay across its exit. She took the outside and let the engine pull all the way through the bend. At marker 12 the two lanes came together again. Her front wheels reached the seam first and she could finally look up at the flag.',
    pace: 183
  },
  nico: {
    ending:
      'He had counted those windows on the walk to practice. There were eight on the long wall and one little round one over the kitchen door. From the kart they ran together into a single band of light. He watched its far end for the shadow of the flag and eased toward the center as the marshal raised it. One last patch of sun lay between him and the line.',
    pace: 187
  },
  zora: {
    ending:
      'She saw the marshal glance down, ready to step out if the cloth slipped across the track. It stayed against the post. Zora gave him a little extra room and heard him clap as she went by. The next stretch ran along the open beach where the flags all pointed inland. She turned into the breeze and let the kart climb the low rise toward the stripe above the sand.',
    pace: 191
  },
  arun: {
    ending:
      'He could see where the pencil had worn a hole through the map beside the last corner. He had drawn that line a hundred times and driven it in every kind of weather. Today the surface was cool and a narrow band of sun ran along the outside rail. He put the left wheels on its edge and let the bend come to him. Up on the board the last digit flickered as the timer caught his lap.',
    pace: 194
  },
  sera: {
    ending:
      'At the foot of the hill she met the shadow of the timing tower stretching across the lane. In practice that shadow had fallen well short of the bend. Now it reached halfway to the boats and the air smelled of salt and warm rubber. She passed the first flag with a kart at her shoulder. By the second she could see clear road in the mirror and the white sleeves of the marshal waiting at the stripe.',
    pace: 197
  },
  astra: {
    ending:
      'On the pit wall a mechanic still held the first board. As the two karts crossed the stripe together he turned it over and raised the final time.',
    pace: 200
  }
};
const openingById = new Map([...roster, ...extra].map(row => [row[0], row[6]]));
const previousLadder = [...originals, ...expanded]
  .map(rival => {
    const stage = campaign[rival.id];
    const passage =
      stage.passage ?? [openingById.get(rival.id), stage.ending].filter(Boolean).join(' ');
    return {
      ...rival,
      legacyWords: rival.words,
      words: passage.split(' '),
      pace: stage.pace,
      burst: Math.round(rival.burst * 30) / 100,
      skill:
        rival.id === 'mira'
          ? 'Capitals and periods'
          : rival.id === 'zia'
            ? 'Hold a steady line'
            : rival.skill,
      division: divisions.findLastIndex(division => stage.pace >= division.pace)
    };
  })
  .sort((a, b) => a.pace - b.pace);

const guests = guestDrivers.map(([id, name, pace, color, passage, duel, ahead, cleared], index) => {
  const words = passage.split(' ');
  return {
    id,
    name,
    pace,
    color,
    words,
    legacyWords: words,
    course: 33 + index,
    division: divisions.findLastIndex(division => pace >= division.pace),
    portrait: './assets/rivals/' + id + '.webp',
    burst: [0.04, -0.05, 0.02, -0.03][index % 4],
    skill: id === 'bay' ? 'One short quote' : 'Hold a clean race pace',
    lines: { duel, launch: duel, ahead, passed: 'You took that corner cleanly.', cleared }
  };
});
export const rivals = [...previousLadder, ...guests].sort((a, b) => a.pace - b.pace);

// Preserve the next available race from a save made against the previous ladder.
export function previousUnlock(progress) {
  const win = previousLadder.findLastIndex(rival => progress[rival.id]?.wins);
  return win < 0 ? 0 : previousLadder[Math.min(win + 1, previousLadder.length - 1)].pace;
}

export function legacyTourState(progress, placement) {
  const first = originals.findIndex(
    (rival, index) => index >= placement && !progress[rival.id]?.wins
  );
  const course = first < 0 ? originals.at(-1).course : originals[first].course;
  const paint = divisions.findLastIndex((_, index) =>
    originals.slice(index * 3, index * 3 + 3).every(rival => progress[rival.id]?.wins)
  );
  return { course, paint };
}

export const fallbackRadio = {
  boost: 'Four clean words. That gave you some speed.',
  stretch: 'Last sector. Keep it clean to the line.',
  rematch: 'Same road, same pace. Let’s go again.',
  pit: 'Take a few clean reps. I’ll be back on the grid.',
  edge: 'Still close. The next few words could decide this.',
  slips: 'Reset your rhythm. Get the next word clean.',
  finish: 'I’m across. Finish your lap so you get a time.',
  comeback: 'You came back for that one. Fair play.',
  loss: 'I’ll be on the grid when you want a rematch.'
};

export function frontier(progress, entryPace = 0, legacyCourse = 0) {
  const placed = rivals.findIndex(rival => rival.pace >= entryPace);
  const legacy = rivals.findIndex(rival => rival.course === legacyCourse);
  const earned = rivals.findLastIndex(rival => progress[rival.id]?.wins) + 1;
  return Math.min(rivals.length - 1, Math.max(0, placed, legacy, earned));
}

export function readTour(value) {
  const progress = {};
  for (const { id } of rivals) {
    const item = value?.[id];
    if (!Number.isSafeInteger(item?.attempts) || item.attempts < 1) continue;
    const wins = Number.isSafeInteger(item.wins)
      ? Math.min(Math.max(0, item.wins), item.attempts)
      : 0;
    const bestTime =
      Number.isFinite(item.bestTime) && item.bestTime > 0 && item.bestTime <= 240
        ? item.bestTime
        : null;
    const lastSplits =
      Array.isArray(item.lastSplits) &&
      item.lastSplits.length === 3 &&
      item.lastSplits.every(
        (time, i, list) => Number.isFinite(time) && time > (list[i - 1] ?? 0) && time <= 240
      )
        ? item.lastSplits
        : [];
    const lastSector =
      Number.isInteger(item.lastSector) && item.lastSector >= 0 && item.lastSector <= 2
        ? item.lastSector
        : null;
    progress[id] = {
      attempts: item.attempts,
      wins,
      bestTime,
      clean: wins > 0 && item.clean === true,
      lastSplits,
      lastSector,
      lastWon: typeof item.lastWon === 'boolean' ? item.lastWon : null
    };
  }
  return progress;
}

export function duelFor(rival, length) {
  return { ...rival, time: (length * 12) / rival.pace };
}

export function duelProgress(seconds, { time, burst }) {
  const t = Math.min(1, Math.max(0, seconds / time));
  return t + burst * t * (1 - t);
}

export function recordDuel(previous, { complete, seconds, accuracy, rivalTime }) {
  const won = complete && seconds < rivalTime;
  return {
    won,
    progress: {
      attempts: (previous?.attempts ?? 0) + 1,
      wins: (previous?.wins ?? 0) + Number(won),
      bestTime: complete
        ? Math.min(previous?.bestTime ?? Infinity, seconds)
        : (previous?.bestTime ?? null),
      clean: !!previous?.clean || (won && accuracy >= 97)
    }
  };
}

export function radioCue({ seconds, since, player, rival, gap, leader, streak, blocked, sent }) {
  if (since < 2.9) return null;
  return (
    [
      rival === 1 ? 'finish' : null,
      leader === 'passed' || leader === 'ahead' ? leader : null,
      streak ? 'boost' : null,
      blocked ? 'slips' : null,
      player >= 0.78 || rival >= 0.84 ? 'stretch' : null,
      player >= 0.42 || rival >= 0.45 ? 'half' : null,
      seconds >= 8 && Math.abs(gap) < 25 ? 'edge' : null
    ].find(key => key && !sent.has(key)) ?? null
  );
}

export function pitFocus(profile) {
  const candidate = weakest(profile, 50)
    .filter(item => hasPair(item.pair))
    .sort((a, b) => Number(b.errors > 0) - Number(a.errors > 0))[0];
  return candidate ?? { pair: 'th', errors: 0, ms: 0 };
}
