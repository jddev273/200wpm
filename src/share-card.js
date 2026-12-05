// share-card.js — result share cards and share actions.
//
// Owns the canvas-rendered score cards, the share payload builders for
// tests, the daily challenge and Type Rivals, and the clipboard /
// download / native-share delivery paths with their fallbacks.
const MILESTONES = [200, 175, 150, 120, 100, 80, 60];

export function speedMilestone(wpm) {
  if (!Number.isFinite(wpm)) return null;
  return MILESTONES.find(mark => wpm >= mark) ?? null;
}

export function xIntentUrl(text) {
  return 'https://x.com/intent/tweet?text=' + encodeURIComponent(text);
}

export function canNativeShare() {
  return typeof navigator !== 'undefined' && typeof navigator.share === 'function';
}

export function shareActionLabel() {
  return canNativeShare() ? 'Share' : 'Post on X';
}

export function buildTestShare({
  wpm,
  raw: _raw,
  accuracy,
  consistency,
  caption,
  isPB = false,
  previousBest = 0,
  url = 'https://200wpm.com/'
}) {
  const improved = isPB && previousBest > 0 ? wpm - previousBest : 0;
  const milestone = isPB ? speedMilestone(wpm) : null;
  const crossedMilestone =
    milestone && previousBest > 0 && previousBest < milestone ? milestone : null;
  let badge = null;
  if (crossedMilestone) badge = 'NEW PB · ' + crossedMilestone + ' WPM MILESTONE';
  else if (isPB && improved > 0) badge = 'NEW PERSONAL BEST · +' + improved + ' WPM';
  else if (isPB) badge = 'NEW PERSONAL BEST';

  const stats = [
    wpm + ' WPM',
    accuracy + '% accuracy',
    consistency !== null && consistency !== undefined ? consistency + '% consistency' : null
  ]
    .filter(Boolean)
    .join(' · ');

  let text;
  if (isPB) {
    const delta = improved > 0 ? ' (+' + improved + ' WPM)' : '';
    text =
      'New personal best on 200 WPM! ' +
      wpm +
      ' WPM' +
      delta +
      ' · ' +
      accuracy +
      '% accuracy on the ' +
      caption +
      '.\nTry to beat it: ' +
      url;
  } else {
    text = '200 WPM · ' + caption + ': ' + stats + '\n' + url;
  }
  return {
    badge,
    text,
    title: isPB ? 'New personal best · ' + wpm + ' WPM' : '200 WPM · ' + wpm + ' WPM'
  };
}

export function buildDailyShareText({ day, wpm, accuracy, streak = 0, isNewBest = false, url }) {
  const parts = [wpm + ' WPM', accuracy + '% accuracy', '60s'];
  if (streak > 1) parts.push(streak + '-day streak');
  const lead = isNewBest ? 'New daily best on 200 WPM!' : '200 WPM Daily · ' + day;
  const badge = isNewBest ? 'NEW DAILY BEST' : streak > 1 ? streak + '-DAY STREAK' : null;
  const text =
    lead +
    (isNewBest ? ' (' + day + ')' : '') +
    '\n' +
    parts.join(' · ') +
    '\nTry the same passage: ' +
    url;
  return { badge, text, title: '200 WPM Daily · ' + wpm + ' WPM' };
}

export function buildRivalsShare({
  kind = 'race',
  rivalName = '',
  rivalPace = 0,
  circuitName = '',
  divisionName = '',
  wpm = 0,
  accuracy = 0,
  seconds = 0,
  won = false,
  gold = false,
  divisionCleared = false,
  champion = false,
  isPB = false,
  hasGhost = false,
  day = '',
  url = 'https://200wpm.com/rivals/'
}) {
  const timeText = Number.isFinite(seconds) && seconds > 0 ? seconds.toFixed(2) + 's' : '';
  const cta = hasGhost
    ? ' — race my ghost:'
    : kind === 'heat'
      ? ' — beat my time:'
      : ' — play Type Rivals:';
  const ctx = {
    kind,
    rivalName,
    rivalPace,
    circuitName,
    divisionName,
    wpm,
    accuracy,
    won,
    gold,
    divisionCleared,
    champion,
    isPB,
    day,
    url,
    timeText,
    cta
  };
  const share =
    kind === 'duel' && champion
      ? rivalsShareChampion(ctx)
      : kind === 'duel' && won
        ? rivalsShareDuelWon(ctx)
        : kind === 'challenge' && won
          ? rivalsShareChallengeWon(ctx)
          : kind === 'heat'
            ? rivalsShareHeat(ctx)
            : kind === 'placement' && divisionCleared && divisionName
              ? rivalsSharePlacement(ctx)
              : kind === 'race' && isPB
                ? rivalsShareRaceBest(ctx)
                : rivalsShareGeneric(ctx);
  return { ...share, title: share.headline + ' · ' + wpm + ' WPM' };
}

