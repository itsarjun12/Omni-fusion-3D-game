import * as THREE from 'three';
import { OMNI_GREEN } from './constants.js';
import { createCelMesh, celMat, getMagmaTexture, getCosmicTexture } from './celMaterial.js';

function createOmnitrixBadge(radius = 0.24) {
  const g = new THREE.Group();
  const bezel = new THREE.Mesh(
    new THREE.CylinderGeometry(radius, radius, 0.09, 16),
    celMat(0xf8fafc)
  );
  bezel.rotation.x = Math.PI / 2;
  g.add(bezel);

  const dial = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.8, radius * 0.8, 0.11, 16),
    new THREE.MeshBasicMaterial({ color: OMNI_GREEN })
  );
  dial.rotation.x = Math.PI / 2;
  g.add(dial);

  const tri = new THREE.Mesh(
    new THREE.BoxGeometry(radius * 0.9, radius * 0.9, 0.13),
    new THREE.MeshBasicMaterial({ color: 0x050505 })
  );
  tri.rotation.z = Math.PI / 4;
  tri.scale.set(0.42, 0.95, 1);
  g.add(tri);

  return g;
}

function buildHuman() {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  // Legs (jeans)
  const legL = createCelMesh(new THREE.BoxGeometry(0.32, 0.95, 0.34), 0x3f6212);
  legL.position.set(-0.2, 0.48, 0);
  body.add(legL);
  const legR = createCelMesh(new THREE.BoxGeometry(0.32, 0.95, 0.34), 0x3f6212);
  legR.position.set(0.2, 0.48, 0);
  body.add(legR);

  // Sneakers
  const shoeMat = 0x1e293b;
  const shoeL = createCelMesh(new THREE.BoxGeometry(0.34, 0.18, 0.52), shoeMat);
  shoeL.position.set(0, -0.42, 0.08);
  legL.add(shoeL);
  const shoeR = createCelMesh(new THREE.BoxGeometry(0.34, 0.18, 0.52), shoeMat);
  shoeR.position.set(0, -0.42, 0.08);
  legR.add(shoeR);

  // Torso (green jacket with white stripe)
  const torso = createCelMesh(new THREE.BoxGeometry(0.84, 0.95, 0.48), 0x16a34a);
  torso.position.y = 1.42;
  body.add(torso);

  const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.96, 0.5), celMat(0xf8fafc));
  stripe.position.y = 1.42;
  body.add(stripe);

  const badge = createOmnitrixBadge(0.16);
  badge.position.set(0.24, 1.56, 0.25);
  body.add(badge);

  // Head
  const head = createCelMesh(new THREE.BoxGeometry(0.56, 0.58, 0.54), 0xfdba74);
  head.position.y = 2.18;
  body.add(head);

  // Brown spiky hair
  const hair = createCelMesh(new THREE.BoxGeometry(0.62, 0.26, 0.6), 0x451a03);
  hair.position.set(0, 2.46, -0.02);
  body.add(hair);

  // Eyes
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x15803d });
  [-0.14, 0.14].forEach(ex => {
    const e = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.06), eyeMat);
    e.position.set(ex, 2.2, 0.27);
    body.add(e);
  });

  // Arms
  const armL = new THREE.Group();
  armL.position.set(-0.56, 1.8, 0);
  const aL = createCelMesh(new THREE.BoxGeometry(0.26, 0.85, 0.26), 0x16a34a);
  aL.position.y = -0.35;
  armL.add(aL);
  // Omnitrix watch on left wrist
  const watch = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.14, 0.32),
    new THREE.MeshBasicMaterial({ color: OMNI_GREEN })
  );
  watch.position.y = -0.62;
  armL.add(watch);
  body.add(armL);

  const armR = new THREE.Group();
  armR.position.set(0.56, 1.8, 0);
  const aR = createCelMesh(new THREE.BoxGeometry(0.26, 0.85, 0.26), 0x16a34a);
  aR.position.y = -0.35;
  armR.add(aR);
  body.add(armR);

  return {
    root,
    body,
    parts: { armL, armR, legL, legR, head, torso }
  };
}

