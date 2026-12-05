// keyboard3d.js — canvas renderer for the 3D keyboard and glass-hands
// guide used by Foundations and the Performance trainer.
//
// Owns the guide's public interface (createKeyboardGuide: setTarget,
// setHandsVisible, setLayout, flashWrong, playCorrect), the hand geometry
// and the per-frame painter (render() calls drawChassis, drawKeycaps,
// drawReachLine and drawGlassHands in order). Colors live in
// keyboard-palette.js; layout and fingering data in keyboard-layout.js.
import {
  keyboardLayout,
  fingerIndexForKey,
  shiftHandForKeyInLayout,
  shiftMapFor,
  homeKeysFor,
  layoutSpec,
  normalizeLayout
} from './keyboard-layout.js';
import { getPalette, keyColors } from './keyboard-palette.js';

const leftFingerIds = [0, 1, 2, 3, 8];
const rightFingerIds = [7, 6, 5, 4, 9];

export function fingerForKey(key, layout = 'qwerty') {
  return fingerIndexForKey(key, layout);
}

export function shiftHandForKey(key, layout = 'qwerty') {
  return shiftHandForKeyInLayout(key, layout);
}

const SOUND_KEY = '200wpm-foundations-sound';
let audioCtx = null;
function playTone(kind) {
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    audioCtx ??= new Ctx();
    if (audioCtx.state === 'suspended') audioCtx.resume();
    const now = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = kind === 'error' ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(kind === 'error' ? 155 : 460, now);
    osc.frequency.exponentialRampToValueAtTime(
      kind === 'error' ? 98 : 220,
      now + (kind === 'error' ? 0.09 : 0.045)
    );
    gain.gain.setValueAtTime(kind === 'error' ? 0.08 : 0.045, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + (kind === 'error' ? 0.1 : 0.05));
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(now);
    osc.stop(now + (kind === 'error' ? 0.11 : 0.055));
  } catch {
    /* audio is decorative: a failed tone must never interrupt typing */
  }
}

const keyY = key => 0.89 * key.z - 0.18;
const easeInOutCubic = t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

// Mirror axis between F (-1.34) and J (+1.84) is x = +0.25.
const MID_X = 0.25;

// Anatomically proportioned left hand angled naturally (~14° inward from bottom-left wrist).
// Compact knuckle width (~2.45 units) creates tight natural U-webs between fingers (zero flat shelves!),
// while the 4 fingers fan organically onto A (-4.52), S (-3.46), D (-2.40), F (-1.34),
// and the thumb sweeps from the thenar pad cleanly onto Space (-0.44, +1.76).
const LEFT_HAND_SPEC = {
  fingers: [
    // Pinky (id 0) -> A
    { id: 0, kx: -4.02, ky: 1.56, rx: -4.52, ry: -0.18, wb: 0.58, wt: 0.42 },
    // Ring (id 1) -> S
    { id: 1, kx: -3.32, ky: 1.36, rx: -3.46, ry: -0.18, wb: 0.62, wt: 0.46 },
    // Middle (id 2) -> D
    { id: 2, kx: -2.56, ky: 1.28, rx: -2.4, ry: -0.18, wb: 0.65, wt: 0.48 },
    // Index (id 3) -> F
    { id: 3, kx: -1.78, ky: 1.4, rx: -1.34, ry: -0.18, wb: 0.66, wt: 0.48 },
    // Thumb (id 8) -> Space left
    {
      id: 8,
      kx: -1.76,
      ky: 2.66,
      cx: -1.04,
      cy: 2.34,
      rx: -0.44,
      ry: 1.76,
      wb: 0.76,
      wt: 0.52,
      thumb: true
    }
  ]
};

function mirrorX(x, right) {
  return right ? 2 * MID_X - x : x;
}

