// Shared world shape: gameplay (enemy movement, hit tests) and visuals (terrain mesh, props) both use this.
// Owner: Claude. Changing groundH changes gameplay distances, so coordinate before editing.
export const LANES = { L: -48, C: 0, R: 48 };
export const WATER_D = 92; // beyond this distance (d = -z) the surface at y = 0 is water


// Height of the ground at (x, d), where d = distance out from the emplacement (d = -z).
export function groundH(x, d) {
  let h;
  if (d < 6) h = 21 - Math.max(0, d) * 0.02;
  else if (d < 26) { const t = (d - 6) / 20; h = 20.9 - 17.9 * (t * t * (3 - 2 * t)); }
  else if (d < 90) h = 3 - 2.5 * (d - 26) / 64;
  else if (d < 130) h = 0.5 - 2 * (d - 90) / 40;
  else h = -1.5 - Math.min(8, (d - 130) * 0.05);
  if (d > 26) h += Math.sin(x * 0.05) * 0.3 + Math.sin(x * 0.13 + d * 0.07) * 0.2;
  return h;
}
export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const lerp = (a, b, t) => a + (b - a) * t;
export const rand = (a, b) => a + Math.random() * (b - a);
export const pick = arr => arr[(Math.random() * arr.length) | 0];