function rivalsShareChampion(ctx) {
  const { rivalName, rivalPace, wpm, accuracy, url, cta } = ctx;
  const badge = 'TYPE RIVALS CHAMPION';
  const headline = 'Type Rivals Champion';
  const subtitle = 'Defeated ' + rivalName + ' (' + rivalPace + ' WPM)';
  const text =
    'Just became Type Rivals Champion on 200 WPM! Beat ' +
    rivalName +
    ' (' +
    rivalPace +
    ' WPM) at ' +
    wpm +
    ' WPM · ' +
    accuracy +
    '% accuracy' +
    cta +
    '\n' +
    url;
  return { badge, headline, subtitle, text };
}

function rivalsShareDuelWon(ctx) {
  const {
    rivalName,
    rivalPace,
    divisionName,
    wpm,
    accuracy,
    gold,
    divisionCleared,
    url,
    timeText,
    cta
  } = ctx;
  const badge =
    divisionCleared && divisionName
      ? divisionName.toUpperCase() + ' CLEARED'
      : gold
        ? 'GOLD WIN'
        : 'RIVAL DEFEATED';
  const headline = rivalName + ' defeated';
  const subtitle =
    rivalPace +
    ' WPM duel' +
    (gold ? ' · Gold' : '') +
    (divisionCleared && divisionName ? ' · ' + divisionName + ' cleared' : '');
  const extras = [
    timeText,
    gold ? 'Gold' : null,
    divisionCleared && divisionName ? divisionName + ' cleared' : null
  ]
    .filter(Boolean)
    .join(' · ');
  const text =
    'Just beat ' +
    rivalName +
    ' (' +
    rivalPace +
    ' WPM) in Type Rivals! ' +
    wpm +
    ' WPM · ' +
    accuracy +
    '% accuracy' +
    (extras ? ' (' + extras + ')' : '') +
    cta +
    '\n' +
    url;
  return { badge, headline, subtitle, text };
}

function rivalsShareChallengeWon(ctx) {
  const { rivalName, wpm, accuracy, url, timeText } = ctx;
  const badge = 'GHOST BEATEN';
  const headline = 'Friend’s ghost beaten';
  const subtitle = rivalName ? rivalName + ' circuit' : 'Type Rivals challenge';
  const text =
    'Beat a friend’s ghost in Type Rivals! ' +
    wpm +
    ' WPM · ' +
    accuracy +
    '% accuracy' +
    (timeText ? ' (' + timeText + ')' : '') +
    ' — race my time back:\n' +
    url;
  return { badge, headline, subtitle, text };
}

function rivalsShareHeat(ctx) {
  const { wpm, accuracy, isPB, day, url, timeText, cta } = ctx;
  const badge = isPB ? 'DAILY HEAT BEST' : 'DAILY HEAT';
  const headline = 'Daily Heat · ' + day;
  const subtitle = isPB ? 'New daily best' : 'Same passage worldwide';
  const text =
    (isPB ? 'New Daily Heat best' : 'Type Rivals Daily Heat') +
    ' (' +
    day +
    ') — ' +
    wpm +
    ' WPM · ' +
    accuracy +
    '% accuracy' +
    (timeText ? ' (' + timeText + ')' : '') +
    cta +
    '\n' +
    url;
  return { badge, headline, subtitle, text };
}

function rivalsSharePlacement(ctx) {
  const { divisionName, wpm, accuracy, url } = ctx;
  const badge = divisionName.toUpperCase() + ' UNLOCKED';
  const headline = divisionName + ' unlocked';
  const subtitle = 'Type Rivals placement trial';
  const text =
    'Unlocked ' +
    divisionName +
    ' in Type Rivals! ' +
    wpm +
    ' WPM · ' +
    accuracy +
    '% accuracy — play Type Rivals:\n' +
    url;
  return { badge, headline, subtitle, text };
}

