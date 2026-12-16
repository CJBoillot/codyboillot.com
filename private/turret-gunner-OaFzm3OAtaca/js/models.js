// Stylized low-poly models built from primitives with vertex colors (placeholder art).
// Each enemy is one or a few meshes sharing a per-instance material so it can flash and fade.
export function buildModels(THREE) {
  const tmpM = new THREE.Matrix4(), tmpQ = new THREE.Quaternion(), tmpE = new THREE.Euler(), tmpS = new THREE.Vector3(), tmpP = new THREE.Vector3();

  function P(geo, color, p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1]) {
    tmpE.set(r[0], r[1], r[2]); tmpQ.setFromEuler(tmpE);
    tmpM.compose(tmpP.set(p[0], p[1], p[2]), tmpQ, tmpS.set(s[0], s[1], s[2]));
    const g = (geo.index ? geo.toNonIndexed() : geo.clone()); g.applyMatrix4(tmpM);
    return [g, color];
  }
  function merge(parts) {
    let n = 0; for (const [g] of parts) n += g.attributes.position.count;
    const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3);
    let o = 0; const c = new THREE.Color();
    for (const [g, hex] of parts) {
      c.set(hex);
      const pa = g.attributes.position.array, na = g.attributes.normal.array, cnt = g.attributes.position.count;
      pos.set(pa, o * 3); nor.set(na, o * 3);
      for (let i = 0; i < cnt; i++) { col[(o + i) * 3] = c.r; col[(o + i) * 3 + 1] = c.g; col[(o + i) * 3 + 2] = c.b; }
      o += cnt;
    }
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    out.setAttribute('color', new THREE.BufferAttribute(col, 3));
    out.computeBoundingSphere();
    return out;
  }
  const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  const cyl = (rt, rb, h, seg = 8) => new THREE.CylinderGeometry(rt, rb, h, seg);
  const sph = (r, ws = 8, hs = 6) => new THREE.SphereGeometry(r, ws, hs);
  const H = Math.PI / 2;

  // palette
  const OLIVE = 0x6b7d3a, OLIVE_D = 0x4a5528, HELM = 0x3e4a22, SKIN = 0xe0b48a, BROWN = 0x5a3a22, BOOT = 0x2a2620,
    KHAKI = 0x9a9a5a, STEEL = 0x3a3d40, VEH = 0x66714a, VEH_D = 0x4d573a, TRACK = 0x2e2e28, AIR = 0x7c8566, AIR_L = 0xa8b0a0;

  // ---------- infantry
  function infantryBody(kind) {
    const uni = kind === 'runner' ? 0x8a8f4a : OLIVE;
    const parts = [
      P(box(0.75, 0.85, 0.45), uni, [0, 1.55, 0]),
      P(box(0.78, 0.12, 0.48), BROWN, [0, 1.16, 0]),
      P(box(0.42, 0.42, 0.42), SKIN, [0, 2.2, 0]),
      P(box(0.2, 0.7, 0.22), uni, [0.48, 1.55, 0.12], [-0.5, 0, 0]),
      P(box(0.2, 0.7, 0.22), uni, [-0.48, 1.55, 0.12], [-0.5, 0, 0]),
    ];
    if (kind === 'runner') parts.push(P(cyl(0.24, 0.26, 0.16), OLIVE_D, [0, 2.45, 0]), P(box(0.36, 0.04, 0.2), OLIVE_D, [0, 2.38, 0.22]));
    else parts.push(P(cyl(0.24, 0.34, 0.22, 10), HELM, [0, 2.46, 0]), P(cyl(0.4, 0.4, 0.05, 10), HELM, [0, 2.36, 0]));
    if (kind !== 'runner') parts.push(P(box(0.09, 0.09, 1.2), BROWN, [0.12, 1.45, 0.5], [0.15, 0, 0]));
    if (kind === 'sapper') parts.push(P(box(0.62, 0.62, 0.36), 0x8a3a20, [0, 1.6, -0.38]), P(cyl(0.1, 0.1, 0.7), 0x6a2a18, [0, 1.6, -0.62], [0, 0, H]));
    return merge(parts);
  }
  const legGeo = merge([P(box(0.26, 1.0, 0.3), OLIVE_D, [0, -0.5, 0]), P(box(0.28, 0.2, 0.4), BOOT, [0, -1.0, 0.05])]);
  const chuteGeo = merge([
    P(new THREE.SphereGeometry(1.9, 10, 4, 0, Math.PI * 2, 0, Math.PI / 2.2), 0xe8dcb0, [0, 3.9, 0], [0, 0, 0], [1, 0.6, 1]),
    P(box(0.03, 2.6, 0.03), 0x888870, [0.8, 2.9, 0], [0, 0, 0.55]), P(box(0.03, 2.6, 0.03), 0x888870, [-0.8, 2.9, 0], [0, 0, -0.55]),
    P(box(0.03, 2.6, 0.03), 0x888870, [0, 2.9, 0.8], [-0.55, 0, 0]), P(box(0.03, 2.6, 0.03), 0x888870, [0, 2.9, -0.8], [0.55, 0, 0]),
  ]);
  const bodyGeo = { rifleman: infantryBody('rifleman'), runner: infantryBody('runner'), sapper: infantryBody('sapper') };

  // ---------- vehicles
  const armoredGeo = merge([
    P(box(2.3, 1.1, 4.4), VEH, [0, 1.25, 0]), P(box(2.1, 0.6, 1.0), VEH_D, [0, 1.15, 2.5], [0.5, 0, 0]),
    ...[[1.2, 1.4], [-1.2, 1.4], [1.2, -1.4], [-1.2, -1.4]].map(([x, z]) => P(cyl(0.55, 0.55, 0.35, 10), TRACK, [x, 0.55, z], [0, 0, H])),
  ]);
  const armoredTurret = merge([P(box(1.2, 0.6, 1.3), VEH_D, [0, 0.3, 0]), P(cyl(0.07, 0.07, 1.3), STEEL, [0, 0.35, 1.2], [H, 0, 0])]);
  function tankHull(k, col, colD) {
    return merge([
      P(box(3.2 * k, 1.1 * k, 5.6 * k), col, [0, 1.05 * k, 0]),
      P(box(3.0 * k, 0.5 * k, 1.0 * k), colD, [0, 1.0 * k, 3.0 * k], [0.6, 0, 0]),
      P(box(0.7 * k, 1.0 * k, 6.0 * k), TRACK, [1.75 * k, 0.6 * k, 0]), P(box(0.7 * k, 1.0 * k, 6.0 * k), TRACK, [-1.75 * k, 0.6 * k, 0]),
      P(box(2.2 * k, 0.12 * k, 1.2 * k), k > 1.2 ? 0xff7a2a : 0x8a6a3a, [0, 1.63 * k, -2.25 * k]), // engine deck / boss vent
    ]);
  }
  function tankTurret(k, col) {
    return merge([P(box(2.2 * k, 0.9 * k, 2.4 * k), col, [0, 0.45 * k, -0.2 * k]), P(cyl(0.14 * k, 0.16 * k, 3.0 * k), STEEL, [0, 0.5 * k, 2.4 * k], [H, 0, 0]), P(cyl(0.3 * k, 0.3 * k, 0.25 * k), col, [0.5 * k, 1.0 * k, -0.6 * k])]);
  }
  const tankGeo = tankHull(1, VEH, VEH_D), tankTur = tankTurret(1, VEH_D);
  const bossGeo = tankHull(1.7, 0x4a553a, 0x3a432c), bossTur = tankTurret(1.7, 0x3a432c);

  const craftGeo = merge([
    P(box(3.8, 1.8, 9), 0x6f7d84, [0, 0.6, 0]), P(box(3.9, 0.15, 9.1), 0x56626a, [0, 1.5, 0]),
    P(box(0.2, 0.8, 8), 0x6f7d84, [1.85, 1.9, -0.3]), P(box(0.2, 0.8, 8), 0x6f7d84, [-1.85, 1.9, -0.3]), P(box(3.8, 1.4, 0.3), 0x56626a, [0, 2, -4.4]),
    ...[[-0.8, 1], [0.8, 1], [-0.8, -0.5], [0.8, -0.5], [-0.8, -2], [0.8, -2]].map(([x, z]) => P(cyl(0.22, 0.3, 0.2), HELM, [x, 2.15, z])),
  ]);
  const rampGeo = merge([P(box(3.5, 2.3, 0.22), 0x56626a, [0, 1.15, 0])]);

  // ---------- aircraft (face +Z)
  function plane(k, col, colL, engines) {
    const parts = [
      P(cyl(1.4 * k, 1.0 * k, 15 * k, 10), col, [0, 0, 0], [H, 0, 0]),
      P(sph(1.4 * k, 10, 6), col, [0, 0, 7.4 * k], [0, 0, 0], [1, 1, 1.3]),
      P(box(24 * k, 0.35 * k, 3.2 * k), col, [0, 0.6 * k, 0.5 * k]),
      P(box(0.3 * k, 2.6 * k, 2.2 * k), col, [0, 1.6 * k, -7 * k]),
      P(box(7 * k, 0.25 * k, 1.6 * k), col, [0, 0.4 * k, -7 * k]),
      P(box(0.32 * k, 1.0 * k, 1.2 * k), 0xe0c040, [0, 1.8 * k, -7.2 * k]), // tail band (fictional marking)
      P(box(2.4 * k, 0.5 * k, 2.6 * k), colL, [0, -0.9 * k, 1 * k]),
      P(box(1.6 * k, 0.5 * k, 1.2 * k), 0x2a3a4a, [0, 0.9 * k, 6.2 * k], [0.3, 0, 0]),
    ];
    for (const x of engines) parts.push(P(cyl(0.6 * k, 0.6 * k, 2.6 * k, 8), colL, [x * k, 0.4 * k, 1.6 * k], [H, 0, 0]));
    return merge(parts);
  }
  const transportGeo = plane(1, AIR, AIR_L, [4.5, -4.5]);
  const bomberGeo = plane(1.25, 0x5a6470, 0x7a8490, [4, -4, 8, -8]);
  const propGeo = merge([P(box(3, 0.18, 0.06), 0x222222), P(box(0.18, 3, 0.06), 0x222222)]);
  const heliGeo = merge([
    P(box(2.2, 2.0, 4.0), 0x4f5e3a, [0, 0.3, 0.5]), P(box(1.9, 1.3, 1.4), 0x8fc4d8, [0, 0.55, 2.9], [0.3, 0, 0]),
    P(box(0.5, 0.5, 5.2), 0x4f5e3a, [0, 0.7, -4.0]), P(box(0.2, 1.6, 1.0), 0x4f5e3a, [0, 1.3, -6.3]),
    P(box(0.1, 0.1, 4.2), 0x222222, [1, -0.9, 0.5]), P(box(0.1, 0.1, 4.2), 0x222222, [-1, -0.9, 0.5]),
    P(box(0.5, 0.5, 1.6), 0x3a4428, [1.6, -0.1, 0.8]), P(box(0.5, 0.5, 1.6), 0x3a4428, [-1.6, -0.1, 0.8]),
    P(cyl(0.3, 0.3, 0.6), 0x333333, [0, 1.5, 0.5]),
  ]);
  const rotorGeo = merge([P(box(11, 0.06, 0.4), 0x222222), P(box(0.4, 0.06, 11), 0x222222)]);
  const crateGeo = merge([P(box(1.3, 1.1, 1.3), 0xb08850, [0, 0.55, 0]), P(box(1.32, 0.25, 1.32), 0xf0f0e0, [0, 0.55, 0]), P(box(0.25, 1.12, 1.32), 0xd04030, [0, 0.55, 0])]);

  function make(type) {
    const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
    const root = new THREE.Group();
    const out = { root, mat };
    const add = (geo, parent = root) => { const m = new THREE.Mesh(geo, mat); parent.add(m); return m; };
    if (type === 'rifleman' || type === 'runner' || type === 'sapper' || type === 'para') {
      const k = type === 'para' ? 'rifleman' : type;
      const body = new THREE.Group(); root.add(body); add(bodyGeo[k], body); out.body = body;
      const lL = new THREE.Group(), lR = new THREE.Group(); lL.position.set(0.18, 1.1, 0); lR.position.set(-0.18, 1.1, 0); root.add(lL, lR); add(legGeo, lL); add(legGeo, lR); out.legL = lL; out.legR = lR;
      if (type === 'sapper') { const l = new THREE.Mesh(new THREE.SphereGeometry(0.12, 6, 4), new THREE.MeshBasicMaterial({ color: 0xff3020 })); l.position.set(0, 2.0, -0.6); body.add(l); out.light = l; }
      if (type === 'para') { out.chute = add(chuteGeo); lL.rotation.x = 0.3; lR.rotation.x = -0.2; }
      root.scale.setScalar(1.35);
    } else if (type === 'armored') { add(armoredGeo); const t = new THREE.Group(); t.position.y = 1.8; root.add(t); add(armoredTurret, t); out.turret = t; }
    else if (type === 'tank') { add(tankGeo); const t = new THREE.Group(); t.position.y = 1.6; root.add(t); add(tankTur, t); out.turret = t; }
    else if (type === 'boss') { add(bossGeo); const t = new THREE.Group(); t.position.y = 1.6 * 1.7; root.add(t); add(bossTur, t); out.turret = t; }
    else if (type === 'craft') { add(craftGeo); const r = new THREE.Group(); r.position.set(0, -0.2, 4.5); root.add(r); add(rampGeo, r); out.ramp = r; }
    else if (type === 'transport' || type === 'bomber') {
      const k = type === 'bomber' ? 1.25 : 1;
      add(type === 'bomber' ? bomberGeo : transportGeo);
      out.props = (type === 'bomber' ? [4, -4, 8, -8] : [4.5, -4.5]).map(x => { const p = add(propGeo); p.position.set(x * k, 0.4 * k, 3 * k); return p; });
    } else if (type === 'heli') { add(heliGeo); const r = add(rotorGeo); r.position.y = 1.85; out.rotor = r; }
    else if (type === 'crate') { add(crateGeo); out.chute = add(chuteGeo); out.chute.scale.setScalar(0.9); }
    return out;
  }

  // ---------- props
  const hedgehog = merge([
    P(box(2.6, 0.25, 0.25), 0x4a4a46, [0, 0, 0], [0, 0, 0.7]), P(box(2.6, 0.25, 0.25), 0x4a4a46, [0, 0, 0], [0, H, -0.7]), P(box(2.6, 0.25, 0.25), 0x55554f, [0, 0, 0], [0, 0.8, 0]),
  ]);
  const post = merge([P(box(0.12, 1.2, 0.12), 0x5a4a32, [0, 0.6, 0])]);
  const wall = merge([P(box(6, 1.7, 1.3), 0xa8a49a, [0, 0.85, 0]), P(box(6.05, 0.2, 1.4), 0x8e8a80, [0, 1.75, 0])]);
  const sandbag = merge([P(box(1.0, 0.34, 0.55), 0xb8a070), P(box(0.9, 0.08, 0.5), 0xc8b080, [0, 0.17, 0])]);
  const ammoCrate = merge([P(box(0.9, 0.5, 0.55), 0x5f6a36, [0, 0.25, 0]), P(box(0.92, 0.08, 0.57), 0x4a5428, [0, 0.5, 0])]);
  const ship = merge([P(box(8, 5, 46), 0x6a7078, [0, 2, 0]), P(box(6, 6, 10), 0x7a8088, [0, 7, -3]), P(cyl(1.2, 1.4, 6), 0x5a6068, [0, 12, -2]), P(cyl(0.6, 0.6, 9), 0x5a6068, [0, 9, 12], [H * 0.9, 0, 0])]);
  const cloud = merge([P(new THREE.IcosahedronGeometry(12, 0), 0xffffff), P(new THREE.IcosahedronGeometry(9, 0), 0xffffff, [12, -2, 3]), P(new THREE.IcosahedronGeometry(8, 0), 0xffffff, [-11, -3, -2]), P(new THREE.IcosahedronGeometry(7, 0), 0xffffff, [4, 4, -6])]);

  // ---------- first-person guns (point down -Z)
  const gunMetal = new THREE.MeshPhongMaterial({ color: 0x3a3e42, shininess: 50, specular: 0x555555 });
  const gunOlive = new THREE.MeshLambertMaterial({ color: 0x5f6e3a });
  const gunWood = new THREE.MeshLambertMaterial({ color: 0x6a4428 });
  function gm(geo, mat, p, r = [0, 0, 0]) { const m = new THREE.Mesh(geo, mat); m.position.set(...p); m.rotation.set(...r); return m; }
  function withMuzzle(g, z, y = 0) { const mz = new THREE.Object3D(); mz.position.set(0, y, z); g.add(mz); g.userData.muzzle = mz; return g; }
  function gunMG() {
    const g = new THREE.Group();
    g.add(gm(box(0.26, 0.24, 0.75), gunMetal, [0, 0, -0.35]));
    for (const x of [0.08, -0.08]) { g.add(gm(cyl(0.035, 0.035, 1.4, 8), gunMetal, [x, 0.02, -1.35], [H, 0, 0])); g.add(gm(cyl(0.062, 0.062, 0.8, 8), gunOlive, [x, 0.02, -1.0], [H, 0, 0])); }
    g.add(gm(box(0.2, 0.22, 0.3), gunOlive, [0.24, -0.05, -0.35]));
    g.add(gm(box(0.07, 0.22, 0.07), gunWood, [0.13, -0.15, 0.05])); g.add(gm(box(0.07, 0.22, 0.07), gunWood, [-0.13, -0.15, 0.05]));
    g.add(gm(box(0.04, 0.08, 0.04), gunMetal, [0, 0.16, -0.6]));
    return withMuzzle(g, -2.05, 0.02);
  }
  function gunCannon() {
    const g = new THREE.Group();
    g.add(gm(cyl(0.1, 0.12, 1.9, 10), gunMetal, [0, 0, -1.2], [H, 0, 0]));
    g.add(gm(box(0.3, 0.3, 0.3), gunMetal, [0, 0, -2.2]));
    g.add(gm(box(0.45, 0.42, 0.6), gunOlive, [0, 0, -0.15]));
    g.add(gm(box(1.5, 0.5, 0.06), gunOlive, [0, -0.08, -0.6], [-0.15, 0, 0]));
    g.add(gm(box(0.07, 0.24, 0.07), gunWood, [0.18, -0.2, 0.1]));
    return withMuzzle(g, -2.4);
  }
  function gunFlak() {
    const g = new THREE.Group();
    g.add(gm(box(0.36, 0.36, 0.8), gunMetal, [0, 0, -0.3]));
    for (const x of [0.1, -0.1]) for (const y of [0.1, -0.1]) g.add(gm(cyl(0.032, 0.032, 1.5, 6), gunMetal, [x, y, -1.3], [H, 0, 0]));
    g.add(gm(cyl(0.18, 0.18, 0.16, 12), gunOlive, [0.3, 0.05, -0.35], [0, 0, H])); g.add(gm(cyl(0.18, 0.18, 0.16, 12), gunOlive, [-0.3, 0.05, -0.35], [0, 0, H]));
    g.add(gm(box(0.07, 0.22, 0.07), gunWood, [0.12, -0.24, 0.05])); g.add(gm(box(0.07, 0.22, 0.07), gunWood, [-0.12, -0.24, 0.05]));
    return withMuzzle(g, -2.05);
  }

  return { make, hedgehog, post, wall, sandbag, ammoCrate, ship, cloud, gunMG, gunCannon, gunFlak };
}
