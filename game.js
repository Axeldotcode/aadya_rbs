import { clamp, circleRect, rectsOverlap } from './physics.js';
import { Player } from './player.js';
import { Enemy, projectileHitsWall } from './enemies.js';
import { LEVELS } from './levels.js';
import { Scene3D } from './renderer3d.js';

const canvas = document.querySelector('#game');
const renderer = new Scene3D(canvas);
const overlay = document.querySelector('#overlay');
const hud = document.querySelector('#hud');
const minimap = document.querySelector('#minimap');
const crosshair = document.querySelector('#crosshair');
const panels = [...document.querySelectorAll('.panel')];
const levelCards = document.querySelector('#level-cards');
const keys = new Set();
const input = { left: false, right: false, forward: false, backward: false, jumpPressed: false, dashPressed: false, shoot: false, yaw: 0 };

let width = innerWidth, height = innerHeight, dpr = 1, renderScale = 1;
let state = 'menu', levelIndex = 0, level, player, enemies = [], platforms = [], hazards = [], coins = [], pads = [], checkpoints = [], secrets = [];
let shots = [], particles = [], camera = { x: 0 }, shake = 0, clock = 0, levelDeaths = 0, deathCount = 0, collected = 0;
let lastTime = 0, averageFrameMs = 0, slowFrames = 0, fastFrames = 0;
let worldTime = 0, toastTimer = 0, muted = false, volume = .35, speedrun = false;
let mouse = { x: 0, y: 0, down: false }, cameraDrag = null, audio = null, musicTimer = null, checkpointPos = null;
let exitUnlocked = true;

const getStore = (key, fallback) => {
  const raw = localStorage.getItem(key);
  return raw === null ? fallback : JSON.parse(raw);
};
let save = {
  unlocked: getStore('neonrun-unlocked', 1),
  best: getStore('neonrun-best', {}),
  totalCoins: getStore('neonrun-coins', 0),
  deaths: getStore('neonrun-deaths', 0),
  volume: getStore('neonrun-volume', .35),
  muted: getStore('neonrun-muted', false),
  speedrun: getStore('neonrun-speedrun', false)
};
volume = save.volume; muted = save.muted; speedrun = save.speedrun; deathCount = save.deaths;

function resize() {
  width = innerWidth; height = innerHeight;
  dpr = Math.min(devicePixelRatio || 1, 1, 1920 / width, 1080 / height) * renderScale;
  renderer.resize(width, height, dpr);
}
addEventListener('resize', resize); resize();

function setPanel(panelId) {
  panels.forEach(panel => panel.classList.toggle('hidden', panel.id !== panelId));
  overlay.classList.toggle('hidden', !panelId);
  hud.classList.toggle('hidden', state !== 'playing');
  minimap.classList.toggle('hidden', state !== 'playing');
  crosshair.classList.toggle('hidden', state !== 'playing' || document.pointerLockElement !== canvas);
}
function showToast(message) {
  const toast = document.querySelector('#toast');
  toast.textContent = message;
  toast.classList.add('show');
  toastTimer = 1.8;
}
function requestMouseCapture() {
  if (!canvas.requestPointerLock || document.pointerLockElement === canvas) return;
  const fallbackMessage = 'Pointer lock unavailable — right-drag to look around.';
  try {
    const request = canvas.requestPointerLock();
    if (request && typeof request.catch === 'function') request.catch(() => showToast(fallbackMessage));
  } catch {
    showToast(fallbackMessage);
  }
}
function updateLevelCards() {
  levelCards.replaceChildren();
  LEVELS.forEach((item, index) => {
    const button = document.createElement('button');
    const locked = index + 1 > save.unlocked;
    button.className = locked ? 'locked' : '';
    button.innerHTML = `<strong>${String(index + 1).padStart(2, '0')} · ${item.name}</strong><small>${locked ? 'LOCKED' : item.subtitle}</small>`;
    button.disabled = locked;
    button.addEventListener('click', () => startLevel(index));
    levelCards.append(button);
  });
}
function showMenu(panelId = 'main-menu') {
  state = 'menu'; setPanel(panelId);
}