function rivalsShareRaceBest(ctx) {
  const { circuitName, wpm, accuracy, url, timeText, cta } = ctx;
  const badge = 'NEW PERSONAL BEST';
  const headline = circuitName || 'Quick Race';
  const subtitle = 'New course record';
  const text =
    'New Personal Best on ' +
    (circuitName || 'Type Rivals') +
    '! ' +
    wpm +
    ' WPM · ' +
    accuracy +
    '% accuracy' +
    (timeText ? ' (' + timeText + ')' : '') +
    cta +
    '\n' +
    url;
  return { badge, headline, subtitle, text };
}

function rivalsShareGeneric(ctx) {
  const { kind, rivalName, rivalPace, circuitName, wpm, accuracy, isPB, url, timeText, cta } = ctx;
  const label =
    kind === 'duel' || kind === 'challenge'
      ? rivalName + ' (' + rivalPace + ' WPM)'
      : circuitName || 'Type Rivals';
  const badge = isPB ? 'NEW PERSONAL BEST' : null;
  const headline = label;
  const subtitle =
    kind === 'duel'
      ? 'Type Rivals duel'
      : kind === 'challenge'
        ? 'Friend ghost challenge'
        : 'Type Rivals';
  const text =
    'Type Rivals · ' +
    label +
    ' · ' +
    wpm +
    ' WPM · ' +
    accuracy +
    '% accuracy' +
    (timeText ? ' (' + timeText + ')' : '') +
    cta +
    '\n' +
    url;
  return { badge, headline, subtitle, text };
}

function drawPill(
  ctx,
  x,
  y,
  label,
  { bg, fg, border = null, font = '700 22px system-ui,sans-serif', padX = 18, height = 44 }
) {
  ctx.save();
  ctx.font = font;
  const width = Math.ceil(ctx.measureText(label).width) + padX * 2;
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, 10);
  ctx.fill();
  if (border) {
    ctx.strokeStyle = border;
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  ctx.fillStyle = fg;
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + padX, y + height / 2 + 1);
  ctx.restore();
  return width;
}

function paintRivalsCard(ctx, spec) {
  const { brand, context, badge, headline, wpm, metrics, footer } = spec;
  const grad = ctx.createLinearGradient(0, 0, 1200, 630);
  grad.addColorStop(0, '#11212f');
  grad.addColorStop(1, '#1b3547');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1200, 630);

  // Subtle racing track stripes on the right edge
  ctx.save();
  ctx.fillStyle = 'rgba(255,207,118,0.08)';
  ctx.beginPath();
  ctx.moveTo(960, 0);
  ctx.lineTo(1060, 0);
  ctx.lineTo(910, 630);
  ctx.lineTo(810, 630);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(154,228,233,0.07)';
  ctx.beginPath();
  ctx.moveTo(1080, 0);
  ctx.lineTo(1165, 0);
  ctx.lineTo(1015, 630);
  ctx.lineTo(930, 630);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  ctx.fillStyle = 'rgba(18,36,50,0.88)';
  ctx.beginPath();
  ctx.roundRect(42, 42, 1116, 546, 24);
  ctx.fill();
  ctx.strokeStyle = 'rgba(154,228,233,0.3)';
  ctx.lineWidth = 2;
  ctx.stroke();

  let x = 84;
  x +=
    drawPill(ctx, x, 80, brand, {
      bg: '#ffcf76',
      fg: '#142532',
      font: '800 22px system-ui,sans-serif',
      padX: 18,
      height: 44
    }) + 14;
  if (badge) {
    x +=
      drawPill(ctx, x, 80, badge, {
        bg: 'rgba(154,228,233,0.16)',
        fg: '#a8f2f5',
        border: 'rgba(154,228,233,0.48)',
        font: '800 20px system-ui,sans-serif',
        padX: 16,
        height: 44
      }) + 14;
  }
  if (context) {
    ctx.fillStyle = '#b8d0d8';
    ctx.font = '600 22px system-ui,sans-serif';
    ctx.textBaseline = 'middle';
    ctx.fillText(context, x + 4, 103);
  }

  if (headline) {
    ctx.fillStyle = '#fff6e2';
    ctx.font = '800 54px system-ui,sans-serif';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(headline, 84, 210, 1020);
  }

  ctx.fillStyle = '#ffcf76';
  ctx.font = '800 132px system-ui,sans-serif';
  ctx.textBaseline = 'alphabetic';
  const speed = String(wpm);
  const wpmY = headline ? 352 : 332;
  ctx.fillText(speed, 80, wpmY);
  const offset = ctx.measureText(speed).width;
  ctx.fillStyle = '#9ae4e9';
  ctx.font = '700 44px system-ui,sans-serif';
  ctx.fillText('WPM', 106 + offset, wpmY);

  ctx.strokeStyle = 'rgba(189,216,225,0.22)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(84, 412);
  ctx.lineTo(1116, 412);
  ctx.stroke();

  ctx.fillStyle = '#f6f4eb';
  ctx.font = '700 32px system-ui,sans-serif';
  const step = metrics.length ? Math.min(340, Math.floor(1020 / metrics.length)) : 340;
  metrics.slice(0, 3).forEach((item, index) => {
    ctx.fillText(item, 84 + index * step, 474);
  });

  ctx.fillStyle = '#9ec0cb';
  ctx.font = '600 23px ui-monospace,monospace';
  ctx.fillText(footer, 84, 544);
}

