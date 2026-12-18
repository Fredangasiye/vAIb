import * as THREE from 'three';
import { backdropTex, asphaltTex, paveTex, woodTex, glowTex, paperTex, rng } from './textures.js';

export const SET = { x0: -24, x1: 96, z0: -22, z1: 14 }; // the model board
const CX = (SET.x0 + SET.x1) / 2;
const W = SET.x1 - SET.x0;
const D = SET.z1 - SET.z0;

export function buildWorld(scene, tier) {
  const out = { taxis: [], lamps: [], update: null };

  // ---------- lights ----------
  const hemi = new THREE.HemisphereLight('#8a7cc8', '#3a2418', 0.9);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight('#ffb27a', 2.2);
  sun.position.set(-30, 22, 18);
  sun.target.position.set(0, 0, -4);
  scene.add(sun, sun.target);
  if (tier.shadows) {
    sun.castShadow = true;
    sun.shadow.mapSize.set(tier.shadowSize, tier.shadowSize);
    const c = sun.shadow.camera;
    c.left = -30; c.right = 30; c.top = 26; c.bottom = -20; c.near = 1; c.far = 120;
    sun.shadow.bias = -0.0008;
    sun.shadow.normalBias = 0.04;
  }
  const fill = new THREE.DirectionalLight('#6f86ff', 0.35);
  fill.position.set(20, 30, 30);
  scene.add(fill);
  out.sun = sun;
  out.hemi = hemi;

  // ---------- the model board ----------
  const mdf = new THREE.MeshStandardMaterial({ color: '#cbb994', roughness: 0.9 });
  const board = new THREE.Mesh(new THREE.BoxGeometry(W, 1.2, D), [mdf, mdf, new THREE.MeshStandardMaterial({ color: '#5f6a4a', roughness: 1 }), mdf, mdf, mdf]);
  board.position.set(CX, -0.6, (SET.z0 + SET.z1) / 2);
  board.receiveShadow = true;
  scene.add(board);

  // road
  const road = new THREE.Mesh(new THREE.PlaneGeometry(W, 6), new THREE.MeshStandardMaterial({ map: asphaltTex(), roughness: 0.85 }));
  road.rotation.x = -Math.PI / 2;
  road.position.set(CX, 0.01, 2);
  road.receiveShadow = true;
  scene.add(road);
  // markings: dashed centre line, yellow edge lines (as on SA roads)
  const white = new THREE.MeshBasicMaterial({ color: '#e9e6df' });
  const yellow = new THREE.MeshBasicMaterial({ color: '#d9b23a' });
  const dash = new THREE.PlaneGeometry(1.6, 0.12);
  const dashes = new THREE.InstancedMesh(dash, white, Math.ceil(W / 3.2));
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0));
  for (let i = 0; i < dashes.count; i++) {
    m4.compose(new THREE.Vector3(SET.x0 + 1 + i * 3.2, 0.02, 2), q, new THREE.Vector3(1, 1, 1));
    dashes.setMatrixAt(i, m4);
  }
  scene.add(dashes);
  for (const z of [-0.75, 4.75]) {
    const l = new THREE.Mesh(new THREE.PlaneGeometry(W, 0.1), yellow);
    l.rotation.x = -Math.PI / 2;
    l.position.set(CX, 0.02, z);
    scene.add(l);
  }
  // pavements with kerbs
  const pave = new THREE.MeshStandardMaterial({ map: paveTex(), roughness: 0.95 });
  const kerb = new THREE.MeshStandardMaterial({ color: '#b7b2aa', roughness: 0.9 });
  for (const [z, d] of [[-2.25, 2.5], [6.25, 2.5]]) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(W, 0.16, d), pave);
    p.position.set(CX, 0.08, z);
    p.receiveShadow = true;
    scene.add(p);
  }
  for (const z of [-1.02, 5.02]) {
    const k = new THREE.Mesh(new THREE.BoxGeometry(W, 0.2, 0.12), kerb);
    k.position.set(CX, 0.1, z);
    scene.add(k);
  }
  // verge in front of the viewer
  const verge = new THREE.Mesh(new THREE.PlaneGeometry(W, SET.z1 - 7.5), new THREE.MeshStandardMaterial({ color: '#58693f', roughness: 1 }));
  verge.rotation.x = -Math.PI / 2;
  verge.position.set(CX, 0.005, (7.5 + SET.z1) / 2);
  verge.receiveShadow = true;
  scene.add(verge);

  // ---------- the painted backdrop (a film set's cyclorama) ----------
  const bdW = 170, bdH = 64;
  const bdGeo = new THREE.PlaneGeometry(bdW, bdH, 48, 1);
  const pos = bdGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i) / (bdW / 2);
    pos.setZ(i, Math.pow(Math.abs(x), 2.2) * 26);
  }
  bdGeo.computeVertexNormals();
  const backdrop = new THREE.Mesh(bdGeo, new THREE.MeshBasicMaterial({ map: backdropTex(), fog: false, toneMapped: true }));
  backdrop.position.set(CX, bdH / 2 - 1.2, SET.z0 + 1);
  scene.add(backdrop);
  // backdrop frame and braces, seen from behind in the reveal
  const flatMat = new THREE.MeshStandardMaterial({ color: '#d9d0c0', roughness: 1 });
  const back = new THREE.Mesh(bdGeo, new THREE.MeshStandardMaterial({ color: '#7d7466', roughness: 1, side: THREE.BackSide }));
  back.position.copy(backdrop.position);
  scene.add(back);
  for (let i = -3; i <= 3; i++) {
    const br = new THREE.Mesh(new THREE.BoxGeometry(0.6, bdH * 0.7, 0.6), flatMat);
    br.position.set(CX + i * 20, bdH * 0.35 - 1.2, SET.z0 - 6 + Math.pow(Math.abs(i / 4.25), 2.2) * 26);
    br.rotation.x = 0.35;
    scene.add(br);
  }

  // ---------- street lamps with light pools ----------
  const poleMat = new THREE.MeshStandardMaterial({ color: '#2d3036', roughness: 0.5, metalness: 0.5 });
  const headMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 2.3, 1.5), toneMapped: false });
  const pool = glowTex();
  const poolMat = new THREE.MeshBasicMaterial({ map: pool, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.9 });
  // placed between the buildings so no pole stands in front of a window
  [-17.5, -6.5, 6.5, 19.5, 31.5, 43, 55, 66.5, 80, 90].forEach((x, i) => {
    const z = i % 2 ? 7.0 : -2.9;
    const facing = z > 0 ? -1 : 1;
    const lamp = new THREE.Group();
    lamp.position.set(x, 0, z);
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.1, 5.2, 8), poleMat);
    p.position.y = 2.6;
    p.castShadow = true;
    lamp.add(p);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 1.3), poleMat);
    arm.position.set(0, 5.15, facing * 0.6);
    lamp.add(arm);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.12, 0.6), headMat);
    head.position.set(0, 5.05, facing * 1.2);
    lamp.add(head);
    const pl = new THREE.Mesh(new THREE.PlaneGeometry(6, 6), poolMat);
    pl.rotation.x = -Math.PI / 2;
    pl.position.set(0, 0.2, facing * 1.4);
    lamp.add(pl);
    scene.add(lamp);
    out.lamps.push(lamp);
  });

  // ---------- jacaranda trees ----------
  const r = rng(42);
  const trunkMat = new THREE.MeshStandardMaterial({ color: '#4a3326', roughness: 1 });
  const bloom = [
    new THREE.MeshStandardMaterial({ color: '#8f74d8', roughness: 0.9, flatShading: true }),
    new THREE.MeshStandardMaterial({ color: '#a487e6', roughness: 0.9, flatShading: true }),
    new THREE.MeshStandardMaterial({ color: '#7b62c6', roughness: 0.9, flatShading: true }),
  ];
  const petals = glowTex('170,140,235');
  const petalMat = new THREE.MeshBasicMaterial({ map: petals, transparent: true, depthWrite: false, opacity: 0.55 });
  const treeXs = [-16, -9, 6.6, 19.5, 31.8, 42.8, 55.2, 66.6, 78, 86];
  const crown = new THREE.IcosahedronGeometry(1, 0);
  treeXs.slice(0, tier.low ? 6 : 10).forEach((tx, i) => {
    const t = new THREE.Group();
    t.position.set(tx, 0, i % 3 === 2 ? 8.4 : -2.6);
    const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.2, 2.4, 6), trunkMat);
    tr.position.y = 1.2;
    tr.castShadow = true;
    t.add(tr);
    for (let k = 0; k < 5; k++) {
      const c = new THREE.Mesh(crown, bloom[k % 3]);
      c.position.set((r() - 0.5) * 1.8, 2.8 + r() * 1.1, (r() - 0.5) * 1.2);
      c.scale.setScalar(0.9 + r() * 0.7);
      c.rotation.set(r() * 3, r() * 3, 0);
      c.castShadow = true;
      t.add(c);
    }
    const carpet = new THREE.Mesh(new THREE.PlaneGeometry(4, 4), petalMat);
    carpet.rotation.x = -Math.PI / 2;
    carpet.position.y = 0.18;
    t.add(carpet);
    scene.add(t);
  });

  // ---------- minibus taxis ----------
  const taxiWhite = new THREE.MeshStandardMaterial({ color: '#efefea', roughness: 0.45, metalness: 0.1 });
  const glassM = new THREE.MeshStandardMaterial({ color: '#141822', roughness: 0.1, metalness: 0.4 });
  const tyre = new THREE.MeshStandardMaterial({ color: '#111', roughness: 0.9 });
  const headL = new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 2.8, 2.2), toneMapped: false });
  const tailL = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.5, 0.2, 0.15), toneMapped: false });
  const stripe = new THREE.MeshStandardMaterial({ color: '#d9b23a' });
  const wheelG = new THREE.CylinderGeometry(0.26, 0.26, 0.2, 12);
  wheelG.rotateX(Math.PI / 2);
  const mkTaxi = (lane, dir, x, speed) => {
    const t = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(3.6, 1.35, 1.6), taxiWhite);
    body.position.y = 1.0;
    body.castShadow = true;
    t.add(body);
    const nose = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.8, 1.6), taxiWhite);
    nose.position.set(2.05, 0.75, 0);
    t.add(nose);
    const ws = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.55, 1.5), glassM);
    ws.position.set(1.82, 1.32, 0);
    ws.rotation.z = -0.35;
    t.add(ws);
    const band = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.42, 1.62), glassM);
    band.position.set(-0.15, 1.3, 0);
    t.add(band);
    const st = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.08, 1.62), stripe);
    st.position.set(0, 0.62, 0);
    t.add(st);
    for (const wx of [-1.2, 1.5]) for (const wz of [-0.75, 0.75]) {
      const w = new THREE.Mesh(wheelG, tyre);
      w.position.set(wx, 0.3, wz);
      t.add(w);
    }
    for (const s of [-0.55, 0.55]) {
      const h = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.14, 0.24), headL);
      h.position.set(2.36, 0.75, s);
      t.add(h);
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.2, 0.16), tailL);
      tl.position.set(-1.81, 0.9, s);
      t.add(tl);
    }
    t.rotation.y = dir > 0 ? 0 : Math.PI;
    t.position.set(x, 0.02, lane);
    t.userData = { dir, speed };
    scene.add(t);
    out.taxis.push(t);
  };
  mkTaxi(0.6, 1, -10, 5.5);
  mkTaxi(0.6, 1, 40, 6.2);
  mkTaxi(3.4, -1, 70, 5);
  mkTaxi(3.4, -1, 10, 6.6);

  // ---------- the designer's desk (seen in the reveal) ----------
  const desk = new THREE.Mesh(new THREE.PlaneGeometry(520, 360), new THREE.MeshStandardMaterial({ map: woodTex(), roughness: 0.75 }));
  desk.material.map.repeat.set(4, 3);
  desk.rotation.x = -Math.PI / 2;
  desk.position.set(CX, -1.21, 20);
  desk.receiveShadow = true;
  scene.add(desk);
  // a mug
  const mugMat = new THREE.MeshStandardMaterial({ color: '#f2f0ec', roughness: 0.35 });
  const mug = new THREE.Group();
  mug.position.set(SET.x1 + 22, -1.2, 26);
  const mb = new THREE.Mesh(new THREE.CylinderGeometry(6, 5.6, 12, 32, 1, true), mugMat);
  mb.material.side = THREE.DoubleSide;
  mb.position.y = 6;
  mb.castShadow = true;
  mug.add(mb);
  const coffee = new THREE.Mesh(new THREE.CircleGeometry(5.8, 32), new THREE.MeshStandardMaterial({ color: '#3a2012', roughness: 0.2 }));
  coffee.rotation.x = -Math.PI / 2;
  coffee.position.y = 10.6;
  mug.add(coffee);
  const handle = new THREE.Mesh(new THREE.TorusGeometry(2.6, 0.7, 10, 24, Math.PI * 1.2), mugMat);
  handle.position.set(6, 6, 0);
  handle.rotation.z = -Math.PI * 0.6;
  mug.add(handle);
  scene.add(mug);
  // pencils
  const pencilMat = new THREE.MeshStandardMaterial({ color: '#f2b41b', roughness: 0.5 });
  const tipMat = new THREE.MeshStandardMaterial({ color: '#e6cfa6', roughness: 0.8 });
  for (let i = 0; i < 2; i++) {
    const pc = new THREE.Group();
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 34, 6), pencilMat);
    pc.add(shaft);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.7, 3, 6), tipMat);
    tip.position.y = 18.5;
    pc.add(tip);
    pc.rotation.z = Math.PI / 2;
    pc.rotation.y = 0.5 + i * 0.25;
    pc.position.set(SET.x0 - 20 + i * 3, -0.5, 30 + i * 4);
    pc.traverse((o) => (o.castShadow = true));
    scene.add(pc);
  }
  // street plan sketch
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(30, 41), new THREE.MeshStandardMaterial({ map: paperTex(), roughness: 0.9 }));
  sheet.rotation.x = -Math.PI / 2;
  sheet.rotation.z = 0.25;
  sheet.position.set(SET.x0 - 28, -1.18, 2);
  sheet.receiveShadow = true;
  scene.add(sheet);
  // film lights on stands, aimed at the set
  const standMat = new THREE.MeshStandardMaterial({ color: '#1b1c20', roughness: 0.5, metalness: 0.6 });
  const lensMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 2.6, 2), toneMapped: false });
  for (const [lx, lz, ry] of [[SET.x0 - 8, SET.z1 + 14, -0.7], [SET.x1 + 8, SET.z1 + 12, 0.7]]) {
    const st = new THREE.Group();
    st.position.set(lx, -1.2, lz);
    const legs = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 30, 8), standMat);
    legs.position.y = 15;
    st.add(legs);
    const head = new THREE.Group();
    head.position.y = 31;
    head.rotation.set(-0.45, ry, 0);
    const can = new THREE.Mesh(new THREE.CylinderGeometry(3, 3.6, 5, 16, 1, true), standMat);
    can.material.side = THREE.DoubleSide;
    can.rotation.x = Math.PI / 2;
    head.add(can);
    const lens = new THREE.Mesh(new THREE.CircleGeometry(2.9, 24), lensMat);
    lens.position.z = -2.4;
    lens.rotation.y = Math.PI;
    head.add(lens);
    st.add(head);
    scene.add(st);
  }

  // ---------- the hand that places a new building ----------
  const hand = new THREE.Group();
  const skin = new THREE.MeshStandardMaterial({ color: '#9a6448', roughness: 0.65 });
  const palm = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), skin);
  palm.scale.set(5.2, 1.8, 4.6);
  hand.add(palm);
  const fingerG = new THREE.CapsuleGeometry(0.85, 4.2, 6, 12);
  const fingers = [];
  [[-3.6, -2.2], [-1.2, -2.9], [1.3, -2.9], [3.6, -2.2]].forEach(([fx, fz]) => {
    const f = new THREE.Mesh(fingerG, skin);
    f.position.set(fx, -2.6, fz);
    f.rotation.x = 0.25;
    hand.add(f);
    fingers.push(f);
  });
  const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(1.0, 3.6, 6, 12), skin);
  thumb.position.set(-1, -2.4, 3.6);
  thumb.rotation.x = -0.35;
  hand.add(thumb);
  const arm = new THREE.Mesh(new THREE.CylinderGeometry(3.6, 4.4, 40, 20), new THREE.MeshStandardMaterial({ color: '#1d1d22', roughness: 0.9 }));
  arm.position.set(0, 20, 6);
  arm.rotation.x = -0.35;
  hand.add(arm);
  const cuff = new THREE.Mesh(new THREE.CylinderGeometry(3.8, 3.8, 2.5, 20), skin);
  cuff.position.set(0, 1.6, 1.4);
  cuff.rotation.x = -0.35;
  hand.add(cuff);
  hand.traverse((o) => (o.castShadow = true));
  // the new building it carries: clean white, still unpainted
  const newB = new THREE.Group();
  const nbMat = new THREE.MeshStandardMaterial({ color: '#f5f3ee', roughness: 0.6, emissive: '#ffffff', emissiveIntensity: 0.08 });
  const nb = new THREE.Mesh(new THREE.BoxGeometry(4.2, 5, 3.2), nbMat);
  nb.position.y = 2.5;
  newB.add(nb);
  const nbr = new THREE.Mesh((() => { const g = new THREE.ConeGeometry(Math.SQRT1_2, 1, 4, 1); g.rotateY(Math.PI / 4); g.translate(0, 0.5, 0); return g; })(), nbMat);
  nbr.scale.set(4.5, 1.6, 3.5);
  nbr.position.y = 5;
  newB.add(nbr);
  const nw = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.3), new THREE.MeshStandardMaterial({ color: '#ffd9a0', emissive: '#ffc070', emissiveIntensity: 2.4 }));
  nw.position.set(0, 3, 1.62);
  newB.add(nw);
  newB.traverse((o) => { o.castShadow = true; o.receiveShadow = true; });
  newB.visible = false;
  hand.visible = false;
  scene.add(hand, newB);
  out.hand = { hand, newB, fingers, thumb };

  // ---------- per-frame ----------
  out.update = (t, dt) => {
    out.taxis.forEach((tx) => {
      const { dir, speed } = tx.userData;
      tx.position.x += dir * speed * dt;
      if (dir > 0 && tx.position.x > SET.x1 - 2) tx.position.x = SET.x0 + 2;
      if (dir < 0 && tx.position.x < SET.x0 + 2) tx.position.x = SET.x1 - 2;
    });
  };
  return out;
}