function audioContext() {
  if (!audio) {
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (AudioCtor) audio = new AudioCtor();
  }
  if (audio && audio.state === 'suspended') audio.resume();
  return audio;
}
function tone(freq, duration = .08, kind = 'sine', gain = .045, slide = 0) {
  if (muted || volume <= 0) return;
  const ac = audioContext();
  if (!ac) return;
  const osc = ac.createOscillator(), amp = ac.createGain();
  const now = ac.currentTime;
  osc.type = kind; osc.frequency.setValueAtTime(freq, now);
  if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), now + duration);
  amp.gain.setValueAtTime(gain * volume, now);
  amp.gain.exponentialRampToValueAtTime(.001, now + duration);
  osc.connect(amp); amp.connect(ac.destination); osc.start(now); osc.stop(now + duration);
}
function musicBeat() {
  if (state !== 'playing' || muted) return;
  const phrase = [110, 164.81, 146.83, 196, 123.47, 164.81, 220, 164.81];
  tone(phrase[Math.floor(worldTime * 1.4) % phrase.length], .3, 'triangle', .016);
}
function startMusic() {
  if (musicTimer) return;
  musicTimer = setInterval(musicBeat, 380);
}
function stopMusic() { clearInterval(musicTimer); musicTimer = null; }
function updateAudioUI() {
  document.querySelector('#mute-button').textContent = muted ? '×' : '♫';
  document.querySelector('#settings-mute').textContent = `SOUND: ${muted ? 'OFF' : 'ON'}`;
}
function toggleMute() {
  muted = !muted; save.muted = muted; localStorage.setItem('neonrun-muted', JSON.stringify(muted));
  updateAudioUI();
  if (!muted) tone(660, .08);
}
document.querySelector('#mute-button').addEventListener('click', toggleMute);
document.querySelector('#settings-mute').addEventListener('click', toggleMute);
document.querySelector('#volume-control').value = volume;
document.querySelector('#volume-value').textContent = `${Math.round(volume * 100)}%`;
document.querySelector('#speedrun-toggle').checked = speedrun;
document.querySelector('#volume-control').addEventListener('input', event => {
  volume = Number(event.target.value); save.volume = volume;
  document.querySelector('#volume-value').textContent = `${Math.round(volume * 100)}%`;
  localStorage.setItem('neonrun-volume', JSON.stringify(volume));
});
document.querySelector('#speedrun-toggle').addEventListener('change', event => {
  speedrun = event.target.checked; save.speedrun = speedrun;
  localStorage.setItem('neonrun-speedrun', JSON.stringify(speedrun));
});

function startLevel(index) {
  if (index >= save.unlocked) return;
  levelIndex = index; level = LEVELS[levelIndex];
  player = new Player(level.start[0], level.start[1]);
  enemies = level.enemies.map((spec, i) => new Enemy(spec, i));
  platforms = level.platforms.map(spec => ({
    ...spec, startX: spec.x, startY: spec.y, phase: Math.random() * Math.PI * 2,
    active: true, timer: 0, prevX: spec.x, prevY: spec.y
  }));
  hazards = level.hazards.map(h => ({ ...h }));
  coins = level.coins.map(item => ({ ...item }));
  pads = level.pads.map(item => ({ ...item, used: false }));
  checkpoints = level.checkpoints.map(item => ({ ...item, active: false }));
  secrets = level.secrets.map(item => ({ ...item, found: false }));
  shots = []; particles = []; clock = 0; levelDeaths = 0; collected = 0;
  camera.x = Math.max(0, player.x - width * .35);
  checkpointPos = { x: level.start[0], y: level.start[1] };
  renderer.focus(player);
  state = 'playing'; setPanel(null); startMusic();
  document.querySelector('#level-label').textContent = `LEVEL ${String(levelIndex + 1).padStart(2, '0')} · ${level.name.toUpperCase()}`;
  document.querySelector('#coin-count').textContent = '0';
  updateHUD();
  tone(520, .12, 'triangle');
}
function restartLevel() {
  const point = checkpointPos || { x: level.start[0], y: level.start[1] };
  player = new Player(point.x, point.y);
  player.z = point.z || 0;
  enemies = level.enemies.map((spec, i) => new Enemy(spec, i));
  platforms = level.platforms.map(spec => ({
    ...spec, startX: spec.x, startY: spec.y, phase: Math.random() * Math.PI * 2,
    active: true, timer: 0, prevX: spec.x, prevY: spec.y
  }));
  hazards = level.hazards.map(h => ({ ...h }));
  coins = level.coins.map(item => ({ ...item }));
  pads = level.pads.map(item => ({ ...item, used: false }));
  checkpoints = level.checkpoints.map(item => ({ ...item, active: item.x <= point.x }));
  secrets = level.secrets.map(item => ({ ...item, found: false }));
  shots = []; particles = []; clock = 0; collected = 0;
  camera.x = Math.max(0, point.x - width * .35);
  renderer.focus(player);
  state = 'playing'; setPanel(null); updateHUD();
}

