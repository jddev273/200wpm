const dayMs = 86400000;
export const utcDay = (now = new Date()) => now.toISOString().slice(0, 10);
export function challengeDay(value, now = new Date()) {
  const today = utcDay(now);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value ?? '') || value > today || value < '2026-01-01')
    return today;
  const time = Date.parse(value + 'T00:00:00Z');
  return Number.isFinite(time) && utcDay(new Date(time)) === value ? value : today;
}

// Original passages. Keep this corpus stable so date-specific links stay comparable.
const passages = [
  'The warehouse door rolled up before dawn, letting a ribbon of cold air cross the floor. Maya checked the labels one more time and put the smaller crates at the front of the cart. By noon, every box would have a place on a different truck.',
  'At the edge of town, the old road drops through a stand of tall cedars. There is a bridge at the bottom, with two wooden rails and a wide view of the stream. If you pause there on a quiet day, you can hear the current break against the stones.',
  'We booked the last table by the window and waited for the rain to pass. The waiter brought a small pot of tea, and the light from the street moved across the wall. Nobody was in much of a hurry to finish.',
  'On the first day of the project, the team wrote down every question it could think of. Some were easy to answer, while others sent people back to the workshop. The best question was the one that changed what they planned to build.',
  'The ferry pulled away just as the last drops of rain slid off the railing. On the deck, someone unfolded a paper map and held it flat with both hands. The islands were beginning to come into view.',
  'After lunch, a technician came to look at the clock in the main hall. She listened to it for a full minute before taking out a screwdriver. The clock had always run fast, but one small adjustment was enough to make it keep time.',
  'A clean path ran from the garden gate to the back of the house. The evening was still warm, so we carried the chairs outside and set a bowl of pears on the table. Half an hour later, the whole street smelled like wood smoke.',
  'The crew reached the ridge before the clouds came in. From there they could follow the river with their eyes all the way to the gravel bars at the mouth. It looked near enough to walk, though the trail would take most of the afternoon.',
  'The first draft was longer than anyone expected. We spent an hour moving paragraphs, cutting repeated lines, and checking that each example made sense. When we read it aloud the next morning, the argument was easier to follow.',
  'By the time the market opened, the sun had touched the tops of the stalls. Bakers set out loaves in neat rows, and flower sellers shook the water from their buckets. A cyclist stopped at the corner for the first coffee of the day.',
  'A narrow staircase led to the roof of the library. The view from the top was ordinary in the best way: roofs, chimneys, trees, and a few people crossing the square. You could sit there for a long time and still notice something new.',
  'The note on the door said the studio would open at nine. Inside, brushes stood in a jar, and a fresh sheet of paper lay on the workbench. The artist had left yesterday’s drawing on the wall so she could see it before starting the next one.',
  'On a clear night we took the small telescope out to the field. It was easy to find the moon, but the dim stars took more patience. Each time our eyes adjusted, the spaces that had looked empty began to fill.',
  'The keeper walked the length of the station, checking that the benches were dry. The next train was late, and a few passengers stood at the far end of the platform. When the signal changed, they gathered their bags in a single quiet movement.',
  'Under the stage, a loose board made a soft sound every time someone crossed it. The carpenter marked the spot with a pencil, then came back during the break with a short screw and a small drill. The second act was much quieter.',
  'It was too cold to work with the shutters open, so we put the desk near the glass. A sparrow landed on the sill and stayed just long enough to look in. Then it dropped out of sight and the room seemed still again.'
].map(text => text.replaceAll('’', "'"));

export function dailyPages(day) {
  const number = Math.floor(Date.parse(day + 'T00:00:00Z') / dayMs);
  const first = number % passages.length;
  const rest = passages.filter((_, i) => i !== first);
  let seed = number >>> 0;
  for (let i = rest.length - 1; i > 0; i--) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const j = seed % (i + 1);
    [rest[i], rest[j]] = [rest[j], rest[i]];
  }
  return [passages[first], ...rest].map(text => text + ' ');
}

export function dailyStreak(results, today) {
  let day = Date.parse(today + 'T00:00:00Z');
  if (!results[today]) day -= dayMs;
  let count = 0;
  while (results[utcDay(new Date(day))]) {
    count++;
    day -= dayMs;
  }
  return count;
}

export function dailyShare(origin, day, result) {
  const url = new URL(origin);
  url.search = '';
  url.searchParams.set('daily', day);
  url.hash = '';
  return result
    ? {
        url: url.href,
        text: `200 WPM Daily · ${day}\n${result.wpm} WPM · ${result.accuracy}% accuracy · 60s\nTry the same passage: ${url.href}`
      }
    : { url: url.href, text: `Try the 200 WPM Daily with me · ${day}\n${url.href}` };
}
