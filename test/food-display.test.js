import test from 'node:test';
import assert from 'node:assert/strict';
import { INGREDIENTS, RECIPES } from '../src/recipes.js';
import { createFoodMorsel } from '../src/food-morsel.js';
import { createDish } from '../src/world.js';

test('every solid ingredient can make a recognizable morsel', () => {
  for (const id of Object.keys(INGREDIENTS).filter(id => id !== 'broth')) {
    const morsel = createFoodMorsel(id);
    assert.equal(morsel.userData.ingredientId, id);
    assert.ok(morsel.children[0].children.length > 0, id);
  }
});

test('all recipe IDs and custom plates show their actual ingredients', () => {
  for (const id of [...RECIPES.map(r => r.id), 'custom']) {
    const dish = createDish(id, ['broth', 'tomato', 'mushroom', 'herb'], ['boil']);
    const parts = dish.userData.revealPieces;
    assert.ok(parts.length >= 4, id);
    for (const ingredient of ['tomato', 'mushroom', 'herb']) {
      assert.ok(parts.some(p => p.object.userData.ingredientId === ingredient), `${id}: ${ingredient}`);
    }
    assert.equal(dish.userData.hot, true);
  }
});

test('broth-only and cold dishes have sensible reveal components', () => {
  const soup = createDish('custom', ['broth'], ['boil']);
  assert.equal(soup.userData.revealPieces.length, 1);
  const salad = createDish('garden_salad', ['carrot', 'tomato', 'herb'], ['stir']);
  assert.equal(salad.userData.hot, false);
  assert.equal(salad.userData.revealPieces.length, 6);
});