// 1. FOUR-FLY (Four Arms + Stinkfly)
function buildFourFly() {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const skin = 0xdc2626;
  const armor = 0x18181b;
  const slime = 0xa3e635;

  // Heavy legs
  const legL = createCelMesh(new THREE.BoxGeometry(0.52, 1.25, 0.56), skin);
  legL.position.set(-0.42, 0.65, 0);
  body.add(legL);
  const legR = createCelMesh(new THREE.BoxGeometry(0.52, 1.25, 0.56), skin);
  legR.position.set(0.42, 0.65, 0);
  body.add(legR);

  // Chitin belt
  const belt = createCelMesh(new THREE.BoxGeometry(1.42, 0.38, 0.86), armor);
  belt.position.y = 1.28;
  body.add(belt);

  // Massive muscular torso
  const torso = createCelMesh(new THREE.BoxGeometry(1.75, 1.48, 1.05), skin);
  torso.position.y = 2.1;
  body.add(torso);

  // Insectoid chitin shoulder armor plates
  const plateL = createCelMesh(new THREE.BoxGeometry(0.75, 0.55, 1.15), armor);
  plateL.position.set(-0.85, 2.7, 0);
  plateL.rotation.z = 0.25;
  body.add(plateL);
  const plateR = createCelMesh(new THREE.BoxGeometry(0.75, 0.55, 1.15), armor);
  plateR.position.set(0.85, 2.7, 0);
  plateR.rotation.z = -0.25;
  body.add(plateR);

  // Omnitrix on chest
  const badge = createOmnitrixBadge(0.26);
  badge.position.set(0, 2.2, 0.55);
  body.add(badge);

  // Head + 4 glowing yellow-green eyes on stalks!
  const head = new THREE.Group();
  head.position.set(0, 3.05, 0.12);
  const skull = createCelMesh(new THREE.BoxGeometry(0.86, 0.72, 0.78), skin);
  head.add(skull);
  const helmet = createCelMesh(new THREE.BoxGeometry(0.92, 0.28, 0.84), armor);
  helmet.position.y = 0.28;
  head.add(helmet);

  const eyeMat = new THREE.MeshBasicMaterial({ color: slime });
  const stalkOffsets = [
    [-0.55, 0.25, 0.28],
    [0.55, 0.25, 0.28],
    [-0.4, 0.56, 0.18],
    [0.4, 0.56, 0.18]
  ];
  stalkOffsets.forEach(([sx, sy, sz]) => {
    const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.08, 0.42, 6), celMat(armor));
    stalk.position.set(sx * 0.65, sy * 0.75 + 0.1, sz);
    stalk.rotation.z = sx > 0 ? -0.6 : 0.6;
    head.add(stalk);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 10), eyeMat);
    eye.position.set(sx, sy + 0.12, sz + 0.06);
    head.add(eye);
  });
  body.add(head);

  // FOUR muscular arms (2 upper + 2 lower)
  const makeArm = (x, y, side, scale = 1) => {
    const g = new THREE.Group();
    g.position.set(x, y, 0.1);
    const bicep = createCelMesh(new THREE.BoxGeometry(0.56 * scale, 1.05 * scale, 0.56 * scale), skin);
    bicep.position.y = -0.35 * scale;
    g.add(bicep);
    const bracer = createCelMesh(new THREE.BoxGeometry(0.62 * scale, 0.46 * scale, 0.62 * scale), armor);
    bracer.position.y = -0.82 * scale;
    g.add(bracer);
    const fist = createCelMesh(new THREE.BoxGeometry(0.68 * scale, 0.52 * scale, 0.68 * scale), skin);
    fist.position.y = -1.16 * scale;
    g.add(fist);
    g.rotation.z = side * 0.22;
    body.add(g);
    return g;
  };
  const armUL = makeArm(-1.25, 2.55, -1, 1.08);
  const armUR = makeArm(1.25, 2.55, 1, 1.08);
  const armLL = makeArm(-1.12, 1.78, -1, 0.9);
  const armLR = makeArm(1.12, 1.78, 1, 0.9);

  // Translucent buzzing insectoid wings
  const wingMat = celMat(0xd9f99d, {
    transparent: true,
    opacity: 0.58,
    side: THREE.DoubleSide,
    emissive: 0x65a30d,
    emissiveIntensity: 0.45,
    depthWrite: false
  });
  const wingL = new THREE.Group();
  wingL.position.set(-0.4, 2.45, -0.58);
  const wLMesh = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.9, 0.08), wingMat);
  wLMesh.position.set(-1.1, 0.2, -0.2);
  wLMesh.rotation.z = 0.28;
  wingL.add(wLMesh);
  body.add(wingL);

  const wingR = new THREE.Group();
  wingR.position.set(0.4, 2.45, -0.58);
  const wRMesh = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.9, 0.08), wingMat);
  wRMesh.position.set(1.1, 0.2, -0.2);
  wRMesh.rotation.z = -0.28;
  wingR.add(wRMesh);
  body.add(wingR);

  // Sharp scorpion tail
  const tail = new THREE.Group();
  tail.position.set(0, 1.45, -0.58);
  for (let i = 0; i < 4; i++) {
    const seg = createCelMesh(new THREE.BoxGeometry(0.32 - i * 0.04, 0.55, 0.34 - i * 0.04), armor);
    seg.position.set(0, 0.35 + i * 0.42, -0.45 - i * 0.14);
    seg.rotation.x = 0.55 - i * 0.32;
    tail.add(seg);
  }
  const stinger = new THREE.Mesh(
    new THREE.ConeGeometry(0.22, 0.72, 6),
    new THREE.MeshBasicMaterial({ color: slime })
  );
  stinger.position.set(0, 2.0, -0.5);
  stinger.rotation.x = Math.PI * 0.68;
  tail.add(stinger);
  body.add(tail);

  return {
    root,
    body,
    parts: { armL: armUL, armR: armUR, armLL, armLR, legL, legR, wingL, wingR, tail, head, torso }
  };
}