function buildHandGeometry(right, palmDx, palmDy, reachFingerId, reachTarget, reachAmt, pressDip) {
  const s = right ? -1 : 1;
  const fingerIds = right ? rightFingerIds : leftFingerIds;

  const fingers = LEFT_HAND_SPEC.fingers.map((spec, idx) => {
    const id = fingerIds[idx];
    const kx = mirrorX(spec.kx, right) + palmDx;
    const ky = spec.ky + palmDy;
    const restX = mirrorX(spec.rx, right);
    const restY = spec.ry;

    let tx;
    let ty;
    let isReaching = false;

    if (id === reachFingerId && reachTarget) {
      tx = restX + (reachTarget.x - restX) * reachAmt;
      ty = restY + (reachTarget.y - restY) * reachAmt + pressDip * 0.14;
      isReaching = true;
    } else if (!spec.thumb) {
      // Resting fingers glide gently with the palm while staying relaxed near home keys.
      tx = restX + palmDx * 0.34;
      ty = restY + palmDy * 0.34;
    } else {
      tx = restX + palmDx * 0.58;
      ty = restY + palmDy * 0.5;
    }

    // Subtle organic curvature at mid-finger (slight outward bow when curling down to bottom row).
    let cx;
    let cy;
    if (spec.thumb) {
      cx = mirrorX(spec.cx, right) + palmDx * 0.72 + (isReaching ? (tx - restX) * 0.25 : 0);
      cy = spec.cy + palmDy * 0.62 + (isReaching ? pressDip * 0.06 : 0);
    } else {
      const dx = tx - kx;
      const dy = ty - ky;
      const dist = Math.hypot(dx, dy) || 1;
      const bow = dist < 1.25 ? s * 0.08 : s * 0.025;
      cx = (kx + tx) * 0.5 + bow;
      cy = (ky + ty) * 0.5;
    }

    return {
      id,
      thumb: Boolean(spec.thumb),
      kx,
      ky,
      cx,
      cy,
      tx,
      ty,
      wb: spec.wb,
      wt: spec.wt,
      isReaching
    };
  });

  const pPinky = fingers[0];
  const pRing = fingers[1];
  const pMid = fingers[2];
  const pIndex = fingers[3];
  const pThumb = fingers[4];

  // Angled natural wrist exiting bottom-left (left hand) or bottom-right (right hand).
  const wristOuterX = mirrorX(-4.68, right) + palmDx * 0.45;
  const wristInnerX = mirrorX(-2.28, right) + palmDx * 0.45;
  const wristBottomY = 4.55;

  return {
    fingers,
    pPinky,
    pRing,
    pMid,
    pIndex,
    pThumb,
    wristOuterX,
    wristInnerX,
    wristBottomY
  };
}

function tracePalmPath(ctx, geom, right) {
  const { pPinky, pRing, pMid, pIndex, pThumb, wristOuterX, wristInnerX, wristBottomY } = geom;
  const s = right ? -1 : 1;

  // Compute organic palm contour hugging the tight knuckles + C-curve thumb web + angled wrist.
  const outerKnuckleX = pPinky.kx - s * (pPinky.wb * 0.48);
  const outerKnuckleY = pPinky.ky + 0.04;
  const innerKnuckleX = pIndex.kx + s * (pIndex.wb * 0.48);
  const innerKnuckleY = pIndex.ky + 0.04;

  // Concave thumb-index C-web curving smoothly into thumb inner edge.
  const webDipX = pIndex.kx + s * 0.52;
  const webDipY = pIndex.ky + 0.72;
  const thumbJoinX = pThumb.cx + s * 0.1;
  const thumbJoinY = pThumb.cy + 0.06;

  // Thenar (thumb-side heel) curve down to inner wrist.
  const thenarX = pThumb.kx + s * 0.36;
  const thenarY = pThumb.ky + 0.48;

  // Hypothenar (pinky-side outer palm) gentle natural swell down to outer wrist.
  const hypoX = pPinky.kx - s * 0.4;
  const hypoY = pPinky.ky + 1.18;

  ctx.beginPath();
  ctx.moveTo(wristOuterX, wristBottomY);
  // Outer wrist -> hypothenar curve -> pinky knuckle
  ctx.bezierCurveTo(
    wristOuterX + s * 0.06,
    wristBottomY - 0.85,
    hypoX - s * 0.06,
    hypoY + 0.45,
    outerKnuckleX,
    outerKnuckleY
  );
  // Smooth continuous knuckle arch across pinky -> ring -> middle -> index
  ctx.bezierCurveTo(
    pRing.kx - s * 0.15,
    pRing.ky - 0.1,
    pMid.kx + s * 0.18,
    pMid.ky - 0.12,
    innerKnuckleX,
    innerKnuckleY
  );
  // Index knuckle -> smooth concave C-web -> thumb side
  ctx.bezierCurveTo(
    innerKnuckleX + s * 0.1,
    innerKnuckleY + 0.34,
    webDipX - s * 0.05,
    webDipY - 0.1,
    thumbJoinX,
    thumbJoinY
  );
  // Thumb heel -> thenar curve -> inner wrist
  ctx.bezierCurveTo(
    thumbJoinX - s * 0.1,
    thenarY - 0.12,
    thenarX + s * 0.02,
    thenarY + 0.38,
    wristInnerX,
    wristBottomY
  );
  ctx.closePath();
}

