export const COLLISION_LAYERS = Object.freeze([
  { id: "A", label: "A", bit: 0x0001, z: 0 },
  { id: "B", label: "B", bit: 0x0002, z: 1 },
  { id: "C", label: "C", bit: 0x0004, z: 2 },
  { id: "D", label: "D", bit: 0x0008, z: 3 },
]);

const ALL_LAYERS_MASK = 0x000f;

/**
 * Resolve a body's Algodoo-style collision layer bitmask (bits 0..3 = layers A..D).
 * Two bodies collide iff `(mask1 & mask2) !== 0`.
 * Supports legacy string `collisionLayer` ("A".."D", "all", "none", "linkage") as well as numeric `collisionMask`.
 */
export function resolvedCollisionMask(body) {
  if (typeof body?.collisionMask === "number" && Number.isFinite(body.collisionMask)) {
    return body.collisionMask & ALL_LAYERS_MASK;
  }
  const raw = body?.collisionLayer;
  if (raw === "linkage" || raw === "none") return 0;
  if (raw === "all") return ALL_LAYERS_MASK;
  const found = COLLISION_LAYERS.find((l) => l.id === raw);
  if (found) return found.bit;
  return 0x0001; // Default: Layer A
}

/** Rapier2D 32-bit collision group bitmask (membership << 16 | filter). */
export function collisionGroupForBody(body) {
  const mask = resolvedCollisionMask(body) & 0xffff;
  return (mask << 16) | mask;
}
