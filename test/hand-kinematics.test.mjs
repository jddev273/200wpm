import assert from 'node:assert/strict';
import test from 'node:test';
import { solveFinger, fingerTransforms } from '../src/hand-kinematics.js';

const rest = [
  [0, 1, 2],
  [0, 1.4, 1],
  [0, 1.0, 0.5],
  [0, 0.7, 0]
];
const distance = (a, b) => Math.hypot(...a.map((value, i) => value - b[i]));
for (const target of [
  [0.3, 0.7, 0],
  [0.5, 0.7, 0.5],
  [0, 0, -20]
]) {
  test('Finger segments preserve their lengths for ' + target, () => {
    const pose = solveFinger(rest, target);
    assert.deepEqual(pose[0], rest[0]);
    const transforms = fingerTransforms(rest, pose);
    transforms.forEach(({ move }, i) => {
      assert.ok(Math.abs(distance(pose[i], pose[i + 1]) - distance(rest[i], rest[i + 1])) < 1e-8);
      assert.ok(distance(move(rest[i + 1]), pose[i + 1]) < 1e-8);
    });
    if (distance(target, rest[0]) < 2) assert.ok(distance(pose.at(-1), target) < 0.035);
  });
}
