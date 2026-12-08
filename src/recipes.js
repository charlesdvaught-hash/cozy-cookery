// Ingredients with prep/cook properties and flavor tags for flexible recipes
export const INGREDIENTS = {
  broth:    { name: 'Broth',    emoji: '🥣', color: 0xe6b86a, tags: ['liquid', 'base'],     needsChop: false },
  potato:   { name: 'Potato',   emoji: '🥔', color: 0xd9b382, tags: ['veggie', 'hearty'],   needsChop: true },
  carrot:   { name: 'Carrot',   emoji: '🥕', color: 0xff7b29, tags: ['veggie', 'savory'],   needsChop: true },
  onion:    { name: 'Onion',    emoji: '🧅', color: 0xe8d5b7, tags: ['veggie', 'savory'],   needsChop: true },
  tomato:   { name: 'Tomato',   emoji: '🍅', color: 0xe84135, tags: ['veggie', 'savory'],   needsChop: true },
  mushroom: { name: 'Mushroom', emoji: '🍄', color: 0xb88b68, tags: ['veggie', 'savory'],   needsChop: true },
  herb:     { name: 'Herbs',    emoji: '🌿', color: 0x5ab847, tags: ['savory', 'aromatic'], needsChop: true },
  butter:   { name: 'Butter',   emoji: '🧈', color: 0xffe066, tags: ['fat', 'savory'],      needsChop: false },
  bread:    { name: 'Bread',    emoji: '🍞', color: 0xd99b52, tags: ['grain', 'base'],      needsChop: false },
  egg:      { name: 'Egg',      emoji: '🥚', color: 0xfff3d6, tags: ['protein', 'dairy'],   needsChop: false },
  cheese:   { name: 'Cheese',   emoji: '🧀', color: 0xffd23f, tags: ['dairy', 'savory'],    needsChop: true },
  beef:     { name: 'Beef',     emoji: '🥩', color: 0xc94a4a, tags: ['protein', 'hearty'],  needsChop: true },
  chicken:  { name: 'Chicken',  emoji: '🍗', color: 0xe6b07e, tags: ['protein', 'hearty'],  needsChop: true },
  tofu:     { name: 'Tofu',     emoji: '🧊', color: 0xf7f2e7, tags: ['protein', 'light'],   needsChop: true },
};

// Discoverable recipes — some exact, some flexible with category slots
export const RECIPES = [
  {
    id: 'protein_stew',
    name: 'Hearty Stew',
    emoji: '🍲',
    color: 0xc96a32,
    method: 'boil',
    hint: 'Broth + Potato + a Savory veggie + a Protein (Boiled)',
    dynamicName: (ings) => {
      const p = ings.find(i => INGREDIENTS[i]?.tags.includes('protein'));
      return p ? `${INGREDIENTS[p].name} Stew` : 'Hearty Stew';
    },
    match: (ings, methods) => {
      const hasBroth = ings.includes('broth');
      const hasPotato = ings.includes('potato');
      const hasSavory = ings.some(i => i !== 'broth' && i !== 'potato' && INGREDIENTS[i]?.tags.includes('savory'));
      const hasProtein = ings.some(i => INGREDIENTS[i]?.tags.includes('protein'));
      return hasBroth && hasPotato && hasSavory && hasProtein && methods.includes('boil');
    },
  },
  {
    id: 'garden_soup',
    name: 'Cozy Garden Soup',
    emoji: '🥣',
    color: 0xe08a44,
    method: 'boil',
    hint: 'Broth + 2 Veggies or Herbs (Boiled)',
    match: (ings, methods) => {
      const veggies = ings.filter(i => INGREDIENTS[i]?.tags.includes('veggie') || i === 'herb');
      return ings.includes('broth') && veggies.length >= 2 && methods.includes('boil');
    },
  },
  {
    id: 'mushroom_risotto',
    name: 'Creamy Mushroom Pot',
    emoji: '🍄',
    color: 0xb88b68,
    method: 'boil',
    hint: 'Broth + Mushroom + Butter + Cheese (Boiled)',
    match: (ings, methods) =>
      ings.includes('broth') && ings.includes('mushroom') && ings.includes('butter') && ings.includes('cheese') && methods.includes('boil'),
  },
  {
    id: 'egg_toast',
    name: 'Sunny Egg Toast',
    emoji: '🍳',
    color: 0xf4b942,
    method: 'cook',
    hint: 'Bread + Egg + Butter (Cooked in skillet)',
    match: (ings, methods) =>
      ings.includes('bread') && ings.includes('egg') && ings.includes('butter') && methods.includes('cook'),
  },
  {
    id: 'herb_toast',
    name: 'Garlic Herb Toast',
    emoji: '🥖',
    color: 0xd99b52,
    method: 'cook',
    hint: 'Bread + Butter + Herbs (Cooked in skillet)',
    match: (ings, methods) =>
      ings.includes('bread') && ings.includes('butter') && ings.includes('herb') && methods.includes('cook'),
  },
  {
    id: 'grilled_cheese',
    name: 'Golden Grilled Cheese',
    emoji: '🧀',
    color: 0xffd23f,
    method: 'cook',
    hint: 'Bread + Cheese + Butter (Cooked in skillet)',
    match: (ings, methods) =>
      ings.includes('bread') && ings.includes('cheese') && ings.includes('butter') && methods.includes('cook'),
  },
  {
    id: 'omelette',
    name: 'Fluffy Omelette',
    emoji: '🥘',
    color: 0xf7c948,
    method: 'cook',
    hint: 'Egg + Cheese + a Savory veggie (Cooked in skillet)',
    match: (ings, methods) => {
      const hasSavory = ings.some(i => i !== 'egg' && i !== 'cheese' && INGREDIENTS[i]?.tags.includes('savory'));
      return ings.includes('egg') && ings.includes('cheese') && hasSavory && methods.includes('cook');
    },
  },
  {
    id: 'seared_protein',
    name: 'Herb-Seared Skillet',
    emoji: '🥩',
    color: 0xc94a4a,
    method: 'cook',
    hint: 'Any Protein + Butter + Herbs (Cooked in skillet)',
    dynamicName: (ings) => {
      const p = ings.find(i => INGREDIENTS[i]?.tags.includes('protein'));
      return p ? `Herb-Seared ${INGREDIENTS[p].name}` : 'Herb-Seared Skillet';
    },
    match: (ings, methods) => {
      const hasProtein = ings.some(i => INGREDIENTS[i]?.tags.includes('protein'));
      return hasProtein && ings.includes('butter') && ings.includes('herb') && methods.includes('cook');
    },
  },
  {
    id: 'stir_fry',
    name: 'Savory Stir-Fry',
    emoji: '🥢',
    color: 0x7ab855,
    method: 'cook',
    hint: 'Protein + 2 Veggies (Cooked in skillet)',
    match: (ings, methods) => {
      const hasProtein = ings.some(i => INGREDIENTS[i]?.tags.includes('protein'));
      const veggies = ings.filter(i => INGREDIENTS[i]?.tags.includes('veggie'));
      return hasProtein && veggies.length >= 2 && methods.includes('cook');
    },
  },
  {
    id: 'garden_salad',
    name: 'Fresh Garden Salad',
    emoji: '🥗',
    color: 0x74c64b,
    method: 'stir',
    hint: '3 Chopped Veggies/Herbs (Mixed in bowl, no heat)',
    match: (ings, methods) => {
      const veggies = ings.filter(i => INGREDIENTS[i]?.tags.includes('veggie') || i === 'herb');
      return veggies.length >= 3 && methods.includes('stir') && !methods.includes('cook') && !methods.includes('boil');
    },
  },
];