// 2. HEAT-LR8 (XLR8 + Heatblast)
function buildHeatLR8() {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const magmaTex = getMagmaTexture();
  const rockMatOpts = { map: magmaTex, emissive: 0xea580c, emissiveIntensity: 0.45 };

  // Aerodynamic velociraptor legs + glowing wheeled feet
  const makeLeg = (x) => {
    const g = new THREE.Group();
    g.position.set(x, 1.05, 0);
    const thigh = createCelMesh(new THREE.BoxGeometry(0.36, 0.78, 0.52), 0xffffff, rockMatOpts);
    thigh.position.set(0, -0.22, -0.05);
    thigh.rotation.x = -0.35;
    g.add(thigh);
    const shin = createCelMesh(new THREE.BoxGeometry(0.26, 0.7, 0.28), 0x1c1917);
    shin.position.set(0, -0.68, -0.15);
    shin.rotation.x = 0.4;
    g.add(shin);
    const wheel = new THREE.Mesh(
      new THREE.SphereGeometry(0.26, 12, 12),
      new THREE.MeshBasicMaterial({ color: 0xfacc15 })
    );
    wheel.position.set(0, -0.94, 0.14);
    g.add(wheel);
    body.add(g);
    return g;
  };
  const legL = makeLeg(-0.34);
  const legR = makeLeg(0.34);

  // Sleek leaning volcanic torso
  const torso = createCelMesh(new THREE.BoxGeometry(0.95, 1.25, 0.72), 0xffffff, rockMatOpts);
  torso.position.set(0, 1.65, 0.12);
  torso.rotation.x = 0.34;
  body.add(torso);

  const badge = createOmnitrixBadge(0.2);
  badge.position.set(0, 1.72, 0.62);
  badge.rotation.x = 0.3;
  body.add(badge);

  // Fiery visor helmet head
  const head = new THREE.Group();
  head.position.set(0, 2.38, 0.48);
  const helm = createCelMesh(new THREE.ConeGeometry(0.42, 1.25, 7), 0x1c1917);
  helm.rotation.x = -Math.PI * 0.44;
  head.add(helm);
  const visor = new THREE.Mesh(
    new THREE.BoxGeometry(0.56, 0.22, 0.32),
    new THREE.MeshBasicMaterial({ color: 0xfacc15 })
  );
  visor.position.set(0, 0.02, 0.36);
  head.add(visor);
  const flameCrest = new THREE.Mesh(
    new THREE.ConeGeometry(0.36, 0.85, 6),
    new THREE.MeshBasicMaterial({ color: 0xf97316 })
  );
  flameCrest.position.set(0, 0.48, -0.15);
  flameCrest.rotation.x = -0.6;
  head.add(flameCrest);
  body.add(head);

  // Clawed speedster arms
  const armL = new THREE.Group();
  armL.position.set(-0.62, 1.98, 0.22);
  const aL = createCelMesh(new THREE.BoxGeometry(0.26, 0.92, 0.28), 0xffffff, rockMatOpts);
  aL.position.y = -0.4;
  armL.add(aL);
  const clawL = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.42, 5), new THREE.MeshBasicMaterial({ color: 0xfef08a }));
  clawL.position.set(0, -0.95, 0.14);
  clawL.rotation.x = Math.PI * 0.7;
  armL.add(clawL);
  body.add(armL);

  const armR = new THREE.Group();
  armR.position.set(0.62, 1.98, 0.22);
  const aR = createCelMesh(new THREE.BoxGeometry(0.26, 0.92, 0.28), 0xffffff, rockMatOpts);
  aR.position.y = -0.4;
  armR.add(aR);
  const clawR = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.42, 5), new THREE.MeshBasicMaterial({ color: 0xfef08a }));
  clawR.position.set(0, -0.95, 0.14);
  clawR.rotation.x = Math.PI * 0.7;
  armR.add(clawR);
  body.add(armR);

  // Long blazing raptor tail
  const tail = new THREE.Group();
  tail.position.set(0, 1.35, -0.35);
  const tailCore = createCelMesh(new THREE.ConeGeometry(0.32, 2.2, 6), 0x1c1917);
  tailCore.rotation.x = -Math.PI * 0.56;
  tailCore.position.z = -1.0;
  tail.add(tailCore);
  const tailFlame = new THREE.Mesh(
    new THREE.SphereGeometry(0.38, 10, 10),
    new THREE.MeshBasicMaterial({ color: 0xf97316 })
  );
  tailFlame.position.set(0, 0.2, -1.9);
  tail.add(tailFlame);
  body.add(tail);

  return {
    root,
    body,
    parts: { armL, armR, legL, legR, head, tail, torso, tailFlame }
  };
}

