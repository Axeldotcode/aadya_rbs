import { approach, clamp, moveBody } from './physics.js';

export class Player {
  constructor(x, y) {
    this.w = 30; this.h = 30;
    this.x = x; this.y = y; this.z = 0; this.depth = 24;
    this.vx = 0; this.vy = 0; this.vz = 0;
    this.grounded = false; this.ground = null; this.onWall = 0;
    this.jumps = 0; this.facing = 1; this.angle = 0;
    this.dashCooldown = 0; this.dashTime = 0; this.invincible = 0;
    this.health = 3; this.dead = false; this.deathTime = 0;
    this.shotCooldown = 0;
  }
  jump(emit) {
    if (this.grounded) {
      this.vy = -690; this.jumps = 1; this.grounded = false;
      emit(this.x + this.w / 2, this.y + this.h, '#54f1ff', 9, 'jump');
      return true;
    }
    if (this.onWall) {
      this.vy = -650; this.vx = -this.onWall * 410; this.facing = -this.onWall;
      this.jumps = 1; this.onWall = 0;
      emit(this.x + this.w / 2, this.y + this.h / 2, '#c17dff', 10, 'jump');
      return true;
    }
    if (this.jumps < 2) {
      this.vy = -625; this.jumps++;
      emit(this.x + this.w / 2, this.y + this.h, '#54f1ff', 8, 'jump');
      return true;
    }
    return false;
  }
  dash(dirX, dirZ, emit) {
    if (this.dashCooldown > 0 || this.dashTime > 0) return false;
    const length = Math.hypot(dirX, dirZ);
    if (!length) { dirX = this.facing; dirZ = 0; }
    else { dirX /= length; dirZ /= length; }
    this.vx = dirX * 780; this.vz = dirZ * 780; this.vy = 0;
    this.dashTime = .16; this.dashCooldown = .8;
    if (Math.abs(dirX) > .1) this.facing = Math.sign(dirX);
    emit(this.x + this.w / 2, this.y + this.h / 2, '#44ecff', 16, 'dash');
    return true;
  }
  update(dt, input, solids, emit) {
    this.invincible = Math.max(0, this.invincible - dt);
    this.dashCooldown = Math.max(0, this.dashCooldown - dt);
    this.shotCooldown = Math.max(0, this.shotCooldown - dt);
    const strafe = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    const forward = (input.forward ? 1 : 0) - (input.backward ? 1 : 0);
    const directionLength = Math.hypot(strafe, forward);
    const yaw = input.yaw || 0;
    let directionX = 0, directionZ = 0;
    if (directionLength) {
      directionX = (forward * Math.cos(yaw) - strafe * Math.sin(yaw)) / directionLength;
      directionZ = (forward * Math.sin(yaw) + strafe * Math.cos(yaw)) / directionLength;
      if (Math.abs(directionX) > .1) this.facing = Math.sign(directionX);
      this.vx = approach(this.vx, directionX * 300, 1800 * dt);
      this.vz = approach(this.vz, directionZ * 300, 1800 * dt);
    } else if (!this.dashTime) {
      const friction = (this.grounded ? 2050 : 780) * dt;
      this.vx = approach(this.vx, 0, friction);
      this.vz = approach(this.vz, 0, friction);
    }
    if (input.jumpPressed) this.jump(emit);
    if (input.dashPressed) {
      if (!directionLength) {
        directionX = Math.cos(yaw); directionZ = Math.sin(yaw);
      }
      this.dash(directionX, directionZ, emit);
    }
    if (this.dashTime > 0) {
      this.dashTime -= dt;
      if (this.dashTime <= 0) this.vx *= .5;
    } else {
      this.vy = Math.min(this.vy + 1750 * dt, 940);
      if (this.onWall && this.vy > 150) this.vy = Math.min(this.vy, 170);
    }
    moveBody(this, dt, solids);
    if (this.grounded) this.jumps = 0;
    if (this.grounded && Math.hypot(this.vx, this.vz) > 40) this.angle = approach(this.angle, 0, dt * 5);
    else this.angle += Math.hypot(this.vx, this.vz) * dt / this.w * .58;
    if (this.y > 1100) return 'fall';
    return null;
  }
  damage() {
    if (this.invincible > 0 || this.dead) return false;
    this.health--;
    this.invincible = 1.35;
    if (this.health <= 0) { this.dead = true; this.deathTime = 0; }
    return true;
  }
}
