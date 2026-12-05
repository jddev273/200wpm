// kart-art.js — procedural kart and driver artwork for Type Rivals:
// drawKart renders every kart on canvas from the driver's colors and
// paint; there are no image assets for the karts themselves.
import { rivals, originalRivalCount } from './tour.js';

const drivers = {
  you: {
    number: '07',
    paint: ['#ffd66a', '#f69b25', '#a94012'],
    helmet: ['#85f3f2', '#1bb3c6', '#196080'],
    skin: '#f8bb8b',
    shape: 'stripe'
  },
  rook: {
    number: '12',
    paint: ['#ff9a74', '#ec5437', '#9c302b'],
    helmet: ['#fff1ba', '#ffc64e', '#b35238'],
    skin: '#ce876d',
    shape: 'peak'
  },
  mira: {
    number: '21',
    paint: ['#e6fa81', '#77b939', '#376541'],
    helmet: ['#edffc4', '#86c548', '#2c7455'],
    skin: '#e6a375',
    shape: 'petals'
  },
  ion: {
    number: '38',
    paint: ['#e6c2ff', '#9872dc', '#563580'],
    helmet: ['#f4e8ff', '#c189f4', '#564091'],
    skin: '#bd7c5e',
    shape: 'fins'
  },
  pip: {
    number: '20',
    paint: ['#c8f0dd', '#49bb92', '#2a615c'],
    helmet: ['#ffe3b0', '#ef8b47', '#af502f'],
    skin: '#cf9169',
    shape: 'stripe'
  },
  tess: {
    number: '30',
    paint: ['#c6ddff', '#5388bd', '#2b4c72'],
    helmet: ['#c3ffed', '#38ad9d', '#285e6b'],
    skin: '#f0b291',
    shape: 'stripe'
  },
  kito: {
    number: '55',
    paint: ['#bfd8ff', '#4389d7', '#263b86'],
    helmet: ['#e7f0ff', '#3c78eb', '#243c98'],
    skin: '#edba98',
    shape: 'stripe'
  },
  nash: {
    number: '70',
    paint: ['#f9b9b8', '#bd4a66', '#692b43'],
    helmet: ['#f5c5b9', '#9d4a67', '#623046'],
    skin: '#d8916c',
    shape: 'peak'
  },
  zia: {
    number: '05',
    paint: ['#ffd3f7', '#e551aa', '#83356d'],
    helmet: ['#ffe8fc', '#de49a3', '#792360'],
    skin: '#bb7958',
    shape: 'petals'
  },
  vale: {
    number: '25',
    paint: ['#c5d9f5', '#6883b6', '#344763'],
    helmet: ['#e0ebf5', '#476084', '#252f58'],
    skin: '#d2a188',
    shape: 'stripe'
  },
  sol: {
    number: '50',
    paint: ['#fff3b0', '#e8b947', '#a56e26'],
    helmet: ['#fff5c8', '#ffc745', '#b36e37'],
    skin: '#e1a07d',
    shape: 'peak'
  },
  echo: {
    number: '75',
    paint: ['#ded0ff', '#9780d1', '#674990'],
    helmet: ['#caffee', '#3fc8c2', '#316088'],
    skin: '#e7b495',
    shape: 'fins'
  },
  astra: {
    number: '99',
    paint: ['#fff0f4', '#d78794', '#a44458'],
    helmet: ['#fff9f3', '#f0e7e5', '#b05c65'],
    skin: '#996247',
    shape: 'stripe'
  },
  ghost: {
    number: '00',
    paint: ['#c1ffff', '#56c7d4', '#347589'],
    helmet: ['#e9ffff', '#79e2e1', '#33868d'],
    skin: '#b0e8e4',
    shape: 'peak'
  }
};
const rewards = [
  ['coast-blue', '08', '#a8f3f4', '#43abc4', '#28536b'],
  ['vineyard-green', '09', '#d3f3a3', '#7fb54f', '#3e6335'],
  ['marina-violet', '10', '#e7caff', '#9672d4', '#4c386d'],
  ['cup-silver', '11', '#fbfaff', '#b9ced9', '#566b7a']
];
for (const [key, number, ...paint] of rewards) drivers[key] = { ...drivers.you, number, paint };
const newDrivers = [
  ['#e5977b', '#bd7955'],
  ['#5b82a4', '#c48d67'],
  ['#dcab3d', '#a87158'],
  ['#9973cb', '#e5aa92'],
  ['#e3e5ef', '#efb298'],
  ['#e77849', '#d39a77'],
  ['#81bce1', '#9f6656'],
  ['#8c9d64', '#cb977b'],
  ['#e3d8b5', '#a06350'],
  ['#a36a7a', '#e7aa95'],
  ['#42869a', '#d99677'],
  ['#86586d', '#bd856c'],
  ['#e88f48', '#ca9171'],
  ['#548655', '#9a6550'],
  ['#e3989d', '#d59982'],
  ['#6579bc', '#e0ac8f'],
  ['#497de3', '#aa6858'],
  ['#464966', '#e0a58c'],
  ['#896fac', '#9d6755'],
  ['#72c1bd', '#b77a57'],
  ['#d9a7c0', '#d1977b']
];
function kartGradient(color) {
  const channel = [1, 3, 5].map(at => parseInt(color.slice(at, at + 2), 16));
  return [
    [0.36, 255],
    [0, 0],
    [0.43, 32]
  ].map(
    ([weight, target]) =>
      '#' +
      channel
        .map(value =>
          Math.round(value * (1 - weight) + target * weight)
            .toString(16)
            .padStart(2, '0')
        )
        .join('')
  );
}
for (const rival of rivals) {
  const look = newDrivers[rival.course - originalRivalCount];
  if (look) {
    const [helmet, skin] = look;
    drivers[rival.id] = {
      number: String(rival.pace % 100).padStart(2, '0'),
      paint: kartGradient(rival.color),
      helmet: kartGradient(helmet),
      skin,
      shape: ['stripe', 'peak', 'petals', 'fins'][rival.course % 4]
    };
  }
}

