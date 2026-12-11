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
    id: 'cozy_pizza',
    name: 'Cozy Flatbread Pizza',
    emoji: '🍕',
    color: 0xe85a3c,
    method: 'cook',
    hint: 'Bread + Tomato + Cheese (Cooked in skillet)',
    match: (ings, methods) =>
      ings.includes('bread') && ings.includes('tomato') && ings.includes('cheese') && methods.includes('cook'),
  },
  {
    id: 'street_taco',
    name: 'Crispy Street Taco',
    emoji: '🌮',
    color: 0xf0a842,
    method: 'cook',
    hint: 'Bread + a Protein + Tomato or Onion (Cooked in skillet)',
    match: (ings, methods) => {
      const hasProtein = ings.some(i => INGREDIENTS[i]?.tags.includes('protein'));
      const hasTopping = ings.includes('tomato') || ings.includes('onion');
      return ings.includes('bread') && hasProtein && hasTopping && methods.includes('cook');
    },
  },
  {
    id: 'buttery_croissant',
    name: 'Flaky Golden Croissant',
    emoji: '🥐',
    color: 0xe6a64c,
    method: 'cook',
    hint: 'Bread + Butter + Egg (Stirred, then cooked in skillet)',
    match: (ings, methods) =>
      ings.includes('bread') && ings.includes('butter') && ings.includes('egg') &&
      ings.every((i) => ['bread', 'butter', 'egg'].includes(i)) &&
      methods.includes('stir') && methods.includes('cook'),
  },
  {
    id: 'sweet_rolls',
    name: 'Warm Sweet Rolls',
    emoji: '🥧',
    color: 0xd98a4f,
    method: 'cook',
    hint: 'Bread + Butter (Stirred, then cooked in skillet)',
    dynamicName: (ings) => {
      if (ings.includes('egg')) return 'Custard Sweet Rolls';
      if (ings.includes('cheese')) return 'Cheese Sweet Rolls';
      if (ings.includes('herb')) return 'Herbed Sweet Rolls';
      return 'Warm Sweet Rolls';
    },
    match: (ings, methods) =>
      ings.includes('bread') && ings.includes('butter') && methods.includes('stir') && methods.includes('cook'),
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
  {
    id: 'garlic_mushrooms',
    name: 'Garlic Butter Mushrooms',
    emoji: '🍄',
    color: 0x9c7a52,
    method: 'cook',
    hint: 'Mushroom + Butter (Cooked in skillet)',
    dynamicName: (ings) => {
      if (ings.includes('cheese')) return 'Cheesy Mushroom Bake';
      if (ings.includes('egg')) return 'Hearty Mushroom Skillet';
      if (ings.includes('herb')) return 'Herbed Mushrooms';
      return 'Garlic Butter Mushrooms';
    },
    match: (ings, methods) =>
      ings.includes('mushroom') && ings.includes('butter') && methods.includes('cook'),
  },
  {
    id: 'cheese_wheel',
    name: 'Melty Cheese Wheel',
    emoji: '🫕',
    color: 0xffb63d,
    method: 'cook',
    hint: 'Cheese + Butter (Cooked in skillet)',
    dynamicName: (ings) =>
      ings.includes('herb') ? 'Herb-Melted Cheese Wheel' : 'Melty Cheese Wheel',
    match: (ings, methods) =>
      ings.includes('cheese') && ings.includes('butter') && methods.includes('cook'),
  },
  {
    id: 'hot_dog',
    name: 'Cozy Hot Dog',
    emoji: '🌭',
    color: 0xd96b43,
    method: 'cook',
    hint: 'Bread + Beef, Chicken, or Tofu (Cooked in skillet)',
    dynamicName: (ings) => {
      if (ings.includes('tofu')) return 'Garden Veggie Dog';
      if (ings.includes('chicken')) return 'Chicken Dog';
      if (ings.includes('cheese')) return 'Cheesy Hot Dog';
      return 'Cozy Hot Dog';
    },
    match: (ings, methods) =>
      ings.includes('bread') && ings.some((i) => ['beef', 'chicken', 'tofu'].includes(i)) && methods.includes('cook'),
  },
  {
    id: 'pancake_stack',
    name: 'Fluffy Pancake Stack',
    emoji: '🥞',
    color: 0xf4c04a,
    method: 'cook',
    hint: 'Egg + Butter (Stirred, then cooked in skillet)',
    dynamicName: (ings) => {
      if (ings.includes('potato')) return 'Potato Pancakes';
      if (ings.includes('mushroom')) return 'Mushroom Pancakes';
      return 'Fluffy Pancake Stack';
    },
    match: (ings, methods) =>
      ings.includes('egg') && ings.includes('butter') && methods.includes('stir') && methods.includes('cook'),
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
    id: 'farmer',
    name: 'Sam the Farmer',
    role: 'Farmer',
    emoji: '🌾',
    model: 'models/characters/cozy-villager-farmer.glb',
    palette: { shirt: 0x6b8e6b, hair: 0x5c4033, skin: 0xe6b89c },
    greeting: "I can't wait for my seeds to sprout! It's so exciting!",
    wants: [
      { text: "I can't wait for my seeds to sprout! A hearty potato dish would hit the spot!", check: (ings) => ings.includes('potato') },
      { text: "Nothing like the satisfaction of a job well done — how about something warm and boiled?", check: (_ings, methods) => methods.includes('boil') },
    ],
    quotes: [
      "Nothing like the satisfaction of a job well done — and a meal this good!",
      "Tastes like sunshine right out of the fields!",
    ],
    gifts: ['potato', 'carrot', 'onion'],
  },
  {
    id: 'gardener',
    name: 'Maple the Gardener',
    role: 'Gardener',
    emoji: '🌻',
    model: 'models/characters/cozy-villager-gardener.glb',
    palette: { shirt: 0xd97a54, hair: 0x8c4a27, skin: 0xf5d0b5 },
    greeting: "Every flowerbed is blooming in bright colors today!",
    wants: [
      { text: "My carrot patch is thriving! I'd love something with carrots or fresh herbs.", check: (ings) => ings.includes('carrot') || ings.includes('herb') },
      { text: "The garden smells amazing — something fresh with colorful veggies sounds wonderful!", check: (ings) => ings.filter(i => INGREDIENTS[i]?.tags.includes('veggie')).length >= 2 },
    ],
    quotes: [
      "Fresh herbs make every single day feel like a celebration!",
      "So bright and crisp — you really let the garden shine!",
    ],
    gifts: ['herb', 'tomato', 'carrot'],
  },
  {
    id: 'fisherman',
    name: 'Barnaby the Fisherman',
    role: 'Fisherman',
    emoji: '🎣',
    model: 'models/characters/cozy-villager-fisherman.glb',
    palette: { shirt: 0x4f7fa6, hair: 0x6e5a47, skin: 0xe8bfa0 },
    greeting: "The lake was sparkling like glass this morning!",
    wants: [
      { text: "Breezy morning by the dock! A steaming bowl with broth sounds grand!", check: (ings) => ings.includes('broth') },
      { text: "Nothing beats lakeside stories and something warm and savory!", check: (ings, methods) => (methods.includes('boil') || methods.includes('cook')) && ings.some(i => INGREDIENTS[i]?.tags.includes('savory')) },
    ],
    quotes: [
      "Warm right down to my boots — best catch of the day!",
      "Now that's a trophy-worthy meal, friend!",
    ],
    gifts: ['broth', 'onion', 'herb'],
  },
  {
    id: 'grandma',
    name: 'Nana Rose',
    role: 'Grandma',
    emoji: '🧶',
    model: 'models/characters/cozy-villager-grandma.glb',
    palette: { shirt: 0xc97b96, hair: 0xe5e1dc, skin: 0xf5d4bd },
    greeting: "The whole street smells wonderful from your kitchen, dear!",
    wants: [
      { text: "I'm knitting a sunny yellow scarf! Something golden and buttery would be lovely.", check: (ings) => ings.includes('butter') },
      { text: "A cozy soup or stew always brings everyone together, doesn't it?", check: (_ings, methods) => methods.includes('boil') },
    ],
    quotes: [
      "Good food shared with good friends is the sweetest joy!",
      "You've got a heart of gold and hands to match, dear!",
    ],
    gifts: ['butter', 'bread', 'egg'],
  },
  {
    id: 'grandpa',
    name: 'Grandpa Arthur',
    role: 'Grandpa',
    emoji: '☕',
    model: 'models/characters/cozy-villager-grandpa.glb',
    palette: { shirt: 0x8b6f52, hair: 0xdad6d0, skin: 0xefc9ad },
    greeting: "Blue skies and a crisp breeze — what a grand morning!",
    wants: [
      { text: "Nothing beats golden toasted bread and melty cheese on a bright day!", check: (ings) => ings.includes('bread') && ings.includes('cheese') },
      { text: "A classic skillet dish always puts a spring in my step!", check: (_ings, methods) => methods.includes('cook') },
    ],
    quotes: [
      "You've got the magic touch — this is pure sunshine on a plate!",
      "Hoo-wee, that's the kind of cooking that makes a whole town smile!",
    ],
    gifts: ['cheese', 'bread', 'potato'],
  },
  {
    id: 'painter',
    name: 'Pip the Painter',
    role: 'Painter',
    emoji: '🎨',
    model: 'models/characters/cozy-villager-painter.glb',
    palette: { shirt: 0xf2b880, hair: 0xf7e7ce, skin: 0xffe0cc },
    greeting: "I just mixed the happiest shade of marigold yellow!",
    wants: [
      { text: "I'm inspired by bright reds and greens today — how about tomato or herbs?", check: (ings) => ings.includes('tomato') || ings.includes('herb') },
      { text: "Surprise me with a colorful homemade creation — I love culinary art!", check: (ings) => ings.length >= 3 },
    ],
    quotes: [
      "This dish looks like a masterpiece straight off the canvas!",
      "What a palette of flavors — bravo, chef!",
    ],
    gifts: ['tomato', 'cheese', 'egg'],
  },
  {
    id: 'librarian',
    name: 'Clara the Librarian',
    role: 'Librarian',
    emoji: '📚',
    model: 'models/characters/cozy-villager-librarian.glb',
    palette: { shirt: 0x736b92, hair: 0x5c3c28, skin: 0xf4cfb6 },
    greeting: "I just found the coziest storybook for tonight's reading!",
    wants: [
      { text: "I read a charming chapter about woodland mushrooms — got anything with mushrooms?", check: (ings) => ings.includes('mushroom') },
      { text: "Something warm and aromatic with herbs sounds like pure poetry!", check: (ings) => ings.includes('herb') },
    ],
    quotes: [
      "This deserves a whole chapter in the town's favorite cookbook!",
      "A five-star classic from the very first bite!",
    ],
    gifts: ['mushroom', 'herb', 'bread'],
  },
  {
    id: 'hiker',
    name: 'Rowan the Hiker',
    role: 'Hiker',
    emoji: '🥾',
    model: 'models/characters/cozy-villager-hiker.glb',
    palette: { shirt: 0x5a8f5e, hair: 0x6b4423, skin: 0xe7bc9e },
    greeting: "The view from the ridge was breathtaking today!",
    wants: [
      { text: "Fresh mountain air makes everything taste better — bring on a hearty protein!", check: (ings) => ings.some(i => INGREDIENTS[i]?.tags.includes('protein')) },
      { text: "A warm, filling skillet or stew is the ultimate trail celebration!", check: (ings, methods) => (methods.includes('cook') || methods.includes('boil')) && ings.some(i => INGREDIENTS[i]?.tags.includes('hearty')) },
    ],
    quotes: [
      "This tastes like a sunny picnic on top of the mountain!",
      "Peak flavor! Ready for the next adventure!",
    ],
    gifts: ['mushroom', 'potato', 'chicken'],
  },
  {
    id: 'blacksmith',
    name: 'Garrick the Blacksmith',
    role: 'Blacksmith',
    emoji: '🔨',
    model: 'models/characters/cozy-villager-blacksmith.glb',
    palette: { shirt: 0x5d576b, hair: 0x3b2c26, skin: 0xd9a886 },
    greeting: "My forge is singing and the sparks are dancing today!",
    wants: [
      { text: "I love the sound of a hot skillet! Sear me up some beef or chicken!", check: (ings, methods) => methods.includes('cook') && (ings.includes('beef') || ings.includes('chicken')) },
      { text: "Nothing beats bold heat — something sizzling straight from the pan!", check: (_ings, methods) => methods.includes('cook') },
    ],
    quotes: [
      "Sizzling perfection! You've got real craft in those hands!",
      "Forged in flavor — now that's a masterpiece!",
    ],
    gifts: ['beef', 'butter', 'onion'],
  },
  {
    id: 'doctor',
    name: 'Dr. Mei',
    role: 'Doctor',
    emoji: '🩺',
    model: 'models/characters/cozy-villager-doctor.glb',
    palette: { shirt: 0x7cb9c4, hair: 0x2b2628, skin: 0xf2ccb0 },
    greeting: "Everyone in town is smiling and healthy this week!",
    wants: [
      { text: "Crisp greens and veggies are my favorite cheer-up — something fresh or stirred?", check: (ings) => ings.filter(i => INGREDIENTS[i]?.tags.includes('veggie') || i === 'herb').length >= 2 },
      { text: "A light tofu or garden veggie dish sounds wonderfully refreshing!", check: (ings) => ings.includes('tofu') || ings.includes('tomato') },
    ],
    quotes: [
      "Wholesome, bright, and full of good energy — ten out of ten!",
      "Good food really is the happiest medicine!",
    ],
    gifts: ['tofu', 'herb', 'carrot'],
  },
  {
    id: 'firefighter',
    name: 'Blaze the Firefighter',
    role: 'Firefighter',
    emoji: '🚒',
    model: 'models/characters/cozy-villager-firefighter.glb',
    palette: { shirt: 0xd64933, hair: 0x4a3222, skin: 0xe3b393 },
    greeting: "We polished the red truck till it shines like an apple!",
    wants: [
      { text: "The crew loves a hot, hearty skillet dish — fire it up, chef!", check: (_ings, methods) => methods.includes('cook') },
      { text: "Something piping hot with savory veggies and protein sounds awesome!", check: (ings) => ings.some(i => INGREDIENTS[i]?.tags.includes('protein')) && ings.some(i => INGREDIENTS[i]?.tags.includes('savory')) },
    ],
    quotes: [
      "Now that's a five-alarm flavor celebration!",
      "Whoa, that's hot-off-the-skillet perfection!",
    ],
    gifts: ['tomato', 'beef', 'cheese'],
  },
  {
    id: 'mail_carrier',
    name: 'Sunny the Mail Carrier',
    role: 'Mail Carrier',
    emoji: '📬',
    model: 'models/characters/cozy-villager-mail-carrier.glb',
    palette: { shirt: 0x4a77b5, hair: 0x8a5832, skin: 0xf4ccae },
    greeting: "So many postcards and happy letters to deliver today!",
    wants: [
      { text: "Just delivered a stack of birthday cards! Something toasty with bread sounds delightful!", check: (ings) => ings.includes('bread') },
      { text: "A bright egg dish is the cheeriest stop on my route!", check: (ings) => ings.includes('egg') },
    ],
    quotes: [
      "Special delivery of pure joy — right on time!",
      "Signed, sealed, and deliciously delivered!",
    ],
    gifts: ['bread', 'egg', 'butter'],
  },
  {
    id: 'teacher',
    name: 'Ms. Penny',
    role: 'Teacher',
    emoji: '✏️',
    model: 'models/characters/cozy-villager-teacher.glb',
    palette: { shirt: 0xe09f56, hair: 0x6b3e26, skin: 0xf0c4a8 },
    greeting: "The kids drew pictures of your cafe in art class today!",
    wants: [
      { text: "We learned about how cheese is made today — I'd love something cheesy!", check: (ings) => ings.includes('cheese') },
      { text: "Something golden with egg or bread earns an instant gold star!", check: (ings) => ings.includes('egg') || ings.includes('bread') },
    ],
    quotes: [
      "Gold star, full marks, and extra credit for flavor!",
      "An A+ treat — I can't wait to tell the class!",
    ],
    gifts: ['cheese', 'egg', 'tomato'],
  },
  {
    id: 'shopkeeper',
    name: 'Theo the Shopkeeper',
    role: 'Shopkeeper',
    emoji: '🛎️',
    model: 'models/characters/cozy-villager-shopkeeper.glb',
    palette: { shirt: 0x6c8c78, hair: 0x45352b, skin: 0xeec4a5 },
    greeting: "Our little square is bustling with friendly faces today!",
    wants: [
      { text: "Everyone's buzzing about your specials — surprise me with anything buttery or cheesy!", check: (ings) => ings.includes('butter') || ings.includes('cheese') },
      { text: "Cook up your favorite signature dish — I love seeing what's new!", check: () => true },
    ],
    quotes: [
      "If I could bottle this cozy feeling, it'd be a bestseller!",
      "Top-shelf quality, neighbor — absolute perfection!",
    ],
    gifts: ['butter', 'cheese', 'broth'],
  },
  {
    id: 'kid',
    name: 'Milo',
    role: 'Town Kid',
    emoji: '🪁',
    model: 'models/characters/cozy-villager-kid.glb',
    palette: { shirt: 0xf27d52, hair: 0x5a3a22, skin: 0xf6d3b8 },
    greeting: "Look! I learned how to skip a stone four whole times!",
    wants: [
      { text: "Ooh! Can I have something super cheesy and toasty?!", check: (ings) => ings.includes('cheese') || ings.includes('bread') },
      { text: "Anything you cook is awesome — surprise me!", check: () => true },
    ],
    quotes: [
      "Whoa, this is the YUMMIEST thing ever! Can I tell my friends?!",
      "Best chef in the whole wide world!!",
    ],
    gifts: ['cheese', 'egg', 'carrot'],
  },
  {
    id: 'market_vendor',
    name: 'Hazel the Market Vendor',
    role: 'Market Vendor',
    emoji: '🧺',
    model: 'models/characters/cozy-villager-market-vendor.glb',
    palette: { shirt: 0xc87556, hair: 0x4f2e1f, skin: 0xe6b594 },
    greeting: "The morning baskets are bursting with the brightest harvest!",
    wants: [
      { text: "The onions and tomatoes look incredible today — toss one in a dish for me!", check: (ings) => ings.includes('onion') || ings.includes('tomato') },
      { text: "Show off our fresh local veggies — boiled, stirred, or sizzled!", check: (ings) => ings.some(i => INGREDIENTS[i]?.tags.includes('veggie')) },
    ],
    quotes: [
      "You made our town's fresh ingredients shine like jewels!",
      "Harvest-festival worthy — I'm beaming ear to ear!",
    ],
    gifts: ['onion', 'tomato', 'mushroom'],
  },
  {
    id: 'police_officer',
    name: 'Officer Brigid',
    role: 'Police Officer',
    emoji: '🚓',
    model: 'models/characters/cozy-villager-police-officer.glb',
    height: 1.88,
    palette: { shirt: 0x3f5a7a, hair: 0x4a3226, skin: 0xe8bda0 },
    greeting: "Morning patrol report: the whole neighborhood smells delicious!",
    wants: [
      { text: "Between patrols, a hearty plate with beef or chicken keeps me going!", check: (ings) => ings.includes('beef') || ings.includes('chicken') },
      { text: "A warm boiled bowl is the coziest lunch on duty — broth makes it perfect!", check: (_ings, methods) => methods.includes('boil') },
    ],
    quotes: [
      "Case closed — this is officially the best lunch on the beat!",
      "I'd write this meal a commendation if I could!",
    ],
    gifts: ['broth', 'onion', 'beef'],
  },
  {
    id: 'teen',
    name: 'Riley',
    role: 'Teen',
    emoji: '🎧',
    model: 'models/characters/cozy-villager-teen.glb',
    height: 1.72,
    palette: { shirt: 0x8a6bc8, hair: 0x2e2a33, skin: 0xf0c9aa },
    greeting: "I just found the perfect playlist for a baking day!",
    wants: [
      { text: "Something super cheesy would be SO good right now!", check: (ings) => ings.includes('cheese') },
      { text: "Anything toasted and golden is totally my vibe!", check: (ings) => ings.includes('bread') },
    ],
    quotes: [
      "Okay, this is going STRAIGHT on my favorites list!",
      "Ten out of ten — your cafe is officially iconic!",
    ],
    gifts: ['bread', 'cheese', 'tomato'],
  },
  {
    id: 'toddler',
    name: 'Wren',
    role: 'Toddler',
    emoji: '🧸',
    model: 'models/characters/cozy-villager-toddler.glb',
    height: 1.05,
    palette: { shirt: 0xf0a35e, hair: 0x6b4a2f, skin: 0xf7d8bd },
    greeting: "I brought my teddy! He says your kitchen smells yummy!",
    wants: [
      { text: "Eggs make the fluffiest, jiggliest foods! Can I have one?", check: (ings) => ings.includes('egg') },
      { text: "Me and Teddy will share ANYTHING you make!", check: () => true },
    ],
    quotes: [
      "Yummy yummy in my tummy! Teddy wants more!",
      "This is the bestest food EVER!",
    ],
    gifts: ['egg', 'bread', 'butter'],
  },
];
