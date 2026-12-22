import { circleRect, moveBody, rectsOverlap } from './physics.js';

export class Enemy {
  constructor(spec, index) {
    Object.assign(this, spec);
    this.id = index; this.baseX = spec.x; this.baseY = spec.y;
    this.w = spec.type === 'boss' ? 64 : spec.type === 'ground' ? 30 : 34;
    this.h = spec.type === 'boss' ? 52 : spec.type === 'ground' ? 28 : 30;
    this.z = spec.z || 0; this.depth = spec.type === 'boss' ? 42 : 24;
    this.health = spec.type === 'ground' ? 2 : spec.type === 'boss' ? 14 : 3;
    this.maxHealth = this.health;
    this.speed = spec.speed || (spec.type === 'boss' ? 65 : 75);
    this.vx = this.type === 'ground' ? this.speed : 0;
    this.vy = 0; this.vz = 0; this.grounded = false; this.alive = true;
    this.time = Math.random() * 6; this.shootTimer = 1 + Math.random() * 1.5;
    this.dir = 1; this.patrol = spec.type === 'ground' ? 95 : 135;
    this.jumpTimer = 1.5 + Math.random() * 2;
  }
  update(dt, player, solids, shots, emit) {
    if (!this.alive) return;
    this.time += dt;
    if (this.type === 'ground') {
      const dx = player.x - this.x;
      if (Math.abs(dx) < 280) this.vx = Math.sign(dx) * this.speed * 1.25;
      else {
        if (this.x < this.baseX - this.patrol) this.dir = 1;
        if (this.x > this.baseX + this.patrol) this.dir = -1;
        this.vx = this.dir * this.speed;
      }
      this.vy = Math.min(this.vy + 1500 * dt, 850);
      const prevY = this.y;
      moveBody(this, dt, solids);
      if (this.grounded) {
        const ahead = { x: this.x + (this.vx > 0 ? this.w + 4 : -5), y: this.y + this.h + 2, w: 5, h: 5 };
        const hasFloor = solids.some(s => rectsOverlap(ahead, s));
        if (!hasFloor && Math.abs(player.x - this.x) < 280) this.vy = -430;
        this.jumpTimer -= dt;
        if (this.jumpTimer <= 0 && Math.abs(player.x - this.x) < 240) { this.vy = -390; this.jumpTimer = 2 + Math.random() * 2; }
      }
      if (this.y > 950 || (Math.abs(prevY - this.y) > 200)) this.alive = false;
    } else {
      this.x = this.baseX + Math.sin(this.time * (this.type === 'boss' ? .7 : 1.1)) * (this.type === 'boss' ? 55 : 38);
      this.y = this.baseY + Math.sin(this.time * 2 + this.id) * (this.type === 'boss' ? 15 : 22);
      this.shootTimer -= dt;
      if (this.shootTimer <= 0 && Math.abs(player.x - this.x) < 720) {
        const count = this.type === 'boss' ? 7 : this.multi ? 3 : 1;
        const spread = this.type === 'boss' ? .25 : .16;
        const dx = player.x + player.w / 2 - (this.x + this.w / 2);
        const dy = player.y + player.h / 2 - (this.y + this.h / 2);
        const dz = player.z - this.z;
        const length = Math.hypot(dx, dy, dz) || 1;
        const depthRatio = dz / length;
        const horizontalRatio = Math.sqrt(Math.max(0, 1 - depthRatio * depthRatio));
        const aim = Math.atan2(dy, dx);
        for (let i = 0; i < count; i++) {
          const angle = aim + (i - (count - 1) / 2) * spread;
          const speed = this.type === 'boss' ? 260 : 220;
          shots.push({
            x: this.x + this.w / 2, y: this.y + this.h / 2, z: this.z,
            vx: Math.cos(angle) * horizontalRatio * speed,
            vy: Math.sin(angle) * horizontalRatio * speed,
            vz: depthRatio * speed, r: this.type === 'boss' ? 7 : 5, enemy: true, life: 4
          });
        }
        this.shootTimer = this.type === 'boss' ? 1.25 : 1.5 + Math.random() * 1.5;
        emit(this.x + this.w / 2, this.y + this.h / 2, '#c273ff', 3, 'shoot', this.z);
      }
    }
  }
  hit(emit) {
    if (!this.alive) return false;
    this.health--;
    if (this.health <= 0) {
      this.alive = false;
      emit(this.x + this.w / 2, this.y + this.h / 2, this.type === 'ground' ? '#ff4b66' : '#bd67ff', 24, 'explode', this.z);
      return true;
    }
    emit(this.x + this.w / 2, this.y + this.h / 2, '#fff', 5, 'hit', this.z);
    return false;
  }
}

export const projectileHitsWall = (shot, solids) => solids.some(s => circleRect(shot, s));
