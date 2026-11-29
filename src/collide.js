// Circle-vs-box collision on the ground plane (x, z). Boxes: {minX,maxX,minZ,maxZ,minY,maxY}.

/** Push a circle at (x,z) with radius r out of every box it overlaps. Returns {x, z, hit}. */
export function resolveCircle(x, z, r, boxes, footY = 0, headY = 1.8) {
  let hit = false;
  for (let pass = 0; pass < 2; pass++) {
    for (const b of boxes) {
      if (b.maxY <= footY + 0.35 || b.minY >= headY) continue; // step over low things, walk under high things
      const cx = Math.max(b.minX, Math.min(x, b.maxX));
      const cz = Math.max(b.minZ, Math.min(z, b.maxZ));
      const dx = x - cx, dz = z - cz;
      const d2 = dx * dx + dz * dz;
      if (d2 >= r * r) continue;
      hit = true;
      if (d2 > 1e-8) {
        const d = Math.sqrt(d2), push = r - d;
        x += (dx / d) * push; z += (dz / d) * push;
      } else {
        // centre inside the box: leave by the nearest side
        const opts = [[b.minX - r - x, 0], [b.maxX + r - x, 0], [0, b.minZ - r - z], [0, b.maxZ + r - z]];
        opts.sort((p, q) => Math.abs(p[0] + p[1]) - Math.abs(q[0] + q[1]));
        x += opts[0][0]; z += opts[0][1];
      }
    }
  }
  return { x, z, hit };
}

/** Highest walkable top (floor slabs, platforms) under (x,z) that is no higher than y + step. */
export function groundAt(x, z, floors, y = 0, step = 0.6) {
  let g = 0;
  for (const f of floors) {
    if (x >= f.minX && x <= f.maxX && z >= f.minZ && z <= f.maxZ && f.maxY <= y + step && f.maxY > g) g = f.maxY;
  }
  return g;
}
