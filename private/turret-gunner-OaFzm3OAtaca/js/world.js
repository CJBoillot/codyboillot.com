// Environment visuals: sky, lighting, fog, terrain mesh, ocean, props, craters, atmosphere presets.
// Owner: ChatGPT (visuals). Gameplay code only calls the functions returned by buildWorld().
import { groundH, LANES, clamp, rand } from './terrain.js?v=5';
const DEG = Math.PI / 180;

export function buildWorld(THREE, scene, M) {
  const SKY = { day: { top: 0x3f8fd0, horizon: 0xcfe6ee, fog: 0xc4dde4, hemi: 1.05, sun: 1.6 },
                night: { top: 0x0a1530, horizon: 0x2a3d5a, fog: 0x22324a, hemi: 0.45, sun: 0.35 } };
  const hemi = new THREE.HemisphereLight(0xdff2ff, 0x8a7a55, 1.05);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff1d6, 1.6);
  sun.position.set(90, 200, 140);
  scene.add(sun);
  scene.fog = new THREE.Fog(SKY.day.fog, 160, 900);
  const boomLight = new THREE.PointLight(0xffa050, 0, 60, 1.6);
  scene.add(boomLight);

  // sky dome
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color(SKY.day.top) }, horizon: { value: new THREE.Color(SKY.day.horizon) } },
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: 'uniform vec3 top; uniform vec3 horizon; varying vec3 vP; void main(){ float t = clamp(vP.y*1.6+0.05,0.0,1.0); gl_FragColor = vec4(mix(horizon, top, pow(t,0.7)),1.0); }'
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1400, 24, 12), skyMat);
  scene.add(sky);

  // ------------------------------------------------------------------ terrain
  function buildTerrain() {
    const W = 760, D = 560, sx = 190, sz = 160;
    const g = new THREE.PlaneGeometry(W, D, sx, sz);
    g.rotateX(-Math.PI / 2);
    g.translate(0, 0, -D / 2 + 60); // z from +60 to -500
    const pos = g.attributes.position;
    const col = new Float32Array(pos.count * 3);
    const c = new THREE.Color();
    const grass = new THREE.Color(0x7a8f45), grass2 = new THREE.Color(0x92a352), dirt = new THREE.Color(0xa88a5a),
          sand = new THREE.Color(0xe8cf95), wet = new THREE.Color(0xc2a874), under = new THREE.Color(0x7fb5a0);
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), d = -pos.getZ(i);
      const h = groundH(x, d);
      pos.setY(i, h);
      const n = (Math.sin(x * 0.31) * Math.cos(d * 0.27) + 1) * 0.5;
      if (d < 7) c.copy(grass).lerp(grass2, n);
      else if (d < 27) c.copy(dirt).lerp(grass, clamp((27 - d) / 20 - 0.2, 0, 1) * 0.7);
      else if (h > 0.6) c.copy(sand).offsetHSL(0, 0, (n - 0.5) * 0.05);
      else if (h > -0.4) c.copy(wet);
      else c.copy(under);
      col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true }));
    scene.add(m);
  }
  buildTerrain();

  // ocean (flat-shaded low poly, CPU waves)
  const oceanGeo = new THREE.PlaneGeometry(1800, 1100, 72, 40);
  oceanGeo.rotateX(-Math.PI / 2);
  oceanGeo.translate(0, 0, -90 - 550);
  const oceanBase = Float32Array.from(oceanGeo.attributes.position.array);
  const ocean = new THREE.Mesh(oceanGeo, new THREE.MeshPhongMaterial({ color: 0x2aa3a8, flatShading: true, shininess: 60, specular: 0x88ccdd, transparent: true, opacity: 0.88 }));
  scene.add(ocean);
  const foam = new THREE.Mesh(new THREE.PlaneGeometry(760, 5), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.5, depthWrite: false }));
  foam.rotation.x = -Math.PI / 2; foam.position.set(0, 0.08, -101);
  scene.add(foam);
  function updateOcean(t) {
    const p = oceanGeo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = oceanBase[i * 3], z = oceanBase[i * 3 + 2];
      p.array[i * 3 + 1] = Math.sin(x * 0.045 + t * 0.9) * 0.35 + Math.sin(z * 0.07 - t * 1.4) * 0.3;
    }
    p.needsUpdate = true;
    foam.material.opacity = 0.35 + Math.sin(t * 1.3) * 0.2;
    foam.position.z = -101 + Math.sin(t * 1.3) * 2.5;
  }


  // props: hedgehogs, wire, seawall, sandbags, ships, clouds
  function buildProps() {
    const dummy = new THREE.Object3D();
    const placeInstanced = (geo, mat, list) => {
      const im = new THREE.InstancedMesh(geo, mat, list.length);
      list.forEach((t, i) => { dummy.position.set(t[0], t[1], t[2]); dummy.rotation.set(0, t[3] || 0, 0); dummy.scale.setScalar(t[4] || 1); dummy.updateMatrix(); im.setMatrixAt(i, dummy.matrix); });
      scene.add(im); return im;
    };
    const vmat = new THREE.MeshLambertMaterial({ vertexColors: true });
    const hh = [];
    for (let i = 0; i < 46; i++) { const x = rand(-170, 170), d = rand(38, 85); hh.push([x, groundH(x, d) + 0.6, -d, rand(0, 3), rand(0.9, 1.2)]); }
    placeInstanced(M.hedgehog, vmat, hh);
    // wire posts and wire lines
    const posts = [], pts = [];
    for (let x = -170; x <= 170; x += 4) {
      const d = 20 + Math.sin(x * 0.2) * 1.0, y = groundH(x, d);
      posts.push([x, y, -d, 0, 1]);
      for (const hy of [0.35, 0.8]) {
        const nx = x + 4, nd = 20 + Math.sin(nx * 0.2) * 1.0, ny = groundH(nx, nd);
        pts.push(x, y + hy, -d, nx, ny + hy + 0.15 * Math.sin(x), -nd);
      }
    }
    placeInstanced(M.post, vmat, posts);
    const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    scene.add(new THREE.LineSegments(wg, new THREE.LineBasicMaterial({ color: 0x3a3a34 })));
    // seawall with lane gaps
    const wall = [];
    for (let x = -200; x <= 200; x += 6) { if (Math.abs(x - LANES.L) < 8 || Math.abs(x - LANES.R) < 8 || Math.abs(x) < 7) continue; wall.push([x, groundH(x, 32) - 0.2, -32, 0, 1]); }
    placeInstanced(M.wall, vmat, wall);
    // sandbags around the emplacement (arc in front of the gun)
    const bags = [];
    for (let a = -110; a <= 110; a += 7.5) for (let row = 0; row < 3; row++) {
      const r = 3.4 + (row === 2 ? 0.05 : 0), ang = a * DEG + (row % 2 ? 3.75 * DEG : 0);
      bags.push([Math.sin(ang) * r, 21.12 + row * 0.33, -Math.cos(ang) * r, -ang, 1]);
    }
    placeInstanced(M.sandbag, vmat, bags);
    const crate = new THREE.Mesh(M.ammoCrate, vmat); crate.position.set(-1.6, 20.98, 1.0); crate.rotation.y = 0.4; scene.add(crate);
    const crate2 = crate.clone(); crate2.position.set(1.7, 20.98, 0.6); crate2.rotation.y = -0.3; scene.add(crate2);
    // distant ships and clouds
    for (let i = 0; i < 6; i++) { const s = new THREE.Mesh(M.ship, vmat); s.position.set(rand(-600, 600), -0.5, -rand(650, 950)); s.rotation.y = rand(-0.4, 0.4) + (Math.random() < 0.5 ? Math.PI : 0); s.scale.setScalar(rand(1, 1.6)); scene.add(s); }
    const cloudMat = new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: 0x99aabb, flatShading: true, fog: false });
    for (let i = 0; i < 14; i++) { const c = new THREE.Mesh(M.cloud, cloudMat); c.position.set(rand(-900, 900), rand(200, 330), -rand(300, 1100)); c.scale.set(rand(2, 4), rand(1, 1.6), rand(2, 3)); scene.add(c); }
  }
  buildProps();

  // craters (pooled decals)
  const craterMat = new THREE.MeshBasicMaterial({ color: 0x4a3a28, transparent: true, opacity: 0.55, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  const craters = []; let craterIdx = 0;
  for (let i = 0; i < 24; i++) { const m = new THREE.Mesh(new THREE.CircleGeometry(1, 10), craterMat); m.rotation.x = -Math.PI / 2; m.visible = false; scene.add(m); craters.push(m); }
  function addCrater(p, r) { if (p.y < 0.2) return; const m = craters[craterIdx++ % craters.length]; m.visible = true; m.position.set(p.x, groundH(p.x, -p.z) + 0.06, p.z); m.scale.setScalar(r); }

  // mod: null | 'night' | 'fog' (wave modifiers that change the look)
  function setAtmosphere(mod) {
    const night = mod === 'night', fog = mod === 'fog';
    const P = night ? SKY.night : SKY.day;
    skyMat.uniforms.top.value.set(P.top); skyMat.uniforms.horizon.value.set(fog ? 0xb8c4c8 : P.horizon);
    scene.fog.color.set(fog ? 0xb8c4c8 : P.fog); scene.fog.near = fog ? 25 : 160; scene.fog.far = fog ? 210 : 900;
    hemi.intensity = P.hemi; sun.intensity = P.sun;
  }

  return { boomLight, updateOcean, addCrater, setAtmosphere };
}