// 3. GHOST-HEAD (Diamondhead + Ghostfreak)
function buildGhostHead() {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const crystalOpts = {
    transparent: true,
    opacity: 0.88,
    emissive: 0x0d9488,
    emissiveIntensity: 0.45
  };

  // Floating ectoplasm cloak skirt (no stiff legs!)
  const cloak = createCelMesh(new THREE.ConeGeometry(1.05, 1.85, 7), 0x1e293b, {
    transparent: true,
    opacity: 0.84,
    outlineColor: 0x0f766e
  });
  cloak.position.y = 0.98;
  body.add(cloak);

  // Jagged translucent teal crystal torso
  const torso = createCelMesh(new THREE.OctahedronGeometry(0.92, 0), 0x2dd4bf, crystalOpts);
  torso.scale.set(1.05, 1.35, 0.72);
  torso.position.y = 2.0;
  body.add(torso);

  // Back crystal shards
  [-0.55, 0.55].forEach(sx => {
    const spike = createCelMesh(new THREE.ConeGeometry(0.24, 1.3, 4), 0x5eead4, crystalOpts);
    spike.position.set(sx, 2.75, -0.45);
    spike.rotation.z = sx > 0 ? -0.45 : 0.45;
    spike.rotation.x = -0.35;
    body.add(spike);
  });

  const badge = createOmnitrixBadge(0.22);
  badge.position.set(0, 2.02, 0.62);
  body.add(badge);

  // Faceted crystal head with single shifting magenta eye slit!
  const head = new THREE.Group();
  head.position.set(0, 3.12, 0.08);
  const skull = createCelMesh(new THREE.ConeGeometry(0.55, 1.15, 5), 0x5eead4, crystalOpts);
  skull.rotation.x = Math.PI;
  head.add(skull);

  const slit = new THREE.Mesh(
    new THREE.BoxGeometry(0.62, 0.14, 0.16),
    new THREE.MeshBasicMaterial({ color: 0x09090b })
  );
  slit.position.set(0, 0.08, 0.44);
  head.add(slit);

  const eye = new THREE.Mesh(
    new THREE.SphereGeometry(0.11, 10, 10),
    new THREE.MeshBasicMaterial({ color: 0xe879f9 })
  );
  eye.position.set(0, 0.08, 0.5);
  head.add(eye);
  body.add(head);

  // Crystalline blade arms
  const makeBladeArm = (side) => {
    const g = new THREE.Group();
    g.position.set(side * 1.05, 2.25, 0);
    const arm = createCelMesh(new THREE.BoxGeometry(0.38, 0.92, 0.42), 0x14b8a6, crystalOpts);
    arm.position.y = -0.35;
    g.add(arm);
    const blade = createCelMesh(new THREE.ConeGeometry(0.24, 1.4, 4), 0x99f6e4, {
      emissive: 0x14b8a6,
      emissiveIntensity: 0.7
    });
    blade.position.set(0, -1.25, 0.15);
    blade.rotation.x = Math.PI;
    g.add(blade);
    body.add(g);
    return g;
  };
  const armL = makeBladeArm(-1);
  const armR = makeBladeArm(1);

  // Tattered ghostly tendrils behind
  const tendrils = [];
  for (let i = 0; i < 4; i++) {
    const t = new THREE.Mesh(
      new THREE.ConeGeometry(0.16, 1.35, 5),
      celMat(0x334155, { transparent: true, opacity: 0.7 })
    );
    t.position.set((i - 1.5) * 0.42, 1.2, -0.6);
    t.rotation.x = -0.45;
    body.add(t);
    tendrils.push(t);
  }

  return {
    root,
    body,
    parts: { armL, armR, head, torso, eye, cloak, tendrils }
  };
}

// 4. JET-SAUR (Humungousaur + Jetray)
function buildJetSaur() {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const hide = 0xb45309;
  const armor = 0x7c2d12;
  const gold = 0xfacc15;
  const ventColor = OMNI_GREEN;

  // Massive pillar legs
  const legL = createCelMesh(new THREE.BoxGeometry(0.86, 1.55, 0.92), hide);
  legL.position.set(-0.68, 0.78, 0);
  body.add(legL);
  const legR = createCelMesh(new THREE.BoxGeometry(0.86, 1.55, 0.92), hide);
  legR.position.set(0.68, 0.78, 0);
  body.add(legR);

  // Colossal armored chest
  const torso = createCelMesh(new THREE.BoxGeometry(2.45, 1.95, 1.55), hide);
  torso.position.y = 2.48;
  body.add(torso);

  const chestPlate = createCelMesh(new THREE.BoxGeometry(2.0, 0.95, 0.4), armor);
  chestPlate.position.set(0, 2.75, 0.75);
  body.add(chestPlate);

  // Glowing green energy vents
  const ventMat = new THREE.MeshBasicMaterial({ color: ventColor });
  [-0.78, 0.78].forEach(vx => {
    const v = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.18, 0.14), ventMat);
    v.position.set(vx, 3.05, 0.9);
    body.add(v);
  });

  const badge = createOmnitrixBadge(0.32);
  badge.position.set(0, 2.58, 0.98);
  body.add(badge);

  // Prehistoric head with golden crest
  const head = new THREE.Group();
  head.position.set(0, 3.68, 0.35);
  const skull = createCelMesh(new THREE.BoxGeometry(1.1, 0.78, 1.15), armor);
  head.add(skull);
  [-0.36, 0.36].forEach(ex => {
    const eye = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.14, 0.1), ventMat);
    eye.position.set(ex, 0.12, 0.56);
    head.add(eye);
  });
  const horn = createCelMesh(new THREE.ConeGeometry(0.24, 0.65, 5), gold);
  horn.position.set(0, 0.55, 0.25);
  head.add(horn);
  body.add(head);

  // Heavy brawler arms
  const makeArm = (side) => {
    const g = new THREE.Group();
    g.position.set(side * 1.62, 3.0, 0);
    const upper = createCelMesh(new THREE.BoxGeometry(0.78, 1.5, 0.78), hide);
    upper.position.y = -0.58;
    g.add(upper);
    const fist = createCelMesh(new THREE.BoxGeometry(0.95, 0.85, 0.95), armor);
    fist.position.y = -1.55;
    g.add(fist);
    body.add(g);
    return g;
  };
  const armL = makeArm(-1);
  const armR = makeArm(1);

  // ENORMOUS golden-yellow bio-mechanical manta ray wings
  const wingMat = celMat(gold, {
    emissive: 0xca8a04,
    emissiveIntensity: 0.25,
    side: THREE.DoubleSide
  });
  const wingL = new THREE.Group();
  wingL.position.set(-1.1, 2.75, -0.78);
  const wL = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.4, 0.18), wingMat);
  wL.position.set(-1.6, 0, -0.1);
  wL.rotation.z = 0.18;
  wingL.add(wL);
  body.add(wingL);

  const wingR = new THREE.Group();
  wingR.position.set(1.1, 2.75, -0.78);
  const wR = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.4, 0.18), wingMat);
  wR.position.set(1.6, 0, -0.1);
  wR.rotation.z = -0.18;
  wingR.add(wR);
  body.add(wingR);

  // Heavy spiked tail
  const tail = new THREE.Group();
  tail.position.set(0, 1.85, -0.78);
  const tSeg = createCelMesh(new THREE.ConeGeometry(0.55, 2.9, 6), armor);
  tSeg.rotation.x = -Math.PI * 0.56;
  tSeg.position.z = -1.35;
  tail.add(tSeg);
  const tip = new THREE.Mesh(
    new THREE.SphereGeometry(0.32, 8, 8),
    new THREE.MeshBasicMaterial({ color: OMNI_GREEN })
  );
  tip.position.set(0, 0.2, -2.7);
  tail.add(tip);
  body.add(tail);

  return {
    root,
    body,
    parts: { armL, armR, legL, legR, wingL, wingR, tail, head, torso }
  };
}

