// hand-kinematics.js — finger kinematics for the keyboard guide's
// glass hands: joint solving along a finger path and the per-finger
// transforms the renderer applies each frame.
const addVector = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const subVector = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const scaleVector = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const dotVector = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const vectorLength = a => Math.hypot(...a);
const crossVector = (a, b) => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0]
];
const unitVector = a => scaleVector(a, 1 / (vectorLength(a) || 1));
export function solveFinger(path, target) {
  const base = path[0];
  const lengths = path.slice(1).map((joint, i) => vectorLength(subVector(joint, path[i])));
  const maximum = lengths.reduce((total, length) => total + length, 0);
  const delta = subVector(target, base);
  if (vectorLength(delta) >= maximum) {
    const direction = unitVector(delta);
    const joints = [base];
    for (const length of lengths)
      joints.push(addVector(joints.at(-1), scaleVector(direction, length)));
    return joints;
  }

  // FABRIK moves the joints toward the target while preserving each bone length.
  const joints = path.slice();
  for (let iteration = 0; iteration < 12; iteration++) {
    joints[joints.length - 1] = target;
    for (let i = lengths.length - 1; i >= 0; i--) {
      joints[i] = addVector(
        joints[i + 1],
        scaleVector(unitVector(subVector(joints[i], joints[i + 1])), lengths[i])
      );
    }
    joints[0] = base;
    for (let i = 0; i < lengths.length; i++) {
      joints[i + 1] = addVector(
        joints[i],
        scaleVector(unitVector(subVector(joints[i + 1], joints[i])), lengths[i])
      );
    }
    if (vectorLength(subVector(joints.at(-1), target)) < 0.002) break;
  }
  return joints;
}

export function fingerTransforms(rest, pose) {
  return rest.slice(0, -1).map((origin, i) => {
    const from = unitVector(subVector(rest[i + 1], origin));
    const to = unitVector(subVector(pose[i + 1], pose[i]));
    const alignment = dotVector(from, to);
    const axis = crossVector(from, to);
    // A 180° turn has no unique rotation axis. Pick one perpendicular to the bone.
    const turnAxis =
      alignment < -0.99999
        ? unitVector(crossVector(from, Math.abs(from[0]) < 0.8 ? [1, 0, 0] : [0, 1, 0]))
        : null;
    function rotate(value) {
      if (turnAxis) return subVector(scaleVector(turnAxis, 2 * dotVector(turnAxis, value)), value);
      const cross = crossVector(axis, value);
      return addVector(
        addVector(value, cross),
        scaleVector(crossVector(axis, cross), 1 / (1 + alignment))
      );
    }
    return {
      rotate,
      move: point => addVector(pose[i], rotate(subVector(point, origin)))
    };
  });
}
