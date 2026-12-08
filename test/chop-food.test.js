import test from 'node:test';
import assert from 'node:assert/strict';
import { INGREDIENTS } from '../src/recipes.js';
import { chopFoodSize, createChopPiece, disposeChopPiece } from '../src/chop-food.js';

function vertices(piece) {
  const result = [];
  piece.traverse((node) => {
    const position = node.geometry?.getAttribute('position');
    if (position) for (const value of position.array) result.push(value);
  });
  return result;
}

test('every ingredient has finite whole and sliced geometry', () => {
  for (const id of Object.keys(INGREDIENTS)) {
    const size = chopFoodSize(id);
    assert.ok(size.length > 0 && size.height > 0 && size.width > 0, id);
    for (const [a, b] of [[0, 1], [0, .4], [.4, .7], [.7, 1]]) {
      const piece = createChopPiece(id, a, b);
      const values = vertices(piece);
      assert.ok(values.length > 0 && values.every(Number.isFinite), `${id} ${a}-${b}`);
      disposeChopPiece(piece);
    }
  }
});

test('adjacent pieces have matching cross sections at the cut', () => {
  for (const id of Object.keys(INGREDIENTS)) {
    const left = createChopPiece(id, 0, .4);
    const right = createChopPiece(id, .4, 1);
    // The first child is the surface, with 33 vertices per cross-section.
    const l = left.children[0].geometry.getAttribute('position');
    const r = right.children[0].geometry.getAttribute('position');
    for (let i = 0; i < 33; i++) {
      assert.ok(Math.abs(l.getY(l.count - 33 + i) - r.getY(i)) < 1e-6, id);
      assert.ok(Math.abs(l.getZ(l.count - 33 + i) - r.getZ(i)) < 1e-6, id);
    }
    disposeChopPiece(left); disposeChopPiece(right);
  }
});
