// Cached GLB model loader with auto-normalization (bottom-pivot, centered XZ, shadows).
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

const loader = new GLTFLoader();
const templateCache = new Map();

function resolveUrl(relativePath) {
  const base = (typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.BASE_URL) || './';
  const cleanBase = base.endsWith('/') ? base : `${base}/`;
  const cleanRel = relativePath.replace(/^\/+/, '');
  return `${cleanBase}${cleanRel}`;
}

function loadTemplate(relativePath) {
  if (!templateCache.has(relativePath)) {
    const url = resolveUrl(relativePath);
    const promise = new Promise((resolve, reject) => {
      loader.load(
        url,
        (gltf) => {
          const root = gltf.scene || gltf.scenes[0];
          root.traverse((obj) => {
            if (obj.isMesh) {
              obj.castShadow = true;
              obj.receiveShadow = true;
              obj.userData.sharedAsset = true;
            }
          });
          resolve(root);
        },
        undefined,
        (err) => {
          templateCache.delete(relativePath);
          reject(err);
        }
      );
    });
    templateCache.set(relativePath, promise);
  }
  return templateCache.get(relativePath);
}

/**
 * Load and clone a GLB model, normalized to sit at y = 0 and centered on X/Z.
 * @param {string} relativePath Path under public/, e.g. 'models/characters/cozy-villager-baker.glb'
 * @param {object} [opts]
 * @param {number} [opts.targetHeight] Scale uniformly to match this height
 * @param {number} [opts.targetSpan] Scale uniformly to match max(width, depth)
 * @param {number} [opts.rotationY] Optional Y rotation applied to inner model
 */
export async function loadModel(relativePath, opts = {}) {
  const template = await loadTemplate(relativePath);
  const inner = template.clone(true);
  inner.traverse((obj) => {
    if (obj.isMesh) {
      obj.castShadow = true;
      obj.receiveShadow = true;
      obj.userData.sharedAsset = true;
    }
  });

  // Measure unscaled bounds
  inner.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(inner);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  let scale = 1;
  if (opts.targetHeight && size.y > 0.0001) {
    scale = opts.targetHeight / size.y;
  } else if (opts.targetSpan && Math.max(size.x, size.z) > 0.0001) {
    scale = opts.targetSpan / Math.max(size.x, size.z);
  }

  inner.scale.setScalar(scale);
  inner.position.set(
    -center.x * scale,
    -box.min.y * scale,
    -center.z * scale
  );

  const wrapper = new THREE.Group();
  wrapper.userData.sharedAsset = true;
  if (opts.rotationY) {
    const rotHolder = new THREE.Group();
    rotHolder.rotation.y = opts.rotationY;
    rotHolder.add(inner);
    wrapper.add(rotHolder);
  } else {
    wrapper.add(inner);
  }
  return wrapper;
}

export function preloadModels(paths) {
  for (const p of paths) {
    loadTemplate(p).catch(() => {});
  }
}

/**
 * Map a known recipe (and its ingredients) to a curated bespoke dish GLB.
 * Returns null for unknown/custom creations so they use the procedural plate.
 */
export function getDishModelSpec(recipeId, ingredients = []) {
  switch (recipeId) {
    case 'protein_stew':
      return { path: 'models/dishes/ramen-bowl.glb', span: 0.62 };
    case 'garden_soup':
    case 'mushroom_risotto':
      return { path: 'models/dishes/soup-bowl.glb', span: 0.60 };
    case 'garden_salad':
      return { path: 'models/dishes/salad-bowl.glb', span: 0.62 };
    case 'seared_protein':
      if (ingredients.includes('chicken')) {
        return { path: 'models/dishes/roast-chicken.glb', span: 0.66 };
      }
      return { path: 'models/dishes/steak-plate.glb', span: 0.66 };
    case 'egg_toast':
    case 'omelette':
      return { path: 'models/dishes/fried-egg.glb', span: 0.50, needsPlate: true };
    case 'grilled_cheese':
      return { path: 'models/dishes/sandwich.glb', span: 0.52, needsPlate: true };
    case 'herb_toast':
      return { path: 'models/dishes/baguette.glb', span: 0.60, needsPlate: true };
    case 'stir_fry':
      return { path: 'models/dishes/pasta-plate.glb', span: 0.66 };
    case 'cozy_pizza':
      return { path: 'models/dishes/pizza.glb', span: 0.64 };
    case 'street_taco':
      return { path: 'models/dishes/taco.glb', span: 0.52, needsPlate: true };
    case 'buttery_croissant':
      return { path: 'models/dishes/croissant-plate.glb', span: 0.62 };
    case 'sweet_rolls':
      return { path: 'models/dishes/cinnamon-roll-plate.glb', span: 0.62 };
    case 'garlic_mushrooms':
      return { path: 'models/dishes/mushroom-food.glb', span: 0.58 };
    case 'cheese_wheel':
      return { path: 'models/dishes/cheese-wheel.glb', span: 0.58 };
    case 'hot_dog':
      return { path: 'models/dishes/hot-dog.glb', span: 0.55, needsPlate: true };
    case 'pancake_stack':
      return { path: 'models/dishes/pancake-stack.glb', span: 0.62 };
    default:
      return null;
  }
}
