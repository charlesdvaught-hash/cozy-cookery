import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { RECIPES, FRIENDS, evaluateDish } from '../src/recipes.js';
import { getDishModelSpec } from '../src/models.js';

const publicDir = path.resolve(import.meta.dirname, '..', 'public');

test('baker and every townsfolk guest model file exists in public/models', () => {
  assert.ok(fs.existsSync(path.join(publicDir, 'models/characters/cozy-villager-baker.glb')));
  assert.ok(FRIENDS.length >= 16, 'expected expanded townsfolk roster');
  for (const friend of FRIENDS) {
    assert.ok(friend.model, `${friend.id} missing model path`);
    const full = path.join(publicDir, friend.model);
    assert.ok(fs.existsSync(full), `missing model for ${friend.id}: ${full}`);
  }
});

test('every known recipe maps to an existing dish GLB', () => {
  for (const recipe of RECIPES) {
    const spec = getDishModelSpec(recipe.id, ['chicken']);
    assert.ok(spec, `missing dish spec for ${recipe.id}`);
    const full = path.join(publicDir, spec.path);
    assert.ok(fs.existsSync(full), `missing dish GLB for ${recipe.id}: ${full}`);
  }
  assert.equal(getDishModelSpec('custom', ['bread']), null);
});

test('new recipes match cleanly without colliding with existing recipes', () => {
  assert.equal(evaluateDish(['bread', 'tomato', 'cheese'], ['cook']).discoveredId, 'cozy_pizza');
  assert.equal(evaluateDish(['bread', 'beef', 'onion'], ['cook']).discoveredId, 'street_taco');
  assert.equal(evaluateDish(['bread', 'butter', 'egg'], ['stir', 'cook']).discoveredId, 'buttery_croissant');
  assert.equal(evaluateDish(['bread', 'butter', 'egg'], ['cook']).discoveredId, 'egg_toast');
  assert.equal(evaluateDish(['bread', 'cheese', 'butter'], ['cook']).discoveredId, 'grilled_cheese');
});

test('dish GLB families cover ingredient variants via dynamicName', () => {
  const sweet = evaluateDish(['bread', 'butter'], ['stir', 'cook']);
  assert.equal(sweet.discoveredId, 'sweet_rolls');
  assert.equal(sweet.name, 'Warm Sweet Rolls');
  assert.equal(evaluateDish(['bread', 'butter', 'cheese'], ['stir', 'cook']).name, 'Cheese Sweet Rolls');
  assert.equal(evaluateDish(['bread', 'butter', 'herb'], ['stir', 'cook']).name, 'Herbed Sweet Rolls');
  assert.equal(evaluateDish(['bread', 'butter', 'egg', 'cheese'], ['stir', 'cook']).name, 'Custard Sweet Rolls');

  const pancakes = evaluateDish(['egg', 'butter'], ['stir', 'cook']);
  assert.equal(pancakes.discoveredId, 'pancake_stack');
  assert.equal(evaluateDish(['egg', 'butter', 'potato'], ['stir', 'cook']).name, 'Potato Pancakes');

  assert.equal(evaluateDish(['mushroom', 'butter'], ['cook']).discoveredId, 'garlic_mushrooms');
  assert.equal(evaluateDish(['mushroom', 'butter', 'cheese'], ['cook']).name, 'Cheesy Mushroom Bake');
  assert.equal(evaluateDish(['cheese', 'butter'], ['cook']).discoveredId, 'cheese_wheel');
  assert.equal(evaluateDish(['cheese', 'butter', 'herb'], ['cook']).name, 'Herb-Melted Cheese Wheel');

  assert.equal(evaluateDish(['bread', 'beef'], ['cook']).discoveredId, 'hot_dog');
  assert.equal(evaluateDish(['bread', 'tofu'], ['cook']).name, 'Garden Veggie Dog');
  assert.equal(evaluateDish(['bread', 'beef', 'onion'], ['cook']).discoveredId, 'street_taco');
});

test('townsfolk dialogue stays lighthearted and upbeat', () => {
  const forbidden = /\b(tired|exhausted|long day|worn out|weary)\b/i;
  for (const friend of FRIENDS) {
    const lines = [friend.greeting, ...friend.wants.map((w) => w.text), ...friend.quotes];
    for (const line of lines) {
      assert.equal(forbidden.test(line), false, `weary line in ${friend.id}: "${line}"`);
    }
  }
});