function paintForestCard(ctx, spec) {
  const { brand, context, badge, subBadge, wpm, metrics, footer } = spec;
  ctx.fillStyle = '#142620';
  ctx.fillRect(0, 0, 1200, 630);
  ctx.fillStyle = '#1b332b';
  ctx.beginPath();
  ctx.roundRect(42, 42, 1116, 546, 24);
  ctx.fill();
  ctx.strokeStyle = '#38574a';
  ctx.lineWidth = 2;
  ctx.stroke();

  let x = 84;
  x +=
    drawPill(ctx, x, 82, brand, {
      bg: '#cfe4a8',
      fg: '#172b25',
      font: '800 22px system-ui,sans-serif',
      padX: 18,
      height: 44
    }) + 14;
  if (badge) {
    x += drawPill(ctx, x, 82, badge, {
      bg: '#35523b',
      fg: '#f7e3a1',
      border: '#b59a4b',
      font: '800 20px system-ui,sans-serif',
      padX: 16,
      height: 44
    });
  }
  if (subBadge) {
    drawPill(ctx, x, 82, subBadge, {
      bg: 'rgba(207,228,168,0.14)',
      fg: '#dceec0',
      border: 'rgba(207,228,168,0.38)',
      font: '700 20px system-ui,sans-serif',
      padX: 16,
      height: 44
    }) + 12;
  }
  if (context) {
    ctx.fillStyle = '#b8cfc0';
    ctx.font = '600 23px system-ui,sans-serif';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(context, 84, 172);
  }

  ctx.fillStyle = '#f6f5e9';
  ctx.font = '800 156px system-ui,sans-serif';
  ctx.textBaseline = 'alphabetic';
  const speed = String(wpm);
  ctx.fillText(speed, 80, 342);
  const offset = ctx.measureText(speed).width;
  ctx.fillStyle = '#cfe4a8';
  ctx.font = '700 50px system-ui,sans-serif';
  ctx.fillText('WPM', 108 + offset, 342);

  ctx.strokeStyle = '#345247';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(84, 402);
  ctx.lineTo(1116, 402);
  ctx.stroke();

  ctx.fillStyle = '#f6f5e9';
  ctx.font = '700 34px system-ui,sans-serif';
  const step = metrics.length ? Math.min(350, Math.floor(1020 / metrics.length)) : 350;
  metrics.slice(0, 3).forEach((item, index) => {
    ctx.fillText(item, 84 + index * step, 468);
  });

  ctx.fillStyle = '#cfe4a8';
  ctx.font = '600 24px ui-monospace,monospace';
  ctx.fillText(footer, 84, 544);
}

