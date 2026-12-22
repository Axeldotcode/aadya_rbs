const vertexShaderSource = `
attribute vec3 aPosition;
attribute vec3 aNormal;
attribute vec3 aColor;
uniform mat4 uViewProjection;
varying vec3 vNormal;
varying vec3 vColor;
void main() {
  gl_Position = uViewProjection * vec4(aPosition, 1.0);
  vNormal = aNormal;
  vColor = aColor;
}`;

const fragmentShaderSource = `
precision mediump float;
varying vec3 vNormal;
varying vec3 vColor;
void main() {
  vec3 lightDir = normalize(vec3(-0.45, 0.72, 0.8));
  float diffuse = max(dot(normalize(vNormal), lightDir), 0.0);
  float light = 0.46 + diffuse * 0.64;
  gl_FragColor = vec4(vColor * light, 1.0);
}`;

const hexColor = color => {
  const value = Number.parseInt(color.slice(1), 16);
  return [(value >> 16 & 255) / 255, (value >> 8 & 255) / 255, (value & 255) / 255];
};
const normalize = vector => {
  const length = Math.hypot(vector[0], vector[1], vector[2]) || 1;
  return [vector[0] / length, vector[1] / length, vector[2] / length];
};
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

function perspective(fov, aspect, near, far) {
  const f = 1 / Math.tan(fov / 2), range = 1 / (near - far);
  return new Float32Array([
    f / aspect, 0, 0, 0,
    0, f, 0, 0,
    0, 0, (near + far) * range, -1,
    0, 0, near * far * 2 * range, 0
  ]);
}
function lookAt(eye, center, up) {
  const z = normalize([eye[0] - center[0], eye[1] - center[1], eye[2] - center[2]]);
  const x = normalize(cross(up, z)), y = cross(z, x);
  return new Float32Array([
    x[0], y[0], z[0], 0,
    x[1], y[1], z[1], 0,
    x[2], y[2], z[2], 0,
    -dot(x, eye), -dot(y, eye), -dot(z, eye), 1
  ]);
}
function multiply(a, b) {
  const out = new Float32Array(16);
  for (let column = 0; column < 4; column++) {
    for (let row = 0; row < 4; row++) {
      out[column * 4 + row] =
        a[row] * b[column * 4] +
        a[4 + row] * b[column * 4 + 1] +
        a[8 + row] * b[column * 4 + 2] +
        a[12 + row] * b[column * 4 + 3];
    }
  }
  return out;
}