function emit(x, y, color, count = 8, type = 'spark', z = player ? player.z : 0) {
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2, speed = 35 + Math.random() * (type === 'explode' ? 240 : 140);
    particles.push({ x, y, z, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, life: .35 + Math.random() * .5, maxLife: .85, color, size: 2 + Math.random() * (type === 'explode' ? 4 : 2) });
  }
}
function firePlayerShot(worldX = null, worldY = null, worldZ = null) {
  if (!player || player.shotCooldown > 0 || state !== 'playing') return;
  const fromX = player.x + player.w / 2, fromY = player.y + player.h / 2;
  let dx, dy, dz;
  if (worldX !== null) {
    dx = worldX - fromX; dy = worldY - fromY; dz = worldZ - player.z;
  } else {
    dx = renderer.forward[0]; dy = -renderer.forward[1]; dz = renderer.forward[2];
  }
  const mag = Math.hypot(dx, dy, dz) || 1;
  shots.push({ x: fromX, y: fromY, z: player.z, vx: dx / mag * 560, vy: dy / mag * 560, vz: dz / mag * 560, r: 5, enemy: false, life: 1.8 });
  player.shotCooldown = .24;
  tone(490, .06, 'square', .025, 180);
}
function currentSolids() { return platforms.filter(p => p.active && p.type !== 'falling'); }
function updatePlatforms(dt) {
  for (const p of platforms) {
    p.prevX = p.x; p.prevY = p.y;
    if (p.type === 'moving') {
      const offset = Math.sin(worldTime * p.speed + p.phase) * p.range;
      p.x = p.startX + (p.axis === 'x' ? offset : 0);
      p.y = p.startY + (p.axis === 'y' ? offset : 0);
    } else if (p.type === 'fall' && p.timer > 0) {
      p.timer += dt; p.y += 230 * dt;
      if (p.timer > 2.8) { p.active = true; p.y = p.startY; p.timer = 0; }
    } else if (p.type === 'disappear' && p.timer > 0) {
      p.timer += dt;
      if (p.timer > 1.15) { p.active = false; p.timer = -2; }
    } else if (p.type === 'disappear' && !p.active && p.timer < 0) {
      p.timer += dt;
      if (p.timer >= 0) { p.active = true; p.y = p.startY; }
    }
  }
}
function updatePlayer(dt) {
  const previousGround = player.ground;
  const solids = currentSolids();
  const wasGrounded = player.grounded;
  const fall = player.update(dt, input, solids, emit);
  if (wasGrounded && player.grounded && previousGround && previousGround.type === 'moving') {
    player.x += previousGround.x - previousGround.prevX;
    player.y += previousGround.y - previousGround.prevY;
  }
  if (!wasGrounded && player.grounded) emit(player.x + player.w / 2, player.y + player.h, '#55eaff', 7, 'land');
  if (player.ground && (player.ground.type === 'fall' || player.ground.type === 'disappear') && player.ground.timer === 0) player.ground.timer = .01;
  if (player.ground && player.ground.type === 'disappear' && player.ground.timer > 0) player.ground.timer += 0;
  for (const pad of pads) {
    if (!pad.used && rectsOverlap(player, pad) && player.vy >= 0) {
      pad.used = true; player.vy = pad.type === 'bounce' ? -950 : -820;
      player.jumps = 1; emit(pad.x + pad.w / 2, pad.y, '#ffe45c', 13, 'jump'); tone(320, .18, 'sawtooth', .045, 480);
    }
  }
  for (const hazard of hazards) {
    if (!rectsOverlap(player, hazard)) continue;
    if (hazard.type === 'lava') { hurtPlayer(true); break; }
    if (hazard.type === 'spikes') { hurtPlayer(false); break; }
  }
  for (const coin of coins) {
    if (!coin.taken && circleRect({ x: coin.x, y: coin.y, r: 12 }, player)) {
      coin.taken = true; collected++; save.totalCoins++; localStorage.setItem('neonrun-coins', JSON.stringify(save.totalCoins));
      emit(coin.x, coin.y, '#ffe76b', 9); tone(760, .09, 'sine', .035, 240);
      document.querySelector('#coin-count').textContent = String(collected);
    }
  }
  for (const cp of checkpoints) {
    if (!cp.active && player.x + player.w / 2 >= cp.x && Math.abs(player.z) < 70) {
      cp.active = true; checkpointPos = { x: cp.x, y: cp.y, z: player.z };
      emit(cp.x, cp.y, '#69ffb7', 14); showToast('CHECKPOINT SAVED'); tone(620, .2, 'triangle', .04, 260);
    }
  }
  for (const secret of secrets) {
    if (!secret.found && rectsOverlap(player, secret)) {
      secret.found = true; collected++; save.totalCoins++; localStorage.setItem('neonrun-coins', JSON.stringify(save.totalCoins));
      document.querySelector('#coin-count').textContent = String(collected);
      emit(secret.x + secret.w / 2, secret.y + secret.h / 2, '#ff54dc', 20); showToast('SECRET CACHE FOUND'); tone(880, .22, 'triangle');
    }
  }
  if (fall) hurtPlayer(true);
  if (player.dead) {
    player.deathTime += dt;
    if (player.deathTime > .75) finishDeath();
  }
}
function hurtPlayer(lethal = false) {
  if (!player || player.invincible > 0 || player.dead) return;
  const damaged = player.damage();
  if (!damaged) return;
  shake = .32; emit(player.x + player.w / 2, player.y + player.h / 2, '#ff4679', 18, 'explode');
  tone(170, .24, 'sawtooth', .055, -90);
  if (lethal && player.health > 0) player.health = 0, player.dead = true, player.deathTime = 0;
  updateHUD();
  if (!player.dead) {
    player.x = checkpointPos.x; player.y = checkpointPos.y - 20;
    player.z = checkpointPos.z || 0;
    player.vx = 0; player.vy = -260; player.vz = 0; player.grounded = false;
  }
}
function finishDeath() {
  state = 'dead'; levelDeaths++; deathCount++; save.deaths = deathCount;
  localStorage.setItem('neonrun-deaths', JSON.stringify(deathCount));
  document.querySelector('#death-message').textContent = `Deaths this run: ${levelDeaths} · Total: ${deathCount}`;
  setPanel('death-menu');
}
function updateEnemies(dt) {
  const solids = currentSolids();
  for (const enemy of enemies) {
    enemy.update(dt, player, solids, shots, emit);
    if (enemy.alive && rectsOverlap(player, enemy)) {
      if (player.vy > 140 && player.y + player.h - 10 < enemy.y + 10) {
        enemy.hit(emit); player.vy = -430;
      } else hurtPlayer(false);
    }
  }
}
function updateShots(dt) {
  for (const shot of shots) {
    shot.x += shot.vx * dt; shot.y += shot.vy * dt; shot.z += shot.vz * dt; shot.life -= dt;
    if (projectileHitsWall(shot, currentSolids())) { shot.life = 0; continue; }
    if (shot.enemy) {
      if (circleRect(shot, player)) { shot.life = 0; hurtPlayer(false); }
    } else {
      const target = enemies.find(enemy => enemy.alive && circleRect(shot, enemy));
      if (target) { shot.life = 0; target.hit(emit); }
    }
  }
  shots = shots.filter(shot => shot.life > 0 && shot.x > camera.x - 100 && shot.x < camera.x + width + 100);
}
function updateParticles(dt) {
  for (const particle of particles) {
    particle.x += particle.vx * dt; particle.y += particle.vy * dt;
    particle.vx *= Math.pow(.1, dt); particle.vy = particle.vy * Math.pow(.1, dt) + 60 * dt;
    particle.life -= dt;
  }
  particles = particles.filter(p => p.life > 0);
}
function updateHUD() {
  document.querySelector('#hearts').textContent = '♥'.repeat(Math.max(0, player ? player.health : 3)) + '♡'.repeat(Math.max(0, 3 - (player ? player.health : 3)));
  document.querySelector('#dash-meter span').style.transform = `scaleX(${player ? 1 - player.dashCooldown / .8 : 1})`;
  document.querySelector('#death-count').textContent = String(deathCount);
  if (level && player) {
    const progress = clamp(player.x / level.width, 0, 1) * 100;
    document.querySelector('#minimap span').style.width = `${progress}%`;
    document.querySelector('#minimap-player').style.left = `${progress}%`;
  }
  const seconds = Math.floor(clock);
  document.querySelector('#timer').textContent = `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
}
function completeLevel() {
  if (state !== 'playing') return;
  state = 'complete'; tone(660, .35, 'triangle', .055, 500); tone(880, .45, 'sine', .04, 280);
  save.unlocked = Math.max(save.unlocked, Math.min(LEVELS.length, levelIndex + 2));
  localStorage.setItem('neonrun-unlocked', JSON.stringify(save.unlocked));
  const previous = save.best[levelIndex];
  if (previous === undefined || clock < previous) save.best[levelIndex] = Math.floor(clock);
  localStorage.setItem('neonrun-best', JSON.stringify(save.best));
  const starsAwarded = clock < 75 && levelDeaths === 0 ? 3 : clock < 135 && levelDeaths < 3 ? 2 : 1;
  document.querySelector('#complete-title').textContent = `LEVEL COMPLETE · ${'★'.repeat(starsAwarded)}`;
  document.querySelector('#complete-stats').textContent = `Time ${document.querySelector('#timer').textContent} · ${collected} coins · ${levelDeaths} deaths${speedrun ? ' · SPEEDRUN' : ''}`;
  document.querySelector('#next-level').classList.toggle('hidden', levelIndex >= LEVELS.length - 1);
  setPanel('complete-menu');
}

function update(dt) {
  worldTime += dt;
  toastTimer = Math.max(0, toastTimer - dt);
  if (!toastTimer) document.querySelector('#toast').classList.remove('show');
  updateParticles(dt);
  if (state !== 'playing') {
    if (player && player.dead) player.deathTime += dt;
    return;
  }
  clock += dt;
  updatePlatforms(dt);
  updatePlayer(dt);
  if (state !== 'playing') return;
  updateEnemies(dt);
  updateShots(dt);
  if (input.shoot) firePlayerShot();
  if (levelIndex === 4 && enemies.some(enemy => enemy.type === 'boss' && enemy.alive) && player.x + player.w >= level.finish - 12 && Math.abs(player.z) < 80) {
    player.x = level.finish - player.w - 13;
    player.vx = Math.min(0, player.vx);
    if (!toastTimer) showToast('DEFEAT THE BOSS TO OPEN THE PORTAL');
  }
  if (player.x + player.w / 2 >= level.finish && exitUnlocked && Math.abs(player.z) < 80) completeLevel();
  const maxCamX = Math.max(0, level.width - width);
  const targetX = clamp(player.x + player.w / 2 - width * .42, 0, maxCamX);
  camera.x += (targetX - camera.x) * (1 - Math.exp(-5 * dt));
  shake = Math.max(0, shake - dt);
  updateHUD();
}

function render(dt) {
  renderer.render({
    state, level, player, enemies, platforms, hazards, pads, checkpoints, secrets,
    coins, shots, particles, dt, time: worldTime, shake
  });
}
function frame(timestamp) {
  const frameMs = timestamp - (lastTime || timestamp);
  const dt = Math.min(.033, frameMs / 1000);
  if (lastTime) {
    averageFrameMs = averageFrameMs ? averageFrameMs * .92 + frameMs * .08 : frameMs;
    if (averageFrameMs > 19.5) {
      slowFrames++; fastFrames = 0;
      if (slowFrames >= 30 && renderScale > .65) {
        renderScale = Math.max(.65, renderScale - .1); resize(); slowFrames = 0;
      }
    } else if (averageFrameMs < 16.5) {
      fastFrames++; slowFrames = 0;
      if (fastFrames >= 300 && renderScale < 1) {
        renderScale = Math.min(1, renderScale + .05); resize(); fastFrames = 0;
      }
    } else {
      slowFrames = 0; fastFrames = 0;
    }
  }
  lastTime = timestamp;
  syncInput(); update(dt); render(dt);
  input.jumpPressed = false; input.dashPressed = false;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

function mapPointer(event) {
  const rect = canvas.getBoundingClientRect();
  if (document.pointerLockElement === canvas) return renderer.screenToWorld(width / 2, height / 2, player ? player.z : 0);
  return renderer.screenToWorld(event.clientX - rect.left, event.clientY - rect.top, player ? player.z : 0);
}
canvas.addEventListener('pointermove', event => {
  if (document.pointerLockElement === canvas) {
    renderer.orbit(event.movementX, event.movementY);
  } else if (cameraDrag) {
    renderer.orbit(event.clientX - cameraDrag.x, event.clientY - cameraDrag.y);
    cameraDrag = { x: event.clientX, y: event.clientY };
  }
  mouse = { ...mouse, ...mapPointer(event) };
});
canvas.addEventListener('pointerdown', event => {
  if (event.button === 2) {
    cameraDrag = { x: event.clientX, y: event.clientY };
    event.preventDefault();
    return;
  }
  if (event.button !== 0) return;
  if (state !== 'playing') return;
  requestMouseCapture();
  mouse = { ...mapPointer(event), down: true };
  if (document.pointerLockElement === canvas) firePlayerShot();
  else firePlayerShot(mouse.x, mouse.y, mouse.z);
});
canvas.addEventListener('contextmenu', event => event.preventDefault());
canvas.addEventListener('wheel', event => {
  renderer.zoom(event.deltaY);
  event.preventDefault();
}, { passive: false });
addEventListener('pointerup', () => { mouse.down = false; cameraDrag = null; });
document.addEventListener('pointerlockchange', () => {
  crosshair.classList.toggle('hidden', state !== 'playing' || document.pointerLockElement !== canvas);
});
addEventListener('keydown', event => {
  if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(event.code)) event.preventDefault();
  if (event.repeat) return;
  keys.add(event.code);
  if (event.code === 'Escape') {
    if (state === 'playing') { state = 'paused'; setPanel('pause-menu'); }
    else if (state === 'paused') { state = 'playing'; setPanel(null); }
  }
  if (event.code === 'KeyC') renderer.resetCamera();
  if (['Space', 'ArrowUp'].includes(event.code)) input.jumpPressed = true;
  if (['ShiftLeft', 'ShiftRight'].includes(event.code)) input.dashPressed = true;
  if (event.code === 'KeyJ') firePlayerShot();
});
addEventListener('keyup', event => keys.delete(event.code));
function syncInput() {
  input.left = keys.has('KeyA') || keys.has('ArrowLeft');
  input.right = keys.has('KeyD') || keys.has('ArrowRight');
  input.forward = keys.has('KeyW');
  input.backward = keys.has('KeyS') || keys.has('ArrowDown');
  input.yaw = renderer.yaw;
  input.shoot = keys.has('KeyJ') || mouse.down;
}

overlay.addEventListener('click', event => {
  const button = event.target.closest('[data-action]');
  if (!button) return;
  switch (button.dataset.action) {
    case 'play': startLevel(0); break;
    case 'levels': updateLevelCards(); setPanel('level-menu'); state = 'menu'; break;
    case 'settings': setPanel('settings-menu'); state = 'menu'; break;
    case 'controls': setPanel('controls-menu'); state = 'menu'; break;
    case 'home': showMenu(); stopMusic(); break;
    case 'resume': state = 'playing'; setPanel(null); break;
    case 'restart': restartLevel(); break;
    case 'next': if (levelIndex < LEVELS.length - 1) startLevel(levelIndex + 1); break;
    case 'mute': toggleMute(); break;
  }
});
document.querySelector('#pause-button').addEventListener('click', () => {
  if (state === 'playing') { state = 'paused'; setPanel('pause-menu'); }
});
updateAudioUI();
updateLevelCards();