export function evaluateDish(ingredients, methods) {
  for (const recipe of RECIPES) {
    if (recipe.match(ingredients, methods)) {
      const title = recipe.dynamicName ? recipe.dynamicName(ingredients) : recipe.name;
      return {
        discoveredId: recipe.id,
        name: title,
        emoji: recipe.emoji,
        color: recipe.color,
        isKnown: true,
      };
    }
  }
  return {
    discoveredId: null,
    name: 'Cozy Homemade Creation',
    emoji: '🍽️',
    color: 0xe6b86a,
    isKnown: false,
  };
}

export const FRIENDS = [
  {
    id: 'maple',
    name: 'Maple',
    emoji: '🦊',
    palette: { shirt: 0xd97a54, hair: 0x8c4a27, skin: 0xf5d0b5 },
    greeting: "Good morning! The garden smelled lovely today.",
    wants: [
      { text: "I've been craving something with carrots…", check: (ings) => ings.includes('carrot') },
      { text: "Something fresh and garden-y sounds wonderful.", check: (ings) => ings.some(i => ['carrot','tomato','herb','mushroom'].includes(i)) },
    ],
    quotes: [
      "This tasted like rainy days at my grandmother's.",
      "So fresh! You can really taste the care you put in.",
    ],
    gifts: ['carrot', 'herb', 'tomato'],
  },
  {
    id: 'barnaby',
    name: 'Barnaby',
    emoji: '🐻',
    palette: { shirt: 0x6b8e6b, hair: 0x5c4033, skin: 0xe6b89c },
    greeting: "Hello, friend! What's simmering in your kitchen?",
    wants: [
      { text: "I feel like a nice hearty dish today.", check: (ings) => ings.some(i => ['beef','chicken','potato','tofu'].includes(i)) },
      { text: "Something warm and comforting would be lovely.", check: (_ings, methods) => methods.includes('boil') || methods.includes('cook') },
    ],
    quotes: [
      "Warm right down to my toes. Thank you!",
      "A true comfort meal. I'll remember this one.",
    ],
    gifts: ['potato', 'broth', 'mushroom'],
  },
  {
    id: 'pip',
    name: 'Pip',
    emoji: '🐰',
    palette: { shirt: 0xf2b880, hair: 0xf7e7ce, skin: 0xffe0cc },
    greeting: "Hi there! I just finished my morning walk.",
    wants: [
      { text: "Ooh, something golden and toasty sounds nice!", check: (ings) => ings.includes('bread') || ings.includes('cheese') },
      { text: "Surprise me! Anything homemade is a treat.", check: () => true },
    ],
    quotes: [
      "Golden, cozy, and made with love!",
      "You always know how to brighten my day.",
    ],
    gifts: ['bread', 'butter', 'egg', 'cheese'],
  },
];