function traceFingerWebs(ctx, geom) {
  // Small rounded fillets between adjacent knuckles so finger valleys form smooth U-curves instead of sharp notches.
  const pairs = [
    [geom.pPinky, geom.pRing],
    [geom.pRing, geom.pMid],
    [geom.pMid, geom.pIndex]
  ];
  for (const [a, b] of pairs) {
    const mx = (a.kx + b.kx) * 0.5;
    const my = (a.ky + b.ky) * 0.5 + 0.02;
    ctx.beginPath();
    ctx.arc(mx, my, 0.24, 0, Math.PI * 2);
    ctx.fill();
  }
}

function traceFingerPath(ctx, f, openBase = false) {
  const dx = f.tx - f.kx;
  const dy = f.ty - f.ky;
  const len = Math.hypot(dx, dy) || 0.001;
  const nx = -dy / len;
  const ny = dx / len;
  const r0 = f.wb * 0.5;
  const r1 = f.wt * 0.5;
  const rMid = r0 * 0.56 + r1 * 0.44;
  const tipAngle = Math.atan2(dy, dx);

  ctx.beginPath();
  if (f.thumb) {
    ctx.moveTo(f.kx + nx * r0, f.ky + ny * r0);
    ctx.quadraticCurveTo(
      f.cx + nx * (r0 * 0.84),
      f.cy + ny * (r0 * 0.84),
      f.tx + nx * r1,
      f.ty + ny * r1
    );
    ctx.arc(f.tx, f.ty, r1, tipAngle + Math.PI / 2, tipAngle - Math.PI / 2, true);
    ctx.quadraticCurveTo(
      f.cx - nx * (r0 * 0.86),
      f.cy - ny * (r0 * 0.86),
      f.kx - nx * r0,
      f.ky - ny * r0
    );
  } else {
    ctx.moveTo(f.kx + nx * r0, f.ky + ny * r0);
    ctx.quadraticCurveTo(f.cx + nx * rMid, f.cy + ny * rMid, f.tx + nx * r1, f.ty + ny * r1);
    ctx.arc(f.tx, f.ty, r1, tipAngle + Math.PI / 2, tipAngle - Math.PI / 2, true);
    ctx.quadraticCurveTo(f.cx - nx * rMid, f.cy - ny * rMid, f.kx - nx * r0, f.ky - ny * r0);
  }
  if (!openBase) {
    ctx.arc(f.kx, f.ky, r0, tipAngle - Math.PI / 2, tipAngle + Math.PI / 2, true);
    ctx.closePath();
  }
}

function drawFingerDetails(ctx, f, color, nailAlpha, jointAlpha) {
  const dx = f.tx - f.kx;
  const dy = f.ty - f.ky;
  const len = Math.hypot(dx, dy) || 0.001;
  const angle = Math.atan2(dy, dx);

  // Subtle dorsal joint crease lines (PIP & DIP) so fingers read unmistakably as human anatomy.
  if (!f.thumb && len > 0.9) {
    const nx = -dy / len;
    const ny = dx / len;
    for (const frac of [0.42, 0.7]) {
      const jx = (1 - frac) * (1 - frac) * f.kx + 2 * (1 - frac) * frac * f.cx + frac * frac * f.tx;
      const jy = (1 - frac) * (1 - frac) * f.ky + 2 * (1 - frac) * frac * f.cy + frac * frac * f.ty;
      const halfW = (f.wb * (1 - frac) + f.wt * frac) * 0.24;
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(jx - nx * halfW, jy - ny * halfW);
      ctx.lineTo(jx + nx * halfW, jy + ny * halfW);
      ctx.strokeStyle = color;
      ctx.lineWidth = 0.032;
      ctx.lineCap = 'round';
      ctx.globalAlpha = jointAlpha;
      ctx.stroke();
      ctx.restore();
    }
  }

  // Subtle top-crescent fingernail rim (never obscures keycap letters underneath).
  const r = f.wt * 0.34;
  ctx.save();
  ctx.translate(f.tx + Math.cos(angle) * (f.wt * 0.06), f.ty + Math.sin(angle) * (f.wt * 0.06));
  ctx.rotate(angle);
  ctx.beginPath();
  ctx.arc(0, 0, r, -Math.PI * 0.42, Math.PI * 0.42);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 0.042;
  ctx.lineCap = 'round';
  ctx.globalAlpha = nailAlpha;
  ctx.stroke();
  ctx.restore();
}