function paintPaperCard(ctx, spec) {
  const { brand, context, badge, wpm, metrics, footer } = spec;
  ctx.fillStyle = '#f6f5ef';
  ctx.fillRect(0, 0, 1200, 630);
  ctx.fillStyle = '#fffef9';
  ctx.beginPath();
  ctx.roundRect(42, 42, 1116, 546, 24);
  ctx.fill();
  ctx.strokeStyle = badge ? '#c9a24b' : '#d4ddd0';
  ctx.lineWidth = badge ? 3 : 2;
  ctx.stroke();

  let x = 84;
  x +=
    drawPill(ctx, x, 84, brand, {
      bg: '#233d2d',
      fg: '#fffef9',
      font: '800 23px system-ui,sans-serif',
      padX: 20,
      height: 46
    }) + 14;
  if (badge) {
    x +=
      drawPill(ctx, x, 84, badge, {
        bg: '#fdf3d7',
        fg: '#8a5600',
        border: '#d9ad4c',
        font: '800 20px system-ui,sans-serif',
        padX: 16,
        height: 46
      }) + 14;
  }
  if (context) {
    ctx.fillStyle = '#53674d';
    ctx.font = '600 23px system-ui,sans-serif';
    ctx.textBaseline = 'alphabetic';
    const contextY = x > 760 ? 168 : 115;
    const contextX = x > 760 ? 84 : x + 6;
    ctx.fillText(context, contextX, contextY);
  }

  ctx.fillStyle = '#1d2e26';
  ctx.font = '800 156px system-ui,sans-serif';
  ctx.textBaseline = 'alphabetic';
  const speed = String(wpm);
  ctx.fillText(speed, 80, 338);
  const offset = ctx.measureText(speed).width;
  ctx.fillStyle = '#53674d';
  ctx.font = '700 50px system-ui,sans-serif';
  ctx.fillText('WPM', 108 + offset, 338);

  ctx.strokeStyle = '#dde4d9';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(84, 398);
  ctx.lineTo(1116, 398);
  ctx.stroke();

  ctx.fillStyle = '#1d2e26';
  ctx.font = '700 34px system-ui,sans-serif';
  const step = metrics.length ? Math.min(350, Math.floor(1020 / metrics.length)) : 350;
  metrics.slice(0, 3).forEach((item, index) => {
    ctx.fillText(item, 84 + index * step, 464);
  });

  ctx.fillStyle = '#53674d';
  ctx.font = '600 24px ui-monospace,monospace';
  ctx.fillText(footer, 84, 544);
}

export function renderShareCard({
  theme = 'paper',
  brand = '200 WPM',
  context = '',
  badge = null,
  subBadge = null,
  headline = '',
  wpm = 0,
  metrics = [],
  footer = '200wpm.com'
}) {
  const canvas = document.createElement('canvas');
  canvas.width = 1200;
  canvas.height = 630;
  const ctx = canvas.getContext('2d');
  if (!ctx) return Promise.resolve(null);

  const spec = { brand, context, badge, subBadge, headline, wpm, metrics, footer };
  if (theme === 'rivals') paintRivalsCard(ctx, spec);
  else if (theme === 'forest') paintForestCard(ctx, spec);
  else paintPaperCard(ctx, spec);

  return new Promise(resolve => canvas.toBlob(blob => resolve(blob), 'image/png'));
}

export function downloadCardImage(blob, filename) {
  if (!blob) return false;
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
  return true;
}

export async function copyCardImage(blob, filename) {
  if (!blob) return 'failed';
  if (typeof ClipboardItem !== 'undefined' && navigator.clipboard?.write) {
    try {
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
      return 'copied';
    } catch {
      /* clipboard image write denied: fall through to downloading the card */
    }
  }
  downloadCardImage(blob, filename);
  return 'downloaded';
}

export async function shareAccomplishment({
  title,
  text,
  url,
  blob = null,
  filename = '200wpm-score.png'
}) {
  if (canNativeShare()) {
    try {
      if (blob && typeof File !== 'undefined' && navigator.canShare) {
        const file = new File([blob], filename, { type: 'image/png' });
        if (navigator.canShare({ files: [file] })) {
          await navigator.share({ title, text, files: [file] });
          return 'shared';
        }
      }
      await navigator.share({ title, text, url });
      return 'shared';
    } catch (error) {
      if (error?.name === 'AbortError') return 'cancelled';
    }
  }
  window.open(xIntentUrl(text), '_blank', 'noopener,noreferrer');
  return 'opened';
}