// 5. CHILL-X (Alien X + Big Chill)
function buildChillX() {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const cosmicTex = getCosmicTexture();
  const cosmicOpts = {
    map: cosmicTex,
    emissive: 0x1e3a8a,
    emissiveIntensity: 0.45,
    outlineColor: 0x38bdf8
  };

  // Weightless floating legs
  const legL = createCelMesh(new THREE.BoxGeometry(0.34, 1.15, 0.36), 0xffffff, cosmicOpts);
  legL.position.set(-0.28, 0.72, 0);
  body.add(legL);
  const legR = createCelMesh(new THREE.BoxGeometry(0.34, 1.15, 0.36), 0xffffff, cosmicOpts);
  legR.position.set(0.28, 0.72, 0);
  body.add(legR);

  // Sleek cosmic obsidian torso
  const torso = createCelMesh(new THREE.BoxGeometry(1.12, 1.4, 0.68), 0xffffff, cosmicOpts);
  torso.position.y = 1.98;
  body.add(torso);

  const badge = createOmnitrixBadge(0.2);
  badge.position.set(0, 2.1, 0.38);
  body.add(badge);

  // Head with cosmic crown & frost hood feel
  const head = new THREE.Group();
  head.position.set(0, 3.0, 0.04);
  const skull = createCelMesh(new THREE.BoxGeometry(0.64, 0.72, 0.64), 0xffffff, cosmicOpts);
  head.add(skull);
  // 3 cosmic horns
  [-0.22, 0, 0.22].forEach((hx, idx) => {
    const h = createCelMesh(new THREE.ConeGeometry(0.11, idx === 1 ? 0.56 : 0.4, 5), 0xe0f2fe, {
      emissive: 0x38bdf8,
      emissiveIntensity: 0.7
    });
    h.position.set(hx, 0.52 + (idx === 1 ? 0.08 : 0), 0);
    head.add(h);
  });
  // Glowing cyan cosmic eyes
  [-0.16, 0.16].forEach(ex => {
    const eye = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, 0.09, 0.08),
      new THREE.MeshBasicMaterial({ color: 0x7dd3fc })
    );
    eye.position.set(ex, 0.05, 0.33);
    head.add(eye);
  });
  body.add(head);

  // Frost-tipped arms
  const makeArm = (side) => {
    const g = new THREE.Group();
    g.position.set(side * 0.76, 2.45, 0);
    const arm = createCelMesh(new THREE.BoxGeometry(0.28, 1.15, 0.3), 0xffffff, cosmicOpts);
    arm.position.y = -0.45;
    g.add(arm);
    const cuff = new THREE.Mesh(
      new THREE.BoxGeometry(0.36, 0.24, 0.36),
      new THREE.MeshBasicMaterial({ color: 0x7dd3fc })
    );
    cuff.position.y = -0.92;
    g.add(cuff);
    body.add(g);
    return g;
  };
  const armL = makeArm(-1);
  const armR = makeArm(1);

  // Massive translucent moth-like ice wings!
  const iceWingMat = celMat(0xbae6fd, {
    transparent: true,
    opacity: 0.62,
    side: THREE.DoubleSide,
    emissive: 0x0ea5e9,
    emissiveIntensity: 0.55,
    depthWrite: false
  });
  const wingL = new THREE.Group();
  wingL.position.set(-0.45, 2.28, -0.38);
  const wTopL = new THREE.Mesh(new THREE.BoxGeometry(2.8, 1.35, 0.08), iceWingMat);
  wTopL.position.set(-1.35, 0.38, -0.1);
  wTopL.rotation.z = 0.28;
  wingL.add(wTopL);
  const wBotL = new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.25, 0.08), iceWingMat);
  wBotL.position.set(-0.95, -0.78, -0.15);
  wBotL.rotation.z = -0.35;
  wingL.add(wBotL);
  body.add(wingL);

  const wingR = new THREE.Group();
  wingR.position.set(0.45, 2.28, -0.38);
  const wTopR = new THREE.Mesh(new THREE.BoxGeometry(2.8, 1.35, 0.08), iceWingMat);
  wTopR.position.set(1.35, 0.38, -0.1);
  wTopR.rotation.z = -0.28;
  wingR.add(wTopR);
  const wBotR = new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.25, 0.08), iceWingMat);
  wBotR.position.set(0.95, -0.78, -0.15);
  wBotR.rotation.z = 0.35;
  wingR.add(wBotR);
  body.add(wingR);

  // Cosmic halo ring behind back
  const halo = new THREE.Mesh(
    new THREE.RingGeometry(1.3, 1.45, 32),
    new THREE.MeshBasicMaterial({ color: 0x7dd3fc, side: THREE.DoubleSide, transparent: true, opacity: 0.65 })
  );
  halo.position.set(0, 2.4, -0.58);
  body.add(halo);

  return {
    root,
    body,
    parts: { armL, armR, legL, legR, wingL, wingR, head, torso, halo }
  };
}