// Intentional null implementation of the keyboard-guide interface, used
// when the canvas has no 2D context (unsupported browser, detached node in
// tests). Callers drive the guide unconditionally; every method is a safe
// no-op by design, not an unfinished stub.
function createNullKeyboardGuide() {
  return {
    setTarget() {
      /* no-op: no canvas to draw on */
    },
    setHandsVisible() {
      /* no-op: no canvas to draw on */
    },
    setLayout() {
      /* no-op: no canvas to draw on */
    },
    flashWrong() {
      /* no-op: no canvas to draw on */
    },
    playCorrect() {
      /* no-op: no canvas to draw on */
    }
  };
}

export function createKeyboardGuide(canvas, initialLayout = 'qwerty') {
  const ctx = canvas.getContext('2d');
  if (!ctx) return createNullKeyboardGuide();
  const handLayer = document.createElement('canvas');
  const hctx = handLayer.getContext('2d');

  let currentLayout = normalizeLayout(initialLayout);
  let spec = layoutSpec(currentLayout);
  let keys = keyboardLayout(currentLayout);
  let homeKeyByFinger = homeKeysFor(currentLayout);
  let activeShiftMap = shiftMapFor(currentLayout);
  const wrap = canvas.closest('.keyboard-wrap');
  const controls = wrap?.querySelector('.keyboard-controls');
  const note = controls?.querySelector(':scope > span');
  const toggleHandsBtn = wrap?.querySelector('#toggle-hands');

  let selected = null;
  let shiftSide = null;
  let rawLabel = null;
  let visible = true;
  let wrongKey = null;
  let wrongUntil = 0;
  let motionStart = 0;
  let animFrame = 0;
  let idleTimer = 0;
  let soundOn = false;
  try {
    soundOn = window.localStorage?.getItem(SOUND_KEY) === '1';
  } catch {
    /* storage unavailable or corrupt: use the in-memory default for this key */
  }

  canvas.dataset.guideRenderer = 'glass-hands-overlay';

  let replayBtn = controls?.querySelector('.guide-replay');
  if (controls && !replayBtn) {
    replayBtn = document.createElement('button');
    replayBtn.type = 'button';
    replayBtn.className = 'guide-replay';
    replayBtn.textContent = 'Replay motion';
    if (toggleHandsBtn) toggleHandsBtn.before(replayBtn);
    else controls.append(replayBtn);
  }
  let soundBtn = controls?.querySelector('.guide-sound');
  if (controls && !soundBtn) {
    soundBtn = document.createElement('button');
    soundBtn.type = 'button';
    soundBtn.className = 'guide-sound';
    soundBtn.setAttribute('aria-pressed', String(soundOn));
    soundBtn.textContent = soundOn ? 'SOUND ON' : 'SOUND OFF';
    if (toggleHandsBtn) toggleHandsBtn.before(soundBtn);
    else controls.append(soundBtn);
  }

  function scheduleIdleHint() {
    clearTimeout(idleTimer);
    if (!selected || !visible) return;
    // Gently re-demonstrate the reach-and-press if the learner pauses on a key for ~2.6s.
    idleTimer = window.setTimeout(() => {
      if (selected && visible && !canvas.hidden) {
        motionStart = performance.now();
        scheduleFrame();
        scheduleIdleHint();
      }
    }, 2600);
  }

  function triggerMotion() {
    motionStart = performance.now();
    scheduleFrame();
    scheduleIdleHint();
  }

  replayBtn?.addEventListener('click', () => triggerMotion());
  soundBtn?.addEventListener('click', () => {
    soundOn = !soundOn;
    soundBtn.setAttribute('aria-pressed', String(soundOn));
    soundBtn.textContent = soundOn ? 'SOUND ON' : 'SOUND OFF';
    try {
      window.localStorage?.setItem(SOUND_KEY, soundOn ? '1' : '0');
    } catch {
      /* storage unavailable or full: keep running with in-memory state */
    }
    if (soundOn) playTone('correct');
  });

  function updateNote() {
    if (!note) return;
    if (!selected) {
      note.textContent = `Translucent hands rest on ${spec.homeLabel.replace(' · ', ' and ')} and reach to each target key.`;
      return;
    }
    const id = fingerForKey(selected.key, currentLayout);
    const home = id >= 0 ? homeKeyByFinger[id] : null;
    if (shiftSide) {
      note.textContent = `Hold ${shiftSide} Shift with your ${shiftSide} pinky while pressing ${selected.label}.`;
    } else if (home && home !== selected.key && selected.key !== ' ') {
      note.textContent = `Reach from ${home.toUpperCase()} to ${selected.label}, then return to home row.`;
    } else if (selected.key === ' ') {
      note.textContent = 'Tap Space lightly with your thumb.';
    } else {
      note.textContent = `Home row key ${selected.label} — press straight down.`;
    }
  }

  function roundedRect(targetCtx, x, y, w, h, r) {
    targetCtx.beginPath();
    targetCtx.roundRect(x, y, w, h, r);
  }

  function renderGlassHand(
    palette,
    right,
    scale,
    w,
    h,
    worldCenterY,
    reachFingerId,
    reachTarget,
    isShiftHand,
    reachAmt,
    pressPhase
  ) {
    let palmDx = 0;
    let palmDy = 0;
    if (reachFingerId >= 0 && reachTarget) {
      const fingerIds = right ? rightFingerIds : leftFingerIds;
      const idx = fingerIds.indexOf(reachFingerId);
      if (idx >= 0) {
        const spec = LEFT_HAND_SPEC.fingers[idx];
        const rx = mirrorX(spec.rx, right);
        const ry = spec.ry;
        const dx = reachTarget.x - rx;
        const dy = reachTarget.y - ry;
        const longReachUp = dy < -1.2;
        const followX = isShiftHand ? 0.56 : longReachUp ? 0.48 : 0.34;
        const followY = isShiftHand ? 0.36 : longReachUp ? 0.58 : 0.34;
        palmDx = Math.max(-1.3, Math.min(1.3, dx * followX)) * reachAmt;
        palmDy = Math.max(-1.24, Math.min(0.45, dy * followY)) * reachAmt;
      }
    }

    const geom = buildHandGeometry(
      right,
      palmDx,
      palmDy,
      reachFingerId,
      reachTarget,
      reachAmt,
      pressPhase
    );

    // 1. Render the unified hand silhouette OPAQUE on handLayer (zero double-alpha knuckle seams!).
    hctx.setTransform(1, 0, 0, 1, 0, 0);
    hctx.clearRect(0, 0, w, h);
    hctx.setTransform(scale, 0, 0, scale, w / 2 - 0.6 * scale, h / 2 - worldCenterY * scale);

    // Soft top-to-wrist glass gradient so the hand feels sculpted and 3D rather than flat cardboard.
    const handGrad = hctx.createLinearGradient(0, -1.2, 0, 4.4);
    handGrad.addColorStop(0, palette.handFill);
    handGrad.addColorStop(0.65, palette.handFill);
    handGrad.addColorStop(1, palette.handShade);
    hctx.fillStyle = handGrad;

    tracePalmPath(hctx, geom, right);
    hctx.fill();
    traceFingerWebs(hctx, geom);
    for (const f of geom.fingers) {
      traceFingerPath(hctx, f);
      hctx.fill();
    }

    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = palette.handAlpha;
    ctx.drawImage(handLayer, 0, 0);
    ctx.restore();

    // 2. Crisp exterior-only frosted contour (destination-out erases all interior strokes).
    hctx.setTransform(1, 0, 0, 1, 0, 0);
    hctx.clearRect(0, 0, w, h);
    hctx.setTransform(scale, 0, 0, scale, w / 2 - 0.6 * scale, h / 2 - worldCenterY * scale);
    hctx.lineJoin = 'round';
    hctx.lineCap = 'round';
    hctx.strokeStyle = palette.handStroke;
    hctx.lineWidth = 0.09;
    tracePalmPath(hctx, geom, right);
    hctx.stroke();
    for (const f of geom.fingers) {
      traceFingerPath(hctx, f);
      hctx.stroke();
    }
    hctx.globalCompositeOperation = 'destination-out';
    hctx.fillStyle = '#000';
    tracePalmPath(hctx, geom, right);
    hctx.fill();
    traceFingerWebs(hctx, geom);
    for (const f of geom.fingers) {
      traceFingerPath(hctx, f);
      hctx.fill();
    }
    hctx.globalCompositeOperation = 'source-over';

    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = palette.handStrokeAlpha;
    ctx.drawImage(handLayer, 0, 0);
    ctx.restore();

    // 3. Draw active/shift finger luminous tint + subtle joint creases + fingertip highlights.
    ctx.save();
    ctx.setTransform(scale, 0, 0, scale, w / 2 - 0.6 * scale, h / 2 - worldCenterY * scale);

    for (const f of geom.fingers) {
      if (f.id === reachFingerId) {
        const fill = isShiftHand ? palette.shiftFingerFill : palette.activeFingerFill;
        const stroke = isShiftHand ? palette.shiftFingerStroke : palette.activeFingerStroke;
        const alpha = isShiftHand ? palette.shiftFingerAlpha : palette.activeFingerAlpha;

        // Smooth translucent gradient blending seamlessly into the palm.
        const grad = ctx.createLinearGradient(f.kx, f.ky, f.tx, f.ty);
        grad.addColorStop(0, 'rgba(0,0,0,0)');
        grad.addColorStop(0.28, fill);
        grad.addColorStop(1, fill);

        traceFingerPath(ctx, f);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = grad;
        ctx.fill();
        ctx.restore();

        // Open U-shaped gradient outline (zero rectangular knuckle seam!).
        const strokeGrad = ctx.createLinearGradient(f.kx, f.ky, f.tx, f.ty);
        strokeGrad.addColorStop(0, 'rgba(0,0,0,0)');
        strokeGrad.addColorStop(0.22, stroke);
        strokeGrad.addColorStop(1, stroke);
        traceFingerPath(ctx, f, true);
        ctx.save();
        ctx.globalAlpha = 0.64;
        ctx.strokeStyle = strokeGrad;
        ctx.lineWidth = 0.048;
        ctx.lineCap = 'round';
        ctx.stroke();
        ctx.restore();

        // Active press ring around the fingertip on press/tap.
        if (pressPhase > 0.02) {
          ctx.beginPath();
          ctx.arc(f.tx, f.ty, f.wt * 0.56 + (1 - pressPhase) * 0.22, 0, Math.PI * 2);
          ctx.strokeStyle = fill;
          ctx.globalAlpha = pressPhase * 0.62;
          ctx.lineWidth = 0.05;
          ctx.stroke();
          ctx.globalAlpha = 1;
        }

        drawFingerDetails(ctx, f, stroke, 0.52, 0.24);
      } else {
        drawFingerDetails(ctx, f, palette.handDetail, 0.24, 0.12);
      }
    }

    ctx.restore();
  }

  // -- Render sections ---------------------------------------------------
  // render() is a painter's algorithm: chassis, keycaps, reach line, then
  // the glass hands over the top. Each section below is one step of that
  // sequence, in draw order; they share the closure's canvas state.

  function drawChassis(palette) {
    // Keyboard chassis & recessed plate.
    roundedRect(ctx, -7.88, -2.68, 16.96, 5.14, 0.28);
    ctx.fillStyle = palette.chassis;
    ctx.fill();
    ctx.strokeStyle = palette.chassisBorder;
    ctx.lineWidth = 0.045;
    ctx.stroke();

    roundedRect(ctx, -7.68, -2.52, 16.56, 4.82, 0.2);
    ctx.fillStyle = palette.plate;
    ctx.fill();
  }

  function drawKeycaps(palette, pressPhase, wrongProgress, shiftTargetObj, homeKeyObj) {
    // 1. Draw every keycap cleanly underneath the translucent glass hands.
    for (const key of keys)
      drawKeycap(key, palette, pressPhase, wrongProgress, shiftTargetObj, homeKeyObj);
  }

  function drawKeycap(key, palette, pressPhase, wrongProgress, shiftTargetObj, homeKeyObj) {
    const isTarget = key === selected;
    const isShiftTarget = key === shiftTargetObj;
    const isWrong = Boolean(wrongProgress > 0 && key.key && key.key === wrongKey);
    const y = keyY(key);
    const pressOffset = isTarget || isShiftTarget ? pressPhase * 0.08 : 0;
    const kx = key.x - key.width / 2 + 0.05;
    const kw = key.width - 0.1;
    const kh = 0.72;
    const ky = y - 0.38;
    const colors = keyColors(palette, {
      wrong: isWrong,
      target: isTarget,
      shift: isShiftTarget,
      hasKey: Boolean(key.key)
    });

    roundedRect(ctx, kx, ky + 0.07, kw, kh, 0.11);
    ctx.fillStyle = colors.side;
    ctx.fill();

    roundedRect(ctx, kx, ky + pressOffset, kw, kh, 0.11);
    ctx.fillStyle = colors.face;
    ctx.fill();

    if (!isTarget && !isShiftTarget && !isWrong) {
      ctx.strokeStyle = palette.keyBorder;
      ctx.lineWidth = 0.025;
      ctx.stroke();
    }

    // Subtle finger-zone color bar along bottom edge of typable keys.
    if (key.key && !isTarget && !isWrong) {
      const fid = fingerForKey(key.key, currentLayout);
      if (fid >= 0) {
        const barW = Math.min(kw - 0.24, key.key === ' ' ? 2.4 : kw - 0.24);
        roundedRect(ctx, key.x - barW / 2, ky + kh - 0.105 + pressOffset, barW, 0.055, 0.028);
        ctx.fillStyle = palette.zones[fid];
        ctx.globalAlpha = key === homeKeyObj ? 0.85 : 0.42;
        ctx.fill();
        ctx.globalAlpha = 1;
      }
    }

    // Tactile homing bumps on index-finger anchors (F/J, T/N, or U/H).
    if (key.anchor) {
      roundedRect(ctx, key.x - 0.15, ky + kh - 0.19 + pressOffset, 0.3, 0.042, 0.02);
      ctx.fillStyle = isTarget ? palette.targetInk : palette.bump;
      ctx.globalAlpha = isTarget ? 0.65 : 0.85;
      ctx.fill();
      ctx.globalAlpha = 1;
    }

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = colors.ink;
    ctx.font =
      (key.label.length > 1 ? '600 0.20px' : '700 0.31px') + ' "DM Sans", system-ui, sans-serif';
    const isShiftedSymbol = Boolean(rawLabel && rawLabel in activeShiftMap);
    const displayLabel = isTarget && isShiftedSymbol ? rawLabel : key.label;
    ctx.fillText(displayLabel, key.x, ky + kh * 0.46 + pressOffset);
  }

  function drawReachLine(palette, homeKeyObj, isReach) {
    // Subtle reach line when hands are hidden.
    if (selected && isReach && homeKeyObj && !visible) {
      const hx = homeKeyObj.x;
      const hy = keyY(homeKeyObj) - 0.02;
      const tx = selected.x;
      const ty = keyY(selected) - 0.02;
      const vx = tx - hx;
      const vy = ty - hy;
      const dist = Math.hypot(vx, vy) || 1;
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(hx + (vx / dist) * 0.3, hy + (vy / dist) * 0.3);
      ctx.lineTo(tx - (vx / dist) * 0.32, ty - (vy / dist) * 0.32);
      ctx.strokeStyle = palette.arc;
      ctx.lineWidth = 0.06;
      ctx.setLineDash([0.13, 0.1]);
      ctx.lineCap = 'round';
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawGlassHands(palette, frame) {
    const {
      scale,
      w,
      h,
      worldCenterY,
      activeFingerId,
      shiftFingerId,
      shiftTargetObj,
      reachAmt,
      pressPhase
    } = frame;
    const leftTarget =
      activeFingerId >= 0 && leftFingerIds.includes(activeFingerId) && selected
        ? { x: selected.key === ' ' ? -0.44 : selected.x, y: keyY(selected) }
        : shiftSide === 'left' && shiftTargetObj
          ? { x: shiftTargetObj.x + 0.36, y: keyY(shiftTargetObj) }
          : null;
    const leftReachId =
      activeFingerId >= 0 && leftFingerIds.includes(activeFingerId)
        ? activeFingerId
        : shiftSide === 'left'
          ? shiftFingerId
          : -1;
    const leftIsShift =
      shiftSide === 'left' && !(activeFingerId >= 0 && leftFingerIds.includes(activeFingerId));

    const rightTarget =
      activeFingerId >= 0 && rightFingerIds.includes(activeFingerId) && selected
        ? { x: selected.key === ' ' ? 0.94 : selected.x, y: keyY(selected) }
        : shiftSide === 'right' && shiftTargetObj
          ? { x: shiftTargetObj.x - 0.24, y: keyY(shiftTargetObj) }
          : null;
    const rightReachId =
      activeFingerId >= 0 && rightFingerIds.includes(activeFingerId)
        ? activeFingerId
        : shiftSide === 'right'
          ? shiftFingerId
          : -1;
    const rightIsShift =
      shiftSide === 'right' && !(activeFingerId >= 0 && rightFingerIds.includes(activeFingerId));

    renderGlassHand(
      palette,
      false,
      scale,
      w,
      h,
      worldCenterY,
      leftReachId,
      leftTarget,
      leftIsShift,
      reachAmt,
      pressPhase
    );
    renderGlassHand(
      palette,
      true,
      scale,
      w,
      h,
      worldCenterY,
      rightReachId,
      rightTarget,
      rightIsShift,
      reachAmt,
      pressPhase
    );
  }

  function render(now = performance.now()) {
    animFrame = 0;
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.round(canvas.clientWidth * ratio);
    const h = Math.round(canvas.clientHeight * ratio);
    if (!w || !h) return;
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    if (handLayer.width !== w || handLayer.height !== h) {
      handLayer.width = w;
      handLayer.height = h;
    }

    const night = document.documentElement.dataset.siteTheme === 'night';
    const palette = getPalette(night);

    const worldW = 17.6;
    const worldH = visible ? 7.2 : 5.65;
    const worldCenterY = visible ? 0.72 : -0.06;
    const scale = Math.min(w / worldW, h / worldH);

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = palette.stageBg;
    ctx.fillRect(0, 0, w, h);

    ctx.setTransform(scale, 0, 0, scale, w / 2 - 0.6 * scale, h / 2 - worldCenterY * scale);

    // Clear 2-stage motion:
    // 0..340ms: finger glides smoothly from home row -> target keycap
    // 320..620ms: visible press-down tap onto the keycap + ripple
    const elapsed = motionStart ? now - motionStart : 9999;
    const animActive = elapsed >= 0 && elapsed < 660;
    const reachAmt = animActive ? easeInOutCubic(Math.min(1, elapsed / 340)) : 1;
    const pressT = Math.max(0, Math.min(1, (elapsed - 260) / 340));
    const pressPhase = elapsed >= 260 && elapsed < 600 ? Math.sin(pressT * Math.PI) : 0;

    // Wrong key flash decay.
    const wrongProgress = wrongKey && now < wrongUntil ? (wrongUntil - now) / 340 : 0;
    if (wrongProgress <= 0) wrongKey = null;

    drawChassis(palette);

    const activeFingerId = selected ? fingerForKey(selected.key, currentLayout) : -1;
    const shiftFingerId = shiftSide === 'left' ? 0 : shiftSide === 'right' ? 7 : -1;
    const shiftTargetObj = shiftSide ? keys.find(k => k.id === `shift-${shiftSide}`) : null;
    const homeChar = activeFingerId >= 0 ? homeKeyByFinger[activeFingerId] : null;
    const homeKeyObj = homeChar ? keys.find(k => k.key === homeChar) : null;
    const isReach = Boolean(
      selected && homeKeyObj && homeKeyObj !== selected && selected.key !== ' '
    );

    drawKeycaps(palette, pressPhase, wrongProgress, shiftTargetObj, homeKeyObj);

    drawReachLine(palette, homeKeyObj, isReach);

    if (visible) {
      drawGlassHands(palette, {
        scale,
        w,
        h,
        worldCenterY,
        activeFingerId,
        shiftFingerId,
        shiftTargetObj,
        reachAmt,
        pressPhase
      });
    }

    if (animActive || wrongProgress > 0) {
      scheduleFrame();
    }
  }

  function scheduleFrame() {
    if (animFrame) return;
    animFrame = window.requestAnimationFrame(render);
  }

  new ResizeObserver(() => render()).observe(canvas);
  const themeObserver = new MutationObserver(() => render());
  themeObserver.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['data-site-theme']
  });

  updateNote();
  render();

  let lastTargetValue = null;

  function applyTarget(value) {
    lastTargetValue = value;
    let base = null;
    let nextShift = null;
    let nextRaw = null;
    if (value && typeof value === 'object') {
      base = value.key || null;
      nextShift = value.shift || null;
      nextRaw = value.rawKey || null;
    } else if (typeof value === 'string' && value.length) {
      nextRaw = value;
      nextShift = shiftHandForKey(value, currentLayout);
      base = activeShiftMap[value] || value.toLowerCase();
    }
    const next = base ? keys.find(k => k.key && k.key === base) || null : null;
    selected = next;
    shiftSide = nextShift;
    rawLabel = nextRaw;
    updateNote();
    if (selected) {
      triggerMotion();
    } else {
      clearTimeout(idleTimer);
      render();
    }
  }

  return {
    setLayout(nextLayout) {
      const normalized = normalizeLayout(nextLayout);
      if (normalized === currentLayout) return;
      currentLayout = normalized;
      spec = layoutSpec(currentLayout);
      keys = keyboardLayout(currentLayout);
      homeKeyByFinger = homeKeysFor(currentLayout);
      activeShiftMap = shiftMapFor(currentLayout);
      wrongKey = null;
      applyTarget(lastTargetValue);
    },
    setTarget(value) {
      applyTarget(value);
    },
    setHandsVisible(value) {
      visible = Boolean(value);
      canvas.classList.toggle('hands-hidden', !visible);
      if (visible && selected) scheduleIdleHint();
      else clearTimeout(idleTimer);
      render();
    },
    flashWrong(key) {
      if (!key) return;
      const base = activeShiftMap[key] || key.toLowerCase();
      wrongKey = base;
      wrongUntil = performance.now() + 340;
      if (soundOn) playTone('error');
      scheduleFrame();
    },
    playCorrect() {
      if (soundOn) playTone('correct');
    }
  };
}
