export const clamp = (n, min, max) => Math.max(min, Math.min(max, n));
export const approach = (value, target, amount) => value < target ? Math.min(value + amount, target) : Math.max(value - amount, target);
const depthOf = body => body.depth === undefined ? (body.w === undefined ? 0 : 90) : body.depth;
const zOf = body => body.z === undefined ? 0 : body.z;
const overlapXY = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
export const rectsOverlap = (a, b) => overlapXY(a, b) &&
  zOf(a) - depthOf(a) / 2 < zOf(b) + depthOf(b) / 2 &&
  zOf(a) + depthOf(a) / 2 > zOf(b) - depthOf(b) / 2;
export const circleRect = (c, r) => {
  const x = clamp(c.x, r.x, r.x + r.w), y = clamp(c.y, r.y, r.y + r.h);
  const dz = Math.max(0, Math.abs(zOf(c) - zOf(r)) - depthOf(r) / 2);
  return (c.x - x) ** 2 + (c.y - y) ** 2 + dz ** 2 < c.r ** 2;
};
export const moveBody = (body, dt, solids) => {
  const wasGrounded = body.grounded;
  body.x += body.vx * dt;
  for (const p of solids) {
    if (!rectsOverlap(body, p)) continue;
    if (body.vx > 0) body.x = p.x - body.w;
    else if (body.vx < 0) body.x = p.x + p.w;
    body.vx = 0;
  }
  body.z = body.z || 0;
  body.vz = body.vz || 0;
  body.depth = body.depth || 24;
  body.z += body.vz * dt;
  for (const p of solids) {
    if (!overlapXY(body, p) ||
        body.z - body.depth / 2 >= zOf(p) + depthOf(p) / 2 ||
        body.z + body.depth / 2 <= zOf(p) - depthOf(p) / 2) continue;
    if (body.vz > 0) body.z = zOf(p) - depthOf(p) / 2 - body.depth / 2;
    else if (body.vz < 0) body.z = zOf(p) + depthOf(p) / 2 + body.depth / 2;
    body.vz = 0;
  }
  body.y += body.vy * dt;
  body.grounded = false;
  body.onWall = 0;
  for (const p of solids) {
    if (!rectsOverlap(body, p)) continue;
    if (body.vy > 0) {
      body.y = p.y - body.h;
      body.grounded = true;
      body.vy = 0;
      body.ground = p;
    } else if (body.vy < 0) {
      body.y = p.y + p.h;
      body.vy = 0;
    }
  }
  const probe = { x: body.x - 2, y: body.y + 3, w: body.w + 4, h: body.h - 6 };
  for (const p of solids) {
    if (rectsOverlap(probe, p)) {
      if (body.x + body.w / 2 < p.x + p.w / 2) body.onWall = -1;
      else body.onWall = 1;
    }
  }
  if (!body.grounded && wasGrounded) body.ground = null;
};