const pixels = new Map();

function vertical(ctx, y0, y1, ...colors) {
  const fill = ctx.createLinearGradient(0, y0, 0, y1);
  colors.forEach((color, i) => fill.addColorStop(i / (colors.length - 1), color));
  return fill;
}
function shape(ctx, path, fill, stroke, width = 1) {
  const outline = new Path2D(path);
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill(outline);
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = width;
    ctx.stroke(outline);
  }
}
function oval(ctx, x, y, rx, ry, fill, tilt = 0) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, tilt, 0, Math.PI * 2);
  ctx.fill();
}
function tile(width, height) {
  const image = document.createElement('canvas');
  image.width = width * 2;
  image.height = height * 2;
  const ctx = image.getContext('2d');
  ctx.scale(2, 2);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  return [image, ctx];
}
function tire(ctx, x, y, scale) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  shape(
    ctx,
    'M-12 -16 Q-8 -21 6 -18 Q12 -16 15 -11 L15 10 Q13 18 4 18 L-7 17 Q-14 14 -14 7 L-14 -8Z',
    vertical(ctx, -19, 19, '#46505a', '#242a33', '#151b22', '#0b1218'),
    '#151e23',
    1.5
  );
  oval(ctx, 7, 0, 7.2, 15, '#141b23');
  oval(ctx, 8, 0, 4.8, 8, '#5c6674');
  oval(ctx, 8.8, 0, 2.8, 5, '#b1bbbd');
  for (let row = -10; row <= 11; row += 5)
    shape(ctx, 'M-11 ' + row + ' l9 -2', null, '#58616a91', 1.25);
  ctx.restore();
}
function buildKart(spec) {
  const [body, c] = tile(128, 86);
  const [light, paint, dark] = spec.paint;
  c.translate(64, 0);
  tire(c, -43, 38, 0.65);
  tire(c, 43, 38, 0.65);
  shape(
    c,
    'M-51 47 L-39 30 H39 L51 47 L43 66 H-43Z',
    vertical(c, 30, 66, '#bdcdcc', '#40545a', '#1c2930')
  );
  shape(c, 'M-49 63 H50 V69 H-49Z', '#283b44');
  shape(
    c,
    'M-37 57 L-28 39 H26 L39 58 V68 H-39Z',
    vertical(c, 38, 69, '#556675', '#263741', '#162a2d')
  );
  tire(c, -46, 62, 1);
  tire(c, 46, 62, 1);
  shape(
    c,
    'M-36 52 L-43 34 Q-42 27 -34 24 L-25 25 L-30 45 H30 L25 25 L34 24 Q42 27 43 34 L36 52Z',
    vertical(c, 24, 54, light, paint, dark),
    '#303d385f',
    1.4
  );
  shape(
    c,
    'M-30 46 L-21 35 H21 L30 46 L35 65 Q31 73 20 72 H-20 Q-31 73 -35 65Z',
    vertical(c, 35, 72, light, paint, dark),
    '#263642',
    1.6
  );
  shape(
    c,
    'M-29 49 Q0 58 29 49 L33 61 Q0 71 -33 61Z',
    vertical(c, 47, 70, '#fff8d5', light, paint)
  );
  shape(c, 'M-30 69 Q0 77 30 69 L33 74 Q0 82 -33 74Z', '#263c45', '#112b34', 1.3);
  shape(c, 'M-25 69 Q0 74 25 69', null, '#afc4c5', 1.5);
  for (const side of [-1, 1]) {
    c.save();
    c.scale(side, 1);
    shape(c, 'M31 40 L39 38 L42 44 L34 47Z', '#fff6d5');
    shape(c, 'M30 57 H36 L38 63 H31Z', '#62272c');
    shape(c, 'M31 58 H36 L37 61 H32Z', '#ff604d');
    oval(c, 19, 65, 5.5, 4.7, '#3b4851');
    oval(c, 19, 65, 3.9, 3.3, '#0d1921');
    shape(c, 'M-15 26 Q-22 21 -29 27 L-31 36 Q-26 41 -21 35 L-13 32Z', '#294355');
    oval(c, -28, 29, 4.5, 4.5, '#fff5db');
    c.restore();
  }
  shape(c, 'M-16 57 Q0 60 16 57 L13 69 Q0 72 -13 69Z', '#fff8e3', '#fff0c0');
  c.textAlign = 'center';
  c.font = '900 11px system-ui';
  c.fillStyle = '#203751';
  c.fillText(spec.number, 0, 67);
  shape(
    c,
    'M-22 36 V27 Q-22 21 -14 21 H14 Q22 21 22 28 V37 Q19 44 0 45 Q-19 44 -22 36Z',
    vertical(c, 21, 45, '#879ba5', '#3b5667', '#1c2c42'),
    '#132637',
    1.3
  );
  shape(c, 'M-15 31 Q0 36 15 31 M-13 36 Q0 41 13 36', null, '#a6c4c38c', 1.5);

  const [head, h] = tile(76, 66);
  h.translate(38, 0);
  if (spec.shape === 'petals') {
    shape(
      h,
      'M19 37 Q34 36 36 47 Q39 61 32 64 L25 61 Q32 56 24 48Z',
      vertical(h, 37, 64, '#67442f', '#432f35', '#392735'),
      '#243346',
      1.2
    );
    shape(h, 'M29 45 Q34 44 36 47 L36 50 Q33 48 29 50Z', '#ffdf6c');
  }
  if (spec.shape === 'fins') {
    shape(
      h,
      'M-25 22 Q-31 15 -32 7 Q-23 6 -16 16Z M25 22 Q31 15 32 7 Q23 6 16 16Z',
      vertical(h, 7, 22, '#f9e5ff', '#a970d3', '#614c92'),
      '#5d487e',
      1.3
    );
  }
  oval(h, -28, 40, 7, 8, spec.skin, 0.18);
  oval(h, 28, 40, 7, 8, spec.skin, -0.18);
  shape(h, 'M-23 36 H23 Q25 52 11 56 Q0 61 -11 56 Q-25 52 -23 36Z', spec.skin, '#6b514851');
  const [rim, helm, shade] = spec.helmet;
  shape(
    h,
    'M-32 33 Q-32 6 -8 4 Q15 0 27 14 Q34 22 33 37 Q31 49 22 53 Q8 59 -15 55 Q-33 50 -32 33Z',
    vertical(h, 6, 55, rim, helm, shade),
    '#22495b',
    1.45
  );
  shape(h, 'M-29 28 Q-25 10 -8 8 Q2 6 13 10 Q-3 10 -13 19 Q-21 27 -29 28Z', '#ffffff8a');
  if (spec.shape === 'stripe' || spec.shape === 'fins') {
    shape(h, 'M-5 5 Q6 3 13 7 Q3 15 3 23 L5 43 L-8 44 L-11 24 Q-12 13 -5 5Z', '#fff7c8ca');
  } else if (spec.shape === 'peak') {
    shape(h, 'M-28 33 Q0 23 30 30 L33 38 Q3 32 -32 41Z', '#fff7dea5');
    shape(h, 'M-16 52 Q-11 43 0 46 Q16 43 19 49 Q7 58 -16 52Z', shade);
  } else {
    shape(h, 'M-23 30 Q-24 12 -10 6 Q-7 24 3 29 Q8 15 22 13 Q23 27 18 35Z', '#efffd3bc');
    shape(h, 'M-12 44 Q0 26 15 35 Q4 42 -12 44Z', shade);
  }
  shape(
    h,
    'M-31 39 Q-22 49 0 50 Q20 51 32 38 Q30 49 21 53 Q4 61 -16 54 Q-27 52 -31 39Z',
    vertical(h, 39, 57, helm, shade, '#223c55')
  );
  oval(h, -25, 41, 4, 6, '#223e57', 0.45);
  oval(h, 25, 41, 4, 6, '#223e57', -0.45);
  shape(h, 'M-7 47 Q0 44 7 47 L5 54 H-5Z', '#f6eed7');
  return { body, head };
}

export function drawKart(ctx, x, y, scale, driver, now, animation, steer, ghost = false) {
  const id = ghost ? 'ghost' : driver;
  if (!pixels.has(id)) pixels.set(id, buildKart(drivers[id] ?? drivers.you));
  const { body, head } = pixels.get(id);
  const step = animation * Math.sin(now * 0.015 + (drivers[id]?.number ?? 0) * 0.4);
  ctx.save();
  ctx.translate(x, y);
  oval(ctx, 1, 2, 60 * scale, 13 * scale, '#273b435e');
  oval(ctx, 0, 0, 49 * scale, 9 * scale, '#1724335c');
  ctx.scale(scale, scale);
  ctx.globalAlpha *= ghost ? 0.72 : 1;
  ctx.translate(0, -Math.abs(step) * 1.8);
  ctx.rotate(steer * 0.032);
  ctx.drawImage(body, -64, -78, 128, 86);
  ctx.translate(steer * 3, -51 + step * 2.75);
  ctx.rotate(steer * 0.09 + step * 0.088);
  ctx.drawImage(head, -38, -58, 76, 66);
  ctx.restore();
}
