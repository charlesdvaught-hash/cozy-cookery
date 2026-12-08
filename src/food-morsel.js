// Small recognizable food pieces shared by the mixing bowl and plated dishes.
import * as THREE from 'three';
import { createChopPiece, chopFoodSize } from './chop-food.js';

export function createFoodMorsel(id, size = .35) {
  const whole = ['mushroom', 'herb', 'bread', 'beef', 'chicken', 'tofu', 'butter'].includes(id);
  const shape = createChopPiece(id, whole ? 0 : .34, whole ? 1 : .58);
  const dimensions = chopFoodSize(id);
  // Sliced foods lie cut-face-up; whole foods keep their recognizable silhouette.
  if (!whole) shape.rotation.z = Math.PI / 2;
  shape.scale.setScalar(size / Math.max(dimensions.length * (whole ? 1 : .24), dimensions.width * 2));
  const group = new THREE.Group();
  group.userData.ingredientId = id;
  group.add(shape);
  return group;
}
