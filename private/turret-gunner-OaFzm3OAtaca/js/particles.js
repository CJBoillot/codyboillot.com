// Pooled GPU point particles: one draw call for normal-blended effects, one for additive ones.
const KINDS = {
  dust:   { add: false, color: [0.85, 0.75, 0.55], s0: 1.4, s1: 4.0, life: 0.9, up: 3, spread: 2.5, grav: -3, alpha: 0.75 },
  spark:  { add: true,  color: [1.0, 0.85, 0.5],  s0: 0.5, s1: 0.1, life: 0.3, up: 4, spread: 10, grav: -12, alpha: 1 },
  smoke:  { add: false, color: [0.35, 0.33, 0.31], s0: 3.0, s1: 10, life: 2.4, up: 2.5, spread: 1.6, grav: 0.4, alpha: 0.55 },
  splash: { add: false, color: [0.9, 0.97, 1.0],  s0: 1.0, s1: 2.6, life: 0.9, up: 9, spread: 3, grav: -16, alpha: 0.9 },
  fire:   { add: true,  color: [1.0, 0.55, 0.18], s0: 3.2, s1: 6.5, life: 0.55, up: 3, spread: 5, grav: 1, alpha: 0.95 },
  flak:   { add: true,  color: [1.0, 0.85, 0.45], s0: 4.5, s1: 1.0, life: 0.3, up: 0, spread: 9, grav: 0, alpha: 1 },
  muzzle: { add: true,  color: [1.0, 0.85, 0.4],  s0: 1.6, s1: 0.6, life: 0.09, up: 0, spread: 0, grav: 0, alpha: 1 },
  glow:   { add: true,  color: [1.0, 0.6, 0.25],  s0: 2.5, s1: 3.5, life: 0.5, up: 0, spread: 0, grav: 0, alpha: 1 },
};

export class Particles {
  constructor(THREE, scene, camera, renderer) {
    this.THREE = THREE; this.camera = camera; this.renderer = renderer;
    this.sys = [this.make(false, 700), this.make(true, 700)];
    this.sys.forEach(s => scene.add(s.points));
    this.resize();
  }
  make(additive, N) {
    const THREE = this.THREE;
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(N * 3), size = new Float32Array(N), rgba = new Float32Array(N * 4);
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('size', new THREE.BufferAttribute(size, 1).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('rgba', new THREE.BufferAttribute(rgba, 4).setUsage(THREE.DynamicDrawUsage));
    const mat = new THREE.ShaderMaterial({
      uniforms: { scale: { value: 500 } }, transparent: true, depthWrite: false,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      vertexShader: `attribute float size; attribute vec4 rgba; uniform float scale; varying vec4 vC;
        void main(){ vC = rgba; vec4 mv = modelViewMatrix * vec4(position,1.0); gl_PointSize = size * scale / max(0.1, -mv.z); gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `varying vec4 vC; void main(){ vec2 c = gl_PointCoord - 0.5; float d = length(c); if (d > 0.5) discard; gl_FragColor = vec4(vC.rgb, vC.a * smoothstep(0.5, 0.15, d)); }`,
    });
    const points = new THREE.Points(geo, mat); points.frustumCulled = false;
    const p = [];
    for (let i = 0; i < N; i++) p.push({ life: 0, max: 1, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, k: null });
    return { points, geo, mat, p, N, next: 0 };
  }
  resize() {
    const h = this.renderer.getDrawingBufferSize(new this.THREE.Vector2()).y;
    this.baseH = h;
  }
  emit(pos, kind, n = 1) { this.burst(pos, kind, n, 0.25); }
  burst(pos, kind, n = 8, spreadMul = 1) {
    const k = KINDS[kind]; if (!k) return;
    const s = this.sys[k.add ? 1 : 0];
    for (let i = 0; i < n; i++) {
      const q = s.p[s.next]; s.next = (s.next + 1) % s.N;
      q.k = k; q.life = q.max = k.life * (0.7 + Math.random() * 0.6);
      q.x = pos.x; q.y = pos.y; q.z = pos.z;
      const sp = k.spread * spreadMul;
      q.vx = (Math.random() - 0.5) * sp * 2; q.vy = k.up * (0.5 + Math.random()) + (Math.random() - 0.5) * sp; q.vz = (Math.random() - 0.5) * sp * 2;
      q.sz = 0.75 + Math.random() * 0.5;
    }
  }
  update(dt) {
    const scale = this.baseH / (2 * Math.tan(this.camera.fov * Math.PI / 360));
    for (const s of this.sys) {
      s.mat.uniforms.scale.value = scale;
      const pos = s.geo.attributes.position.array, size = s.geo.attributes.size.array, rgba = s.geo.attributes.rgba.array;
      for (let i = 0; i < s.N; i++) {
        const q = s.p[i];
        if (q.life <= 0) { if (size[i] !== 0) { size[i] = 0; rgba[i * 4 + 3] = 0; } continue; }
        q.life -= dt;
        const k = q.k, t = 1 - Math.max(0, q.life) / q.max;
        q.vy += k.grav * dt; const drag = Math.exp(-dt * 1.5); q.vx *= drag; q.vz *= drag;
        q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt;
        pos[i * 3] = q.x; pos[i * 3 + 1] = q.y; pos[i * 3 + 2] = q.z;
        size[i] = (k.s0 + (k.s1 - k.s0) * t) * q.sz;
        rgba[i * 4] = k.color[0]; rgba[i * 4 + 1] = k.color[1]; rgba[i * 4 + 2] = k.color[2];
        rgba[i * 4 + 3] = k.alpha * (1 - t) * (q.life > 0 ? 1 : 0);
      }
      s.geo.attributes.position.needsUpdate = true; s.geo.attributes.size.needsUpdate = true; s.geo.attributes.rgba.needsUpdate = true;
    }
  }
}