export class Scene3D {
  constructor(canvas) {
    this.canvas = canvas;
    this.gl = canvas.getContext('webgl', {
      alpha: false, antialias: false, depth: true, stencil: false,
      powerPreference: 'low-power', preserveDrawingBuffer: false
    });
    if (!this.gl) throw new Error('WebGL is unavailable. Enable hardware acceleration or use a WebGL-capable browser.');
    const gl = this.gl;
    const program = gl.createProgram();
    const vertex = this.compile(gl.VERTEX_SHADER, vertexShaderSource);
    const fragment = this.compile(gl.FRAGMENT_SHADER, fragmentShaderSource);
    gl.attachShader(program, vertex); gl.attachShader(program, fragment); gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(`WebGL shader link failed: ${gl.getProgramInfoLog(program)}`);
    this.program = program;
    this.attributes = {
      position: gl.getAttribLocation(program, 'aPosition'),
      normal: gl.getAttribLocation(program, 'aNormal'),
      color: gl.getAttribLocation(program, 'aColor')
    };
    this.viewProjectionLocation = gl.getUniformLocation(program, 'uViewProjection');
    this.buffer = gl.createBuffer();
    this.data = [];
    this.yaw = 0;
    this.pitch = 0;
    this.fov = Math.PI / 3;
    this.eye = [100, -530, 0];
    this.forward = [1, 0, 0];
    this.right = [0, 0, 1];
    this.up = [0, 1, 0];
    this.viewProjection = new Float32Array(16);
    this.width = canvas.clientWidth || innerWidth;
    this.height = canvas.clientHeight || innerHeight;
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.disable(gl.CULL_FACE);
  }
  compile(type, source) {
    const shader = this.gl.createShader(type);
    this.gl.shaderSource(shader, source); this.gl.compileShader(shader);
    if (!this.gl.getShaderParameter(shader, this.gl.COMPILE_STATUS)) throw new Error(`WebGL shader compile failed: ${this.gl.getShaderInfoLog(shader)}`);
    return shader;
  }
  resize(width, height, scale) {
    this.width = width; this.height = height;
    this.canvas.width = Math.max(1, Math.round(width * scale));
    this.canvas.height = Math.max(1, Math.round(height * scale));
    this.gl.viewport(0, 0, this.canvas.width, this.canvas.height);
  }
  orbit(dx, dy) {
    this.yaw += dx * .0025;
    this.pitch = Math.max(-1.2, Math.min(1.2, this.pitch - dy * .0025));
  }
  zoom(delta) { this.fov = Math.max(Math.PI / 4.5, Math.min(Math.PI / 2.2, this.fov + delta * .0007)); }
  resetCamera() { this.yaw = 0; this.pitch = 0; this.fov = Math.PI / 3; }
  focus() { this.resetCamera(); }
  screenToWorld(screenX, screenY) {
    const aspect = this.width / this.height;
    const tan = Math.tan(this.fov / 2);
    const ndcX = screenX / this.width * 2 - 1;
    const ndcY = 1 - screenY / this.height * 2;
    const ray = normalize([
      this.forward[0] + this.right[0] * ndcX * tan * aspect + this.up[0] * ndcY * tan,
      this.forward[1] + this.right[1] * ndcX * tan * aspect + this.up[1] * ndcY * tan,
      this.forward[2] + this.right[2] * ndcX * tan * aspect + this.up[2] * ndcY * tan
    ]);
    const distance = 500;
    return {
      x: this.eye[0] + ray[0] * distance,
      y: -(this.eye[1] + ray[1] * distance),
      z: this.eye[2] + ray[2] * distance
    };
  }
  resetBatch() { this.data.length = 0; }
  vertex(position, normal, color) {
    this.data.push(
      position[0], position[1], position[2],
      normal[0], normal[1], normal[2],
      color[0], color[1], color[2]
    );
  }
  triangle(a, b, c, color) {
    const normal = normalize(cross([b[0] - a[0], b[1] - a[1], b[2] - a[2]], [c[0] - a[0], c[1] - a[1], c[2] - a[2]]));
    this.vertex(a, normal, color); this.vertex(b, normal, color); this.vertex(c, normal, color);
  }
  addBox(cx, cy, cz, width, height, depth, color, rotation = 0, rotationY = 0) {
    const base = hexColor(color), cos = Math.cos(rotation), sin = Math.sin(rotation);
    const cosY = Math.cos(rotationY), sinY = Math.sin(rotationY);
    const x = width / 2, y = height / 2, z = depth / 2;
    const faces = [
      { n: [0, 0, 1], shade: 1.14, p: [[-x,-y,z],[x,-y,z],[x,y,z],[-x,y,z]] },
      { n: [0, 0,-1], shade: .56, p: [[x,-y,-z],[-x,-y,-z],[-x,y,-z],[x,y,-z]] },
      { n: [1, 0, 0], shade: .76, p: [[x,-y,z],[x,-y,-z],[x,y,-z],[x,y,z]] },
      { n: [-1,0, 0], shade: .85, p: [[-x,-y,-z],[-x,-y,z],[-x,y,z],[-x,y,-z]] },
      { n: [0, 1, 0], shade: 1.28, p: [[-x,y,z],[x,y,z],[x,y,-z],[-x,y,-z]] },
      { n: [0,-1, 0], shade: .48, p: [[-x,-y,-z],[x,-y,-z],[x,-y,z],[-x,-y,z]] }
    ];
    for (const face of faces) {
      const shade = face.shade;
      const colorFace = base.map(component => Math.min(1, component * shade));
      const localNormal = [face.n[0] * cos - face.n[1] * sin, face.n[0] * sin + face.n[1] * cos, face.n[2]];
      const n = [localNormal[0] * cosY + localNormal[2] * sinY, localNormal[1], -localNormal[0] * sinY + localNormal[2] * cosY];
      const points = face.p.map(point => {
        const x1 = point[0] * cos - point[1] * sin, y1 = point[0] * sin + point[1] * cos;
        return [cx + x1 * cosY + point[2] * sinY, cy + y1, cz - x1 * sinY + point[2] * cosY];
      });
      this.vertex(points[0], n, colorFace); this.vertex(points[1], n, colorFace); this.vertex(points[2], n, colorFace);
      this.vertex(points[0], n, colorFace); this.vertex(points[2], n, colorFace); this.vertex(points[3], n, colorFace);
    }
  }
  addSphere(cx, cy, cz, rx, ry, rz, color, rotation = 0, segments = 8, rings = 5) {
    const base = hexColor(color), cos = Math.cos(rotation), sin = Math.sin(rotation);
    const point = (u, v) => {
      const theta = v * Math.PI, phi = u * Math.PI * 2;
      const nx = Math.sin(theta) * Math.cos(phi), ny = Math.cos(theta), nz = Math.sin(theta) * Math.sin(phi);
      return {
        p: [cx + (nx * cos + nz * sin) * rx, cy + ny * ry, cz + (-nx * sin + nz * cos) * rz],
        n: normalize([nx * cos + nz * sin, ny, -nx * sin + nz * cos])
      };
    };
    for (let r = 0; r < rings; r++) {
      for (let s = 0; s < segments; s++) {
        const a = point(s / segments, r / rings), b = point((s + 1) / segments, r / rings);
        const c = point((s + 1) / segments, (r + 1) / rings), d = point(s / segments, (r + 1) / rings);
        const colors = [base, base.map(v => Math.min(1, v * 1.1)), base, base.map(v => v * .86)];
        this.vertex(a.p, a.n, colors[0]); this.vertex(b.p, b.n, colors[1]); this.vertex(c.p, c.n, colors[2]);
        this.vertex(a.p, a.n, colors[0]); this.vertex(c.p, c.n, colors[2]); this.vertex(d.p, d.n, colors[3]);
      }
    }
  }
  addPyramid(cx, baseY, cz, width, height, depth, color) {
    const x = width / 2, z = depth / 2, tip = [cx, baseY + height, cz];
    const a = [cx - x, baseY, cz - z], b = [cx + x, baseY, cz - z];
    const c = [cx + x, baseY, cz + z], d = [cx - x, baseY, cz + z];
    const base = hexColor(color);
    this.triangle(a, b, tip, base.map(v => Math.min(1, v * 1.08)));
    this.triangle(b, c, tip, base.map(v => v * .72));
    this.triangle(c, d, tip, base.map(v => v * .88));
    this.triangle(d, a, tip, base.map(v => Math.min(1, v * 1.16)));
    this.triangle(a, d, c, base.map(v => v * .4)); this.triangle(a, c, b, base.map(v => v * .4));
  }
  addPortal(cx, cy, cz, radiusX, radiusY, color) {
    const base = hexColor(color), major = 24, tube = 6, majorRings = 18, tubeRings = 6;
    const point = (u, v) => {
      const a = u * Math.PI * 2, b = v * Math.PI * 2;
      const radial = 1 + tube / major * Math.cos(b);
      const position = [cx + Math.cos(a) * radiusX * radial, cy + Math.sin(a) * radiusY * radial, cz + tube * Math.sin(b)];
      const normal = normalize([Math.cos(a) * Math.cos(b), Math.sin(a) * Math.cos(b), Math.sin(b)]);
      return { position, normal };
    };
    for (let i = 0; i < majorRings; i++) {
      for (let j = 0; j < tubeRings; j++) {
        const a = point(i / majorRings, j / tubeRings), b = point((i + 1) / majorRings, j / tubeRings);
        const c = point((i + 1) / majorRings, (j + 1) / tubeRings), d = point(i / majorRings, (j + 1) / tubeRings);
        this.vertex(a.position, a.normal, base); this.vertex(b.position, b.normal, base); this.vertex(c.position, c.normal, base);
        this.vertex(a.position, a.normal, base); this.vertex(c.position, c.normal, base); this.vertex(d.position, d.normal, base);
      }
    }
  }
  updateCamera(player, dt, shake = 0) {
    if (player) {
      const cp = Math.cos(this.pitch);
      this.forward = normalize([Math.cos(this.yaw) * cp, Math.sin(this.pitch), Math.sin(this.yaw) * cp]);
      this.eye = [player.x + player.w / 2, -player.y - 6, player.z];
    } else {
      this.eye = [450, -330, 900];
      this.forward = [0, 0, -1];
    }
    this.eye[0] += (Math.random() - .5) * shake * 18;
    this.eye[1] += (Math.random() - .5) * shake * 14;
    this.right = normalize(cross(this.forward, [0, 1, 0]));
    this.up = normalize(cross(this.right, this.forward));
    const center = [
      this.eye[0] + this.forward[0],
      this.eye[1] + this.forward[1],
      this.eye[2] + this.forward[2]
    ];
    const view = lookAt(this.eye, center, this.up);
    this.viewProjection = multiply(perspective(this.fov, this.width / this.height, 1, 6000), view);
  }
  pointOnY(x, y, z, offsetX, offsetY, offsetZ, angle) {
    const cos = Math.cos(angle), sin = Math.sin(angle);
    return [x + offsetX * cos + offsetZ * sin, y + offsetY, z - offsetX * sin + offsetZ * cos];
  }
  addOrientedBox(center, right, up, forward, size, color) {
    const base = hexColor(color), [width, height, depth] = size;
    const x = width / 2, y = height / 2, z = depth / 2;
    const faces = [
      { n: [0,0,1], s: 1.14, p: [[-x,-y,z],[x,-y,z],[x,y,z],[-x,y,z]] },
      { n: [0,0,-1], s: .56, p: [[x,-y,-z],[-x,-y,-z],[-x,y,-z],[x,y,-z]] },
      { n: [1,0,0], s: .76, p: [[x,-y,z],[x,-y,-z],[x,y,-z],[x,y,z]] },
      { n: [-1,0,0], s: .85, p: [[-x,-y,-z],[-x,-y,z],[-x,y,z],[-x,y,-z]] },
      { n: [0,1,0], s: 1.28, p: [[-x,y,z],[x,y,z],[x,y,-z],[-x,y,-z]] },
      { n: [0,-1,0], s: .48, p: [[-x,-y,-z],[x,-y,-z],[x,-y,z],[-x,-y,z]] }
    ];
    for (const face of faces) {
      const colorFace = base.map(component => Math.min(1, component * face.s));
      const normal = normalize([
        right[0] * face.n[0] + up[0] * face.n[1] + forward[0] * face.n[2],
        right[1] * face.n[0] + up[1] * face.n[1] + forward[1] * face.n[2],
        right[2] * face.n[0] + up[2] * face.n[1] + forward[2] * face.n[2]
      ]);
      const points = face.p.map(point => [
        center[0] + right[0] * point[0] + up[0] * point[1] + forward[0] * point[2],
        center[1] + right[1] * point[0] + up[1] * point[1] + forward[1] * point[2],
        center[2] + right[2] * point[0] + up[2] * point[1] + forward[2] * point[2]
      ]);
      this.vertex(points[0], normal, colorFace); this.vertex(points[1], normal, colorFace); this.vertex(points[2], normal, colorFace);
      this.vertex(points[0], normal, colorFace); this.vertex(points[2], normal, colorFace); this.vertex(points[3], normal, colorFace);
    }
  }
  addViewModel(player, time) {
    const bob = Math.hypot(player.vx, player.vz) > 40 ? Math.sin(time * 11) * 1.5 : 0;
    const at = (forward, right, up) => [
      this.eye[0] + this.forward[0] * forward + this.right[0] * right + this.up[0] * up,
      this.eye[1] + this.forward[1] * forward + this.right[1] * right + this.up[1] * up,
      this.eye[2] + this.forward[2] * forward + this.right[2] * right + this.up[2] * up
    ];
    this.addOrientedBox(at(49, 18, -10 + bob), this.right, this.up, this.forward, [9, 5, 16], '#0d3f5b');
    this.addOrientedBox(at(58, 18, -8 + bob), this.right, this.up, this.forward, [6, 4, 10], '#1688a8');
    this.addOrientedBox(at(66, 18, -8 + bob), this.right, this.up, this.forward, [4, 3, 5], '#b6ffff');
    this.addOrientedBox(at(51, 18, -5 + bob), this.right, this.up, this.forward, [2, 1.5, 12], '#54edff');
    this.addOrientedBox(at(41, 18, -18 + bob), this.right, this.up, this.forward, [5, 7, 6], '#123a55');
    this.addOrientedBox(at(38, -20, -14 + bob), this.right, this.up, this.forward, [6, 8, 7], '#167392');
    this.addOrientedBox(at(38, 6, -17 + bob), this.right, this.up, this.forward, [5, 7, 6], '#1b8dad');
    if (player.shotCooldown > .18) {
      this.addOrientedBox(at(70, 18, -8), this.right, this.up, this.forward, [5, 4, 6], '#ffb74f');
    }
  }
  addGroundEnemy(enemy, player) {
    const x = enemy.x + enemy.w / 2, y = -enemy.y - enemy.h / 2, z = enemy.z || 0;
    const yaw = player ? Math.atan2(player.x + player.w / 2 - x, player.z - z) : -Math.PI / 2;
    const step = Math.sin(enemy.time * 10) * 2;
    const part = (ox, oy, oz, w, h, d, color, rz = 0) => {
      const pos = this.pointOnY(x, y, z, ox, oy, oz, yaw);
      this.addBox(pos[0], pos[1], pos[2], w, h, d, color, rz, yaw);
    };
    part(0, 0, 0, enemy.w, enemy.h * .76, 24, '#df3d57');
    part(-10, 4, 0, 4, 13, 18, '#ff7b83');
    part(10, 4, 0, 4, 13, 18, '#a82749');
    part(0, 1, 13, 21, 17, 3, '#42172c');
    for (const eye of [-1, 1]) {
      part(eye * 6.5, 2, 15, 7.5, 8, 2, '#180e25');
      part(eye * 6.5, 2, 16.2, 5, 5.5, 1.5, '#fff0e8');
      part(eye * 6.5, 1.5, 17.1, 2.2, 3.4, 1, '#ff3154');
      part(eye * 6.5 - .7, 2.3, 17.8, 1, 1.2, .7, '#ffffff');
      part(eye * 6.5, 7.1, 15, 8, 2.2, 2, '#ff8794', eye * -.12);
    }
    part(0, -6.2, 15, 12, 3.5, 2, '#210d20');
    part(-3.2, -6.2, 16.2, 2, 2.6, 1, '#fff0c8');
    part(3.2, -6.2, 16.2, 2, 2.6, 1, '#fff0c8');
    part(-6, -enemy.h * .53, 0, 8, 8, 10, '#ff6a76', -.35);
    part(6, -enemy.h * .53, 0, 8, 8, 10, '#ff6a76', .35);
    part(-7, -enemy.h * .08, 0, 7, 9 + step, 11, '#7e203c');
    part(7, -enemy.h * .08, 0, 7, 9 - step, 11, '#7e203c');
  }
  addFlyer(enemy, player) {
    const x = enemy.x + enemy.w / 2, y = -enemy.y - enemy.h / 2, z = enemy.z || 0;
    const yaw = player ? Math.atan2(player.x + player.w / 2 - x, player.z - z) : -Math.PI / 2;
    const boss = enemy.type === 'boss', scale = boss ? 1.75 : 1;
    const flap = Math.sin(enemy.time * (boss ? 7 : 12)) * .35;
    const part = (ox, oy, oz, w, h, d, color, rz = 0) => {
      const pos = this.pointOnY(x, y, z, ox, oy, oz, yaw);
      this.addBox(pos[0], pos[1], pos[2], w, h, d, color, rz, yaw);
    };
    const orb = (ox, oy, oz, rx, ry, rz, color, segments = 6, rings = 4) => {
      const pos = this.pointOnY(x, y, z, ox, oy, oz, yaw);
      this.addSphere(pos[0], pos[1], pos[2], rx, ry, rz, color, yaw, segments, rings);
    };
    part(-enemy.w * .58, flap * 15, -3, enemy.w * .72, 8, 10, '#582b87', flap);
    part(enemy.w * .58, -flap * 15, -3, enemy.w * .72, 8, 10, '#582b87', -flap);
    part(-enemy.w * .58, flap * 15 + 1, 2.5, enemy.w * .52, 2, 3, '#cf79ff', flap);
    part(enemy.w * .58, -flap * 15 + 1, 2.5, enemy.w * .52, 2, 3, '#cf79ff', -flap);
    orb(0, 0, 0, 17 * scale, 15 * scale, 13 * scale, boss ? '#a92fc1' : '#914bd0', 8, 5);
    orb(0, -7 * scale, 10 * scale, 10 * scale, 7 * scale, 3, '#d7a2ff');
    if (boss) {
      for (let eye = -1; eye <= 1; eye++) {
        orb(eye * 12, 1, 13, 5.5, 6, 2.5, '#481c73');
        orb(eye * 12, 1, 15, 3.5, 4, 1.5, '#fff0ff');
        orb(eye * 12, 1, 16.2, 1.6, 2.2, 1, '#ff456f', 5, 3);
      }
      part(0, 22, 0, 8, 12, 8, '#f76bff');
      part(0, 29, 0, 12, 4, 8, '#ffb6ff');
    } else {
      for (const eye of [-1, 1]) {
        orb(eye * 7, -1, 11.5, 5.5, 5.5, 2.5, '#481c73');
        orb(eye * 7, -1, 13.5, 3.7, 4, 1.8, '#fff0ff');
        orb(eye * 7, -1, 15, 1.8, 2.4, 1, '#ff456f', 5, 3);
        orb(eye * 7 - .8, .2, 15.8, .8, 1, .6, '#ffffff', 5, 3);
      }
      part(0, 14, 0, 4, 7, 4, '#662f9b');
      orb(0, 18, 0, 3, 3, 3, '#ffb6ff', 6, 4);
    }
  }
  addWorld(scene) {
    const { level, player, enemies, platforms, hazards, pads, checkpoints, secrets, coins, shots, particles, time } = scene;
    for (let i = 0; i < 13; i++) {
      const bx = i * 390 - 100, bh = 110 + i % 4 * 35;
      this.addBox(bx, -heightForCity(i, bh) / 2, -160, 82 + i % 3 * 20, bh, 18, '#192747');
      for (let wy = 0; wy < 3; wy++) this.addBox(bx - 20 + wy * 18, -bh / 2 - 12, -148, 4, 7, 2, '#315377');
    }
    for (const platform of platforms) {
      if (!platform.active || platform.x + platform.w < this.eye[0] - 900 || platform.x > this.eye[0] + 900) continue;
      const color = platform.type === 'moving' ? '#9a52dc' : platform.type === 'disappear' ? '#d34bb6' : platform.type === 'fall' ? '#bb8240' : '#226d9d';
      this.addBox(platform.x + platform.w / 2, -platform.y - platform.h / 2, 0, platform.w, platform.h, platform.depth, color);
      this.addBox(platform.x + platform.w - 2, -platform.y + 2, 0, 4, 2, platform.depth + 4, platform.type === 'moving' ? '#c989ff' : platform.type === 'disappear' ? '#ff8ce8' : platform.type === 'fall' ? '#ffc36a' : '#41dcff');
    }
    for (const hazard of hazards) {
      if (hazard.type === 'lava') {
        this.addBox(hazard.x + hazard.w / 2, -hazard.y - hazard.h / 2, 6, hazard.w, hazard.h, 80, '#a32345');
        for (let x = hazard.x + 10; x < hazard.x + hazard.w; x += 22) {
          this.addBox(x, -hazard.y - 5 + Math.sin(time * 5 + x) * 3, 48, 9, 4, 8, '#ff704c');
        }
      } else {
        for (let x = hazard.x + 10; x < hazard.x + hazard.w; x += 20) {
          this.addPyramid(x, -(hazard.y + hazard.h), 0, 18, hazard.h, 26, '#e94066');
        }
      }
    }
    for (const pad of pads) {
      this.addBox(pad.x + pad.w / 2, -pad.y - pad.h / 2, 4, pad.w, pad.h, 28, pad.used ? '#786d39' : '#d6a63b');
      this.addBox(pad.x + pad.w / 2, -pad.y - 2, 6, pad.w * .68, 3, 29, pad.used ? '#ac9e55' : '#fff28b');
    }
    for (const checkpoint of checkpoints) {
      const flag = checkpoint.active ? '#4feab0' : '#3a9dc2';
      this.addBox(checkpoint.x, -checkpoint.y - 43, 0, 5, 86, 8, '#658198');
      this.addBox(checkpoint.x + 12, -checkpoint.y - 76, 0, 25, 16, 5, flag);
      this.addBox(checkpoint.x + 11, -checkpoint.y - 76, 3, 5, 16, 1, '#d9ffff');
    }
    for (const secret of secrets) if (!secret.found) {
      const x = secret.x + secret.w / 2, y = -secret.y - secret.h / 2, z = 38;
      this.addBox(x - secret.w / 2, y, z, 2, secret.h, 2, '#e146c7');
      this.addBox(x + secret.w / 2, y, z, 2, secret.h, 2, '#e146c7');
      this.addBox(x, y - secret.h / 2, z, secret.w, 2, 2, '#e146c7');
      this.addBox(x, y + secret.h / 2, z, secret.w, 2, 2, '#e146c7');
    }
    for (const coin of coins) if (!coin.taken) {
      this.addSphere(coin.x, -coin.y, 0, 8, 11, 3, '#ffc94e', time * 1.7 + coin.x, 8, 5);
      this.addSphere(coin.x, -coin.y, 3, 4, 7, 1.5, '#fff0a8', time * 1.7 + coin.x, 6, 4);
    }
    for (const enemy of enemies) {
      if (!enemy.alive) continue;
      if (enemy.type === 'ground') this.addGroundEnemy(enemy, player);
      else this.addFlyer(enemy, player);
      const barWidth = enemy.type === 'boss' ? 64 : 30;
      const healthRatio = Math.max(0, enemy.health / enemy.maxHealth);
      const healthWidth = barWidth * healthRatio;
      const color = healthRatio > .6 ? '#58f2b2' : healthRatio > .3 ? '#ffd369' : '#ff5577';
      const center = [enemy.x + enemy.w / 2, -enemy.y + 10, enemy.z || 0];
      this.addOrientedBox(center, this.right, this.up, this.forward, [barWidth + 4, 6, 2], '#12182a');
      const fillCenter = [
        center[0] - this.right[0] * (barWidth - healthWidth) / 2,
        center[1] - this.right[1] * (barWidth - healthWidth) / 2,
        center[2] - this.right[2] * (barWidth - healthWidth) / 2
      ];
      this.addOrientedBox(fillCenter, this.right, this.up, this.forward, [healthWidth, 3, 2.5], color);
    }
    for (const shot of shots) this.addSphere(shot.x, -shot.y, shot.z, shot.r, shot.r, shot.r, shot.enemy ? '#b967fa' : '#45edff', 0, 6, 4);
    for (const particle of particles) this.addBox(particle.x, -particle.y, particle.z, particle.size, particle.size, particle.size, particle.color);
    const pulse = 1 + Math.sin(time * 3) * .04;
    this.addBox(level.finish, -463, -10, 48 * pulse, 102 * pulse, 4, '#08233e');
    this.addPortal(level.finish, -463, 0, 25 * pulse, 54 * pulse, '#37eaff');
    this.addPortal(level.finish, -463, 4, 18 * pulse, 45 * pulse, '#eb58da');
  }
  addMenu(time) {
    this.addBox(420, -360, -80, 110, 110, 110, '#147eae', time * .16);
    this.addBox(690, -310, -10, 58, 58, 58, '#ad4bd4', -time * .2);
    this.addBox(210, -470, 40, 35, 35, 35, '#41dcff', time * .4);
    for (let i = 0; i < 16; i++) {
      const x = i * 75, y = -230 - (i % 4) * 90;
      this.addBox(x, y, -140, 42, 6, 45, '#17294c', .12);
    }
  }
  render(scene) {
    const gl = this.gl, { state, player, dt, time } = scene;
    this.updateCamera(state === 'menu' ? null : player, dt, scene.shake);
    this.resetBatch();
    if (state === 'menu') this.addMenu(time);
    else this.addWorld(scene);
    const worldVertexCount = this.data.length / 9;
    if (state !== 'menu' && player && !player.dead) this.addViewModel(player, time);
    gl.clearColor(.008, .012, .03, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.useProgram(this.program);
    gl.uniformMatrix4fv(this.viewProjectionLocation, false, this.viewProjection);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
    const stride = 9 * 4;
    const data = new Float32Array(this.data);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW);
    const { position, normal, color } = this.attributes;
    gl.enableVertexAttribArray(position); gl.vertexAttribPointer(position, 3, gl.FLOAT, false, stride, 0);
    gl.enableVertexAttribArray(normal); gl.vertexAttribPointer(normal, 3, gl.FLOAT, false, stride, 12);
    gl.enableVertexAttribArray(color); gl.vertexAttribPointer(color, 3, gl.FLOAT, false, stride, 24);
    gl.enable(gl.DEPTH_TEST);
    gl.drawArrays(gl.TRIANGLES, 0, worldVertexCount);
    if (data.length / 9 > worldVertexCount) {
      gl.disable(gl.DEPTH_TEST);
      gl.drawArrays(gl.TRIANGLES, worldVertexCount, data.length / 9 - worldVertexCount);
      gl.enable(gl.DEPTH_TEST);
    }
  }
}

const heightForCity = (index, height) => height + index % 3 * 26;
