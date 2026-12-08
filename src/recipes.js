// Recipe + ingredient data for Cozy Cookery 3D.

export const INGREDIENTS = {
  carrot:  { name: 'Carrot',  emoji: '🥕', prep: 'chop', chops: 3, color: 0xe07b39 },
  tomato:  { name: 'Tomato',  emoji: '🍅', prep: 'chop', chops: 3, color: 0xe04a3a },
  lettuce: { name: 'Lettuce', emoji: '🥬', prep: 'chop', chops: 2, color: 0x7cb342 },
  bread:   { name: 'Bread',   emoji: '🍞', prep: 'cook', cookTime: 6, color: 0xd9a05b },
  egg:     { name: 'Egg',     emoji: '🥚', prep: 'cook', cookTime: 5, color: 0xf5e6c8 },
  patty:   { name: 'Patty',   emoji: '🥩', prep: 'cook', cookTime: 7, color: 0x8a5a3b },
  cheese:  { name: 'Cheese',  emoji: '🧀', prep: 'none', color: 0xf2b84b },
};

export const INGREDIENT_ORDER = ['carrot', 'tomato', 'lettuce', 'bread', 'egg', 'patty', 'cheese'];

export const RECIPES = [
  { id: 'salad',    name: 'Garden Salad', emoji: '🥗', ingredients: ['carrot', 'tomato', 'lettuce'],               price: 9,  day: 1 },
  { id: 'toast',    name: 'Toast & Egg',  emoji: '🍞', ingredients: ['bread', 'egg'],                               price: 8,  day: 1 },
  { id: 'burger',   name: 'Burger',       emoji: '🍔', ingredients: ['bread', 'patty', 'cheese', 'lettuce'],       price: 14, day: 2 },
  { id: 'omelette', name: 'Omelette',     emoji: '🍳', ingredients: ['egg', 'cheese', 'tomato'],                    price: 11, day: 3 },
];

export function findRecipe(ids) {
  const sorted = [...ids].sort().join(',');
  return RECIPES.find(r => [...r.ingredients].sort().join(',') === sorted) || null;
}

export function dayConfig(n) {
  return {
    duration: 90 + Math.min(30, n * 5),
    goal: 40 + n * 25,
    spawn: Math.max(4.5, 9.5 - n * 0.7),
    patience: Math.max(30, 52 - n * 2.5),
  };
}
