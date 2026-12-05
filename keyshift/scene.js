// scene.js — the Type Rivals race scene: the pseudo-3D road, kart
// placement and camera rendering drawn each frame by game.js.
import { drawKart } from './kart-art.js';
import { clamp } from '../src/util.js';
const lerp = (a, b, t) => a + (b - a) * t;
const mixRgb = (a, b, t) =>
  `rgb(${Math.round(lerp(a[0], b[0], t))} ${Math.round(lerp(a[1], b[1], t))} ${Math.round(lerp(a[2], b[2], t))})`;
const curbLight = [245, 235, 224];
const curbRed = [223, 91, 80];
const curbMid = [234, 163, 152];
const farSlices = [96, 108, 124, 144, 168, 198, 236, 280];
const colors = ['#ffb740', '#fd7163', '#5dd7c6', '#edda71', '#9b83e4'];
const skyAt = 0.44;
const cameraHeight = 6.4;
const locations = [
  ['sunbreak-coast', '#a6ba559f', '#8da743eb', '#627c39'],
  ['vineyard-hills', '#c2ad668a', '#ac994ceb', '#806737'],
  ['moonlight-marina', '#3b797c90', '#3d6558ed', '#224852'],
  ['lighthouse-cup', '#b2ba6e8a', '#9ead62eb', '#687e56']
];
const roadWidth = 13.1;
const playerDepth = 19.7;

function noise(n) {
  const value = Math.sin(n * 74.71 + 23.17) * 53251;
  return value - Math.floor(value);
}

export function racerDepth(gap) {
  // Let karts fall out of the forward camera instead of pinning them beside the player.
  return playerDepth + gap * (gap < 0 ? 0.32 : 0.72);
}

export function racerOpacity(depth, near) {
  return clamp((depth - near) / 2.8, 0, 1) * clamp((255 - depth) / 45, 0, 1);
}