// 6. OMNI-APEX (ALL 10 ALIENS FUSED!)
// Four Arms + Stinkfly + XLR8 + Heatblast + Diamondhead + Ghostfreak + Humungousaur + Jetray + Alien X + Big Chill
function buildOmniApex() {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const cosmicTex = getCosmicTexture();
  const magmaTex = getMagmaTexture();
  const cosmicOpts = { map: cosmicTex, emissive: 0x1e3a8a, emissiveIntensity: 0.55, outlineColor: 0x39ff14 };
  const magmaOpts = { map: magmaTex, emissive: 0xea580c, emissiveIntensity: 0.55 };
  const crystalOpts = { transparent: true, opacity: 0.9, emissive: 0x0d9488, emissiveIntensity: 0.65 };

  // Massive pillar legs (Humungousaur) + glowing speed wheels (XLR8)
  const makeLeg = (x) => {
    const g = new THREE.Group();
    g.position.set(x, 1.35, 0);
    const leg = createCelMesh(new THREE.BoxGeometry(0.72, 1.4, 0.78), 0xffffff, cosmicOpts);
    leg.position.y = -0.58;
    g.add(leg);
    const armor = createCelMesh(new THREE.BoxGeometry(0.78, 0.55, 0.84), 0x7c2d12);
    armor.position.y = -0.95;
    g.add(armor);
    const wheel = new THREE.Mesh(
      new THREE.SphereGeometry(0.32, 12, 12),
      new THREE.MeshBasicMaterial({ color: 0xfacc15 })
    );
    wheel.position.set(0, -1.24, 0.25);
    g.add(wheel);
    body.add(g);
    return g;
  };
  const legL = makeLeg(-0.62);
  const legR = makeLeg(0.62);

  // Ghostfreak floating ectoplasm tattered cloak skirt
  const cloak = createCelMesh(new THREE.ConeGeometry(1.5, 2.0, 8), 0x0f172a, {
    transparent: true,
    opacity: 0.72,
    outlineColor: 0xe879f9
  });
  cloak.position.set(0, 1.25, -0.22);
  body.add(cloak);

  // Colossal Alien X cosmic torso + Humungousaur armored chest plate + Heatblast magma shoulders
  const torso = createCelMesh(new THREE.BoxGeometry(2.35, 1.95, 1.4), 0xffffff, cosmicOpts);
  torso.position.y = 2.48;
  body.add(torso);

  const chestPlate = createCelMesh(new THREE.BoxGeometry(1.9, 0.92, 0.42), 0xffffff, magmaOpts);
  chestPlate.position.set(0, 2.7, 0.74);
  body.add(chestPlate);

  // Shifting Ghostfreak magenta eye slit on chest!
  const chestSlit = new THREE.Mesh(
    new THREE.BoxGeometry(0.95, 0.16, 0.12),
    new THREE.MeshBasicMaterial({ color: 0x09090b })
  );
  chestSlit.position.set(0, 2.15, 0.76);
  body.add(chestSlit);
  const eye = new THREE.Mesh(
    new THREE.SphereGeometry(0.11, 10, 10),
    new THREE.MeshBasicMaterial({ color: 0xe879f9 })
  );
  eye.position.set(0, 2.15, 0.84);
  body.add(eye);

  // Glowing Omnitrix emblem on chest center
  const badge = createOmnitrixBadge(0.36);
  badge.position.set(0, 2.72, 0.98);
  body.add(badge);

  // Diamondhead teal crystal shoulder spikes
  [-1.25, 1.25].forEach((sx) => {
    const spike = createCelMesh(new THREE.ConeGeometry(0.38, 1.55, 4), 0x2dd4bf, crystalOpts);
    spike.position.set(sx, 3.65, 0);
    spike.rotation.z = sx > 0 ? -0.55 : 0.55;
    body.add(spike);
  });

  // Head: XLR8 visor + Alien X 3 horns + Heatblast flame crest + Stinkfly 4 glowing eye stalks!
  const head = new THREE.Group();
  head.position.set(0, 3.82, 0.25);
  const skull = createCelMesh(new THREE.BoxGeometry(1.0, 0.82, 0.95), 0xffffff, cosmicOpts);
  head.add(skull);

  const visor = new THREE.Mesh(
    new THREE.BoxGeometry(0.84, 0.22, 0.2),
    new THREE.MeshBasicMaterial({ color: 0x39ff14 })
  );
  visor.position.set(0, 0.06, 0.48);
  head.add(visor);

  // Alien X horns
  [-0.32, 0, 0.32].forEach((hx, idx) => {
    const horn = createCelMesh(new THREE.ConeGeometry(0.14, idx === 1 ? 0.72 : 0.52, 5), 0xfacc15, {
      emissive: 0xca8a04,
      emissiveIntensity: 0.55
    });
    horn.position.set(hx, 0.65 + (idx === 1 ? 0.1 : 0), 0.1);
    head.add(horn);
  });

  // Heatblast crown flame
  const flameCrest = new THREE.Mesh(
    new THREE.ConeGeometry(0.45, 1.0, 6),
    new THREE.MeshBasicMaterial({ color: 0xf97316 })
  );
  flameCrest.position.set(0, 0.72, -0.35);
  flameCrest.rotation.x = -0.55;
  head.add(flameCrest);

  // Stinkfly 4 glowing yellow-green eye stalks
  const slimeEyeMat = new THREE.MeshBasicMaterial({ color: 0xa3e635 });
  [[-0.68, 0.25, 0.25], [0.68, 0.25, 0.25], [-0.55, 0.58, 0.15], [0.55, 0.58, 0.15]].forEach(([sx, sy, sz]) => {
    const st = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 0.45, 6), celMat(0x18181b));
    st.position.set(sx * 0.7, sy * 0.75 + 0.1, sz);
    st.rotation.z = sx > 0 ? -0.6 : 0.6;
    head.add(st);
    const e = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), slimeEyeMat);
    e.position.set(sx, sy + 0.12, sz + 0.05);
    head.add(e);
  });
  body.add(head);

  // FOUR ARMS: Upper crimson brute fists (Four Arms) + Lower crystal blade gauntlets (Diamondhead)!
  const makeUpperArm = (side) => {
    const g = new THREE.Group();
    g.position.set(side * 1.55, 3.05, 0.1);
    const bicep = createCelMesh(new THREE.BoxGeometry(0.68, 1.25, 0.68), 0xdc2626);
    bicep.position.y = -0.42;
    g.add(bicep);
    const fist = createCelMesh(new THREE.BoxGeometry(0.84, 0.72, 0.84), 0xffffff, magmaOpts);
    fist.position.y = -1.25;
    g.add(fist);
    g.rotation.z = side * 0.24;
    body.add(g);
    return g;
  };
  const armL = makeUpperArm(-1);
  const armR = makeUpperArm(1);

  const makeLowerArm = (side) => {
    const g = new THREE.Group();
    g.position.set(side * 1.38, 2.02, 0.12);
    const arm = createCelMesh(new THREE.BoxGeometry(0.46, 0.95, 0.46), 0x14b8a6, crystalOpts);
    arm.position.y = -0.35;
    g.add(arm);
    const blade = createCelMesh(new THREE.ConeGeometry(0.28, 1.65, 4), 0x99f6e4, {
      emissive: 0x39ff14,
      emissiveIntensity: 0.75
    });
    blade.position.set(0, -1.38, 0.18);
    blade.rotation.x = Math.PI;
    g.add(blade);
    g.rotation.z = side * 0.2;
    body.add(g);
    return g;
  };
  const armLL = makeLowerArm(-1);
  const armLR = makeLowerArm(1);

  // DUAL WING PAIRS: Jetray golden manta wings (upper) + Big Chill icy moth wings (lower)!
  const goldWingMat = celMat(0xfacc15, { emissive: 0xea580c, emissiveIntensity: 0.35, side: THREE.DoubleSide });
  const iceWingMat = celMat(0xbae6fd, {
    transparent: true,
    opacity: 0.68,
    side: THREE.DoubleSide,
    emissive: 0x0ea5e9,
    emissiveIntensity: 0.6,
    depthWrite: false
  });
  const wingL = new THREE.Group();
  wingL.position.set(-0.95, 2.85, -0.78);
  const jwL = new THREE.Mesh(new THREE.BoxGeometry(3.8, 1.35, 0.16), goldWingMat);
  jwL.position.set(-1.85, 0.35, -0.1);
  jwL.rotation.z = 0.2;
  wingL.add(jwL);
  const iwL = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.45, 0.1), iceWingMat);
  iwL.position.set(-1.55, -0.95, -0.2);
  iwL.rotation.z = -0.28;
  wingL.add(iwL);
  body.add(wingL);

  const wingR = new THREE.Group();
  wingR.position.set(0.95, 2.85, -0.78);
  const jwR = new THREE.Mesh(new THREE.BoxGeometry(3.8, 1.35, 0.16), goldWingMat);
  jwR.position.set(1.85, 0.35, -0.1);
  jwR.rotation.z = -0.2;
  wingR.add(jwR);
  const iwR = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.45, 0.1), iceWingMat);
  iwR.position.set(1.55, -0.95, -0.2);
  iwR.rotation.z = 0.28;
  wingR.add(iwR);
  body.add(wingR);

  // Alien X rotating cosmic halo ring behind back
  const halo = new THREE.Mesh(
    new THREE.RingGeometry(1.9, 2.15, 36),
    new THREE.MeshBasicMaterial({ color: 0x39ff14, side: THREE.DoubleSide, transparent: true, opacity: 0.78 })
  );
  halo.position.set(0, 2.9, -0.92);
  body.add(halo);

  // Heavy spiked Humungousaur tail + Heatblast flame + Stinkfly scorpion stinger!
  const tail = new THREE.Group();
  tail.position.set(0, 1.85, -0.75);
  const tSeg = createCelMesh(new THREE.ConeGeometry(0.55, 3.0, 6), 0x7c2d12);
  tSeg.rotation.x = -Math.PI * 0.56;
  tSeg.position.z = -1.4;
  tail.add(tSeg);
  const tailFlame = new THREE.Mesh(
    new THREE.SphereGeometry(0.42, 10, 10),
    new THREE.MeshBasicMaterial({ color: 0xf97316 })
  );
  tailFlame.position.set(0, 0.25, -2.75);
  tail.add(tailFlame);
  const stinger = new THREE.Mesh(
    new THREE.ConeGeometry(0.26, 0.9, 6),
    new THREE.MeshBasicMaterial({ color: 0xa3e635 })
  );
  stinger.position.set(0, 0.7, -2.95);
  stinger.rotation.x = Math.PI * 0.4;
  tail.add(stinger);
  body.add(tail);

  return {
    root,
    body,
    parts: { armL, armR, armLL, armLR, legL, legR, wingL, wingR, tail, head, torso, halo, eye, tailFlame }
  };
}