export function raceScene(canvas) {
  const ctx = canvas.getContext('2d');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const touch = matchMedia('(pointer: coarse)');
  const landscapes = new Map();
  let w = 0,
    h = 0,
    last = -Infinity,
    shownGaps = new Map();
  let data = {
    meters: 0,
    playerMeters: 0,
    boost: false,
    ghosts: [],
    velocity: 0,
    active: false,
    course: 0
  };
  let roadside, roadsideTheme;
  function landscape(name) {
    if (!landscapes.has(name)) {
      const image = new Image();
      image.onload = () => draw(performance.now(), true);
      const assetBase = location.pathname.startsWith('/rivals')
        ? '/rivals/assets/'
        : '/keyshift/assets/';
      image.src = assetBase + name + '.webp';
      landscapes.set(name, image);
    }
    return landscapes.get(name);
  }

  function resize() {
    const dpr = Math.min(
      devicePixelRatio || 1,
      touch.matches ? 1.25 : 1.4,
      1550 / Math.max(canvas.clientWidth, 1)
    );
    const width = Math.round(canvas.clientWidth * dpr),
      height = Math.round(canvas.clientHeight * dpr);
    if (!width || !height || (width === w && height === h)) return;
    w = canvas.width = width;
    h = canvas.height = height;
    roadside = null;
    draw(performance.now(), true);
  }
  function polygon(points, fill) {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.moveTo(points[0][0], points[0][1]);
    for (let i = 1; i < points.length; i++) ctx.lineTo(points[i][0], points[i][1]);
    ctx.closePath();
    ctx.fill();
  }
  function line(a, b, stroke, width) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(a[0], a[1]);
    ctx.lineTo(b[0], b[1]);
    ctx.stroke();
  }
  function ellipse(x, y, rx, ry, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  function draw(now, force = false) {
    if (!w || !h || (!force && now - last < 25)) return;
    const dt = Math.min(0.12, (now - last) / 1000);
    last = now;
    const motion = !reduced.matches;
    const travel = data.meters;
    const horizon = h * skyAt,
      fy = h * 1.13,
      fx = Math.min(fy, w * 0.61);
    const hasRace = data.finish != null;
    const hasGhost = data.ghosts.some(entry => entry.replay);
    const center = w * 0.5 + (hasRace && !data.tour && !hasGhost ? (2.783 * fx) / playerDepth : 0);
    const phase = (data.course ?? 0) * 0.96;
    const roadCenter = z =>
      Math.sin(z * 0.01 + phase) * 31 + Math.sin(z * 0.023 + phase * 0.86) * 7;
    const heading = (roadCenter(travel + 18) - roadCenter(travel - 18)) / 36;
    const bendAt = z => roadCenter(travel + z) - roadCenter(travel) - z * heading;
    const reference = bendAt(playerDepth);
    const project = (x, y, z) => [
      center + ((x + bendAt(z) - reference) * fx) / z,
      horizon + ((cameraHeight - y) * fy) / z,
      fy / z
    ];
    const strip = (x0, x1, z0, z1, fill) =>
      polygon(
        [project(x0, 0, z0), project(x1, 0, z0), project(x1, 0, z1), project(x0, 0, z1)],
        fill
      );

    function drawBackdrop() {
      const land = landscape(scenery);
      if (!roadside || roadsideTheme !== theme) {
        roadside = ctx.createLinearGradient(0, horizon, 0, h);
        roadside.addColorStop(0, '#aab45b00');
        roadside.addColorStop(0.32, grassLight);
        roadside.addColorStop(0.65, grass);
        roadside.addColorStop(1, grassDark);
        roadsideTheme = theme;
      }
      if (land.naturalWidth) {
        const scale = Math.max(w / land.width, h / land.height) * 1.055;
        const iw = land.width * scale,
          ih = land.height * scale;
        const offset = clamp(
          (w - iw) * (0.44 + Math.sin(phase) * 0.075) - (motion ? heading * h * 0.14 : 0),
          w - iw,
          0
        );
        ctx.drawImage(land, offset, (h - ih) * 0.36, iw, ih);
      } else {
        ctx.fillStyle = '#86cde4';
        ctx.fillRect(0, 0, w, horizon);
        ctx.fillStyle = '#adc263';
        ctx.fillRect(0, horizon, w, h);
      }
      ctx.fillStyle = roadside;
      ctx.fillRect(0, horizon, w, h - horizon);
    }

    function drawRoadSurface() {
      const near = (cameraHeight * fy) / (h - horizon) - 0.3;
      const breaks = [near];
      for (let z = Math.max(2, Math.ceil((travel + near) / 2) * 2 - travel); z < 96; z += 2) {
        if (z > near + 0.02) breaks.push(z);
      }
      for (const z of farSlices) if (z > breaks.at(-1) + 0.02) breaks.push(z);
      for (let i = breaks.length - 1; i > 0; i--) {
        const a = breaks[i - 1],
          bRaw = breaks[i],
          b = bRaw + 0.1,
          mid = (a + bRaw) * 0.5;
        const chunk = Math.floor((travel + mid) / 2);
        const grain = clamp((84 - mid) / 44, 0, 1);
        const curbMix = clamp((94 - mid) / 46, 0, 1);
        const shade = clamp(
          Math.round((theme === 2 ? 51 : 75) + mid * 0.25 + noise(chunk) * 3 * grain),
          theme === 2 ? 52 : 76,
          133
        );
        strip(
          -roadWidth,
          roadWidth,
          a,
          b,
          'rgb(' + shade + ' ' + (shade + 8) + ' ' + (shade + 18) + ')'
        );
        const curbColor =
          curbMix <= 0
            ? 'rgb(234 163 152)'
            : mixRgb(curbMid, chunk % 2 ? curbLight : curbRed, curbMix);
        const edgeAlpha = 0.56 * clamp((245 - mid) / 105, 0, 1);
        for (const side of [-1, 1]) {
          strip(roadWidth * side, (roadWidth + 1.08) * side, a, b, curbColor);
          strip((roadWidth + 1.08) * side, (roadWidth + 1.51) * side, a, b, '#cabb78');
          if (edgeAlpha > 0.01)
            strip(
              (roadWidth - 0.29) * side,
              roadWidth * side,
              a,
              b,
              'rgba(247,231,195,' + edgeAlpha.toFixed(3) + ')'
            );
        }
      }
      for (let z = Math.floor((travel + 155) / 10) * 10 - travel; z > near; z -= 10) {
        const dashAlpha = clamp((155 - z) / 65, 0, 1) * 0.67;
        if (dashAlpha > 0.02)
          strip(-0.083, 0.083, z, z + 4.5, 'rgba(255,237,173,' + dashAlpha.toFixed(3) + ')');
      }
      return near;
    }

    function drawGates() {
      const checkLine = data.finish == null ? Infinity : data.finish + playerDepth - travel;
      if (hasRace) gate(checkLine, 'FINISH', '#d54e4e');
      for (const checkpoint of (data.checkpoints ?? []).slice().reverse())
        gate(
          checkpoint.meters + playerDepth - travel,
          checkpoint.name.toUpperCase(),
          checkpoint.color,
          false
        );
      if (travel < 12) gate(playerDepth + 4.5 - travel, 'START', '#d54e4e');
    }

    function collectProps(items) {
      const propFade = z => clamp((256 - z) / 58, 0, 1);
      for (let n = Math.floor((travel + 256) / 7); n * 7 - travel > near; n--) {
        const z = n * 7 - travel;
        const alpha = propFade(z);
        if (alpha <= 0.02) continue;
        for (const side of [-1, 1]) {
          if (n % 3 !== 1)
            items.push({
              z,
              draw: () => {
                ctx.globalAlpha = alpha;
                barrier(z, side, n);
                ctx.globalAlpha = 1;
              }
            });
          if ((n + (side + 1)) % 3 === 0) {
            const treeAlpha = propFade(z + 2.2);
            if (treeAlpha > 0.02)
              items.push({
                z: z + 2.2,
                draw: () => {
                  ctx.globalAlpha = treeAlpha;
                  foliage(z + 2.2, side, n * 2 + side);
                  ctx.globalAlpha = 1;
                }
              });
          }
        }
        if (n % 29 === 12)
          items.push({
            z,
            draw: () => {
              ctx.globalAlpha = alpha;
              bunting(z);
              ctx.globalAlpha = 1;
            }
          });
      }
    }

    function collectRacers(items, labels) {
      const player = { id: 'you', lane: data.duel ? -0.78 : 0, color: '#ffcb81', name: 'You' };
      const field = hasRace || data.active ? [...data.ghosts, player] : [player];
      for (const racer of field) {
        const yours = racer === player,
          id = racer.id ?? 'ghost';
        const gap = yours ? 0 : racer.meters - data.playerMeters;
        const previous = shownGaps.get(id) ?? gap;
        const shown = data.active ? previous + (gap - previous) * Math.min(1, dt * 7) : gap;
        shownGaps.set(id, shown);
        const z = racerDepth(shown),
          opacity = racerOpacity(z, near);
        if (!opacity) continue;
        // Four karts fill the grid evenly. A ghost gets its own fifth lane.
        const gridLane =
          hasRace && !data.tour && !hasGhost
            ? racer.lane === -2
              ? -1.65
              : racer.lane - 0.55
            : racer.lane;
        const position = project(gridLane * 5.06, 0, z),
          scale = position[2] * 0.037;
        if (position[0] < -64 * scale || position[0] > w + 64 * scale) continue;
        items.push({
          z,
          draw: () => {
            const steer = motion
              ? clamp((bendAt(z + 3) - bendAt(z - 3)) * 1.27, -1, 1)
              : clamp((bendAt(z + 3) - bendAt(z - 3)) * 0.45, -0.4, 0.4);
            const animated = data.active ? clamp(data.velocity / 29 + (yours ? 0 : 0.35), 0, 1) : 0;
            ctx.globalAlpha = opacity;
            drawKart(
              ctx,
              position[0],
              position[1],
              scale,
              id === 'you' && data.paint ? data.paint : id,
              now,
              animated,
              steer,
              racer.replay
            );
            ctx.globalAlpha = 1;
            if (!yours || hasRace) labels.push({ racer, position, scale, opacity });
          }
        });
      }
    }

    function drawLabels(labels) {
      for (const { racer, position, scale, opacity } of labels) {
        const size = clamp(h * 0.028, 9, 15);
        ctx.font = '800 ' + size + 'px system-ui';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const name = racer.name.toUpperCase(),
          width = ctx.measureText(name).width + 13;
        const x = clamp(position[0], width / 2 + 3, w - width / 2 - 3),
          y = position[1] - scale * 106 - size * 0.55;
        ctx.globalAlpha = opacity;
        ctx.fillStyle = '#19394aef';
        ctx.beginPath();
        ctx.roundRect(x - width / 2, y - size * 0.72, width, size * 1.46, 4);
        ctx.fill();
        ctx.fillStyle = racer.color;
        ctx.fillText(name, x, y);
        ctx.globalAlpha = 1;
      }
    }

    function drawBoostStreaks() {
      if (motion && data.active && data.boost) {
        const progress = travel * 0.7;
        for (let i = 0; i < 19; i++) {
          const z = near + ((((noise(i + 21) * 88 - progress) % 88) + 88) % 88);
          const x = (noise(i + 341) - 0.5) * 46;
          const p = project(x, 0.24 + noise(i + 81) * 1.5, z);
          line(
            p,
            [p[0] + (p[0] - w * 0.5) * 0.038, p[1] + p[2] * 0.4],
            '#fff6c9a0',
            Math.max(1, p[2] * 0.04)
          );
        }
      }
    }

    const theme = data.division ?? 0,
      [scenery, grassLight, grass, grassDark] = locations[theme];
    drawBackdrop();

    const near = drawRoadSurface();

    function barrier(z, side, n) {
      const x = side * (roadWidth + 2),
        back = z + 2.15,
        col = colors[((n % colors.length) + colors.length) % colors.length];
      strip(x, x + side * 1.2, z, back, '#30443b3d');
      const face = [
        project(x, 0, z),
        project(x + side * 0.86, 0, z),
        project(x + side * 0.86, 0.86, z),
        project(x, 0.86, z)
      ];
      polygon(face, col);
      polygon(
        [face[3], face[2], project(x + side * 0.86, 0.86, back), project(x, 0.86, back)],
        '#fff1cf'
      );
      polygon([face[0], face[3], project(x, 0.86, back), project(x, 0, back)], '#5b826e');
    }
    function foliage(z, side, n) {
      const x = side * (roadWidth + 4 + noise(n * 3) * 5),
        tall = noise(n + 5) > 0.43;
      const height = tall ? 3.6 + noise(n + 11) * 2.2 : 1.2 + noise(n + 19);
      const base = project(x, 0, z),
        c = project(x, height, z),
        k = c[2];
      ellipse(base[0] + k * 0.4, base[1], k * (tall ? 1.24 : 1.52), k * 0.28, '#44552e55');
      if (tall) line(base, c, '#805940', Math.max(1, k * 0.22));
      ellipse(
        c[0] + k * 0.09,
        c[1] + k * 0.19,
        k * (tall ? 1.42 : 1.37),
        k * (tall ? 0.8 : 1),
        tall ? '#477438' : '#5a863b'
      );
      ellipse(
        c[0] - k * 0.2,
        c[1] - k * 0.18,
        k * (tall ? 1.28 : 1.17),
        k * (tall ? 0.64 : 0.78),
        tall ? '#73a448' : '#87ae42'
      );
      ellipse(c[0] - k * 0.51, c[1] - k * 0.39, k * 0.63, k * 0.35, '#add15a');
      if (!tall)
        for (let i = 0; i < 4; i++) {
          const color = n % 2 ? '#ff958c' : '#ffe690';
          ellipse(
            c[0] + (noise(i + n * 2) - 0.5) * k * 1.65,
            c[1] + (noise(i + n * 7) - 0.58) * k * 1.05,
            k * 0.13,
            k * 0.1,
            color
          );
        }
    }
    function bunting(z) {
      const a = project(-15.1, 6.2, z),
        b = project(15.1, 6.2, z),
        k = a[2];
      for (const side of [-1, 1]) {
        const base = project(side * 15.1, 0, z),
          top = side < 0 ? a : b;
        line(base, top, '#fff2c9', Math.max(1, k * 0.19));
        ellipse(top[0], top[1], k * 0.19, k * 0.19, '#fbab3e');
      }
      ctx.strokeStyle = '#fff4ce';
      ctx.lineWidth = Math.max(1, k * 0.027);
      ctx.beginPath();
      ctx.moveTo(a[0], a[1]);
      ctx.quadraticCurveTo((a[0] + b[0]) / 2, a[1] + k * 1.05, b[0], b[1]);
      ctx.stroke();
      for (let j = 0; j < 15; j++) {
        const t = 0.035 + j * 0.065,
          x = a[0] + (b[0] - a[0]) * t,
          y = a[1] + 2 * t * (1 - t) * k * 1.05;
        const ripple = motion && data.active ? Math.sin(now * 0.008 + j) * k * 0.12 : 0;
        polygon(
          [
            [x, y],
            [x + k * 0.94, y + k * 0.06],
            [x + k * 0.51 + ripple, y + k * 0.73]
          ],
          colors[j % colors.length]
        );
      }
    }
    function gate(z, label, color, checkered = true) {
      if (z < near || z > 250) return;
      const alpha = clamp((250 - z) / 45, 0, 1);
      if (alpha <= 0.02) return;
      ctx.save();
      ctx.globalAlpha = alpha;
      if (!checkered) strip(-roadWidth, roadWidth, z, z + 0.52, color);
      if (checkered)
        for (let row = 0; row < 2; row++)
          for (let col = 0; col < 16; col++) {
            const a = (col / 8 - 1) * roadWidth,
              b = ((col + 1) / 8 - 1) * roadWidth;
            strip(
              a,
              b,
              z + row * 0.77,
              z + (row + 1) * 0.77,
              (row + col) % 2 ? '#fff8de' : '#263443'
            );
          }
      if (z < 17) {
        ctx.restore();
        return;
      }
      const height = label === 'SIGNAL BRIDGE' ? 8 : 6.8;
      const a = project(-roadWidth - 0.5, height, z),
        b = project(roadWidth + 0.5, height, z),
        k = a[2];
      for (const side of [-1, 1]) {
        const x = side * (roadWidth + 0.5),
          top = side < 0 ? a : b;
        const base = project(x, 0, z);
        line(base, top, color, Math.max(2, k * 0.72));
        line(
          [base[0] - k * 0.14, base[1]],
          [top[0] - k * 0.14, top[1]],
          '#ffab76',
          Math.max(1, k * 0.19)
        );
      }
      line(a, b, color, Math.max(4, k * 1.18));
      line([a[0], a[1] - k * 0.48], [b[0], b[1] - k * 0.48], '#ffc389', Math.max(1, k * 0.125));
      if (k > 2) {
        ctx.font = '900 ' + Math.max(9, k * 0.85) + 'px system-ui';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#fff8dc';
        ctx.fillText(label, (a[0] + b[0]) / 2, a[1] + k * 0.025);
      }
      ctx.restore();
    }

    drawGates();

    const items = [];
    collectProps(items);

    const labels = [];
    collectRacers(items, labels);

    items.sort((a, b) => b.z - a.z);
    for (const item of items) item.draw();
    drawLabels(labels);

    drawBoostStreaks();
  }
  function update(next, now, immediate = false) {
    data = next;
    if (immediate) shownGaps = new Map();
    draw(now, immediate);
  }
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  resize();
  return { update, resize };
}