export function createCharacterRig(formId) {
  switch (formId) {
    case 'fourfly': return buildFourFly();
    case 'heatlr8': return buildHeatLR8();
    case 'ghosthead': return buildGhostHead();
    case 'jetsaur': return buildJetSaur();
    case 'chillx': return buildChillX();
    case 'omniapex': return buildOmniApex();
    case 'human':
    default:
      return buildHuman();
  }
}

export function animateCharacterRig(rig, formId, state, time, dt) {
  const { body, parts } = rig;
  const speedRatio = Math.min(1, state.horizSpeed / 22);
  const moving = speedRatio > 0.08;
  const t = time;

  // Body bob & lean
  const bob = state.flying || formId === 'ghosthead' || formId === 'chillx'
    ? Math.sin(t * 4.5) * 0.22 + 0.35
    : moving ? Math.abs(Math.sin(t * 14)) * 0.16 : Math.sin(t * 2.5) * 0.05;

  body.position.y = bob;
  body.rotation.x = THREE.MathUtils.lerp(
    body.rotation.x,
    state.flying ? 0.36 * speedRatio + 0.12 : moving ? 0.2 * speedRatio : 0,
    Math.min(1, dt * 12)
  );

  // Attack swing pose
  const atk = state.attackAnim; // 1 -> 0
  const swing = atk > 0 ? Math.sin(atk * Math.PI) : 0;
  const comboSide = state.comboStep % 2 === 0 ? 1 : -1;

  if (parts.armL && parts.armR) {
    if (atk > 0) {
      parts.armL.rotation.x = -1.7 * swing * (comboSide < 0 ? 1.1 : 0.45);
      parts.armR.rotation.x = -1.7 * swing * (comboSide > 0 ? 1.1 : 0.45);
    } else if (moving) {
      parts.armL.rotation.x = Math.sin(t * 14) * 0.7 * speedRatio;
      parts.armR.rotation.x = -Math.sin(t * 14) * 0.7 * speedRatio;
    } else {
      parts.armL.rotation.x = Math.sin(t * 2) * 0.08;
      parts.armR.rotation.x = -Math.sin(t * 2) * 0.08;
    }
  }

  // Four-Fly extra arms
  if (parts.armLL && parts.armLR) {
    if (atk > 0) {
      parts.armLL.rotation.x = -1.5 * swing * (comboSide > 0 ? 1 : 0.5);
      parts.armLR.rotation.x = -1.5 * swing * (comboSide < 0 ? 1 : 0.5);
    } else {
      parts.armLL.rotation.x = -Math.sin(t * 12) * 0.5 * speedRatio;
      parts.armLR.rotation.x = Math.sin(t * 12) * 0.5 * speedRatio;
    }
  }

  // Legs
  if (parts.legL && parts.legR) {
    if (state.flying) {
      parts.legL.rotation.x = 0.45;
      parts.legR.rotation.x = 0.25;
    } else if (moving) {
      const freq = formId === 'heatlr8' ? 22 : 14;
      parts.legL.rotation.x = -Math.sin(t * freq) * 0.8 * speedRatio;
      parts.legR.rotation.x = Math.sin(t * freq) * 0.8 * speedRatio;
    } else {
      parts.legL.rotation.x = 0;
      parts.legR.rotation.x = 0;
    }
  }

  // Wings (Four-Fly buzzing, Jet-Saur soaring, Chill-X graceful flap)
  if (parts.wingL && parts.wingR) {
    const flapSpeed = formId === 'fourfly' ? 38 : formId === 'jetsaur' ? (state.flying ? 12 : 4) : 5.5;
    const flapAmp = formId === 'fourfly' ? 0.38 : formId === 'jetsaur' ? (state.flying ? 0.42 : 0.14) : 0.28;
    const flap = Math.sin(t * flapSpeed) * flapAmp;
    parts.wingL.rotation.y = flap + 0.16;
    parts.wingR.rotation.y = -flap - 0.16;
  }

  // Tail sway
  if (parts.tail) {
    parts.tail.rotation.y = Math.sin(t * (moving ? 12 : 3.5)) * 0.28;
  }

  // Ghost-Head shifting magenta eye slit
  if (parts.eye) {
    parts.eye.position.x = Math.sin(t * 2.2) * 0.19;
  }

  // Chill-X rotating cosmic halo
  if (parts.halo) {
    parts.halo.rotation.z += dt * 0.8;
  }

  // Heat-LR8 tail flame flicker
  if (parts.tailFlame) {
    const s = 0.85 + Math.sin(t * 24) * 0.25;
    parts.tailFlame.scale.setScalar(s);
  }
}
