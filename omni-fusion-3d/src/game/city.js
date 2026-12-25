import * as THREE from 'three';
import { BLOCK_SIZE, ROAD_WIDTH, CELL_SIZE, GRID_COUNT, HALF_WORLD, OMNI_GREEN } from './constants.js';
import {
  celMat,
  createCelMesh,
  getBuildingTexture,
  createRoadTexture,
  createBillboardTexture
} from './celMaterial.js';

const CAR_COLORS = [0xef4444, 0xfacc15, 0x3b82f6, 0x10b981, 0xf97316, 0xf8fafc, 0xa855f7, 0x06b6d4];
const BUILDING_PALETTES = [
  { base: '#e2e8f0', win: '#60a5fa', stripe: '#94a3b8' },
  { base: '#fef3c7', win: '#38bdf8', stripe: '#d97706' },
  { base: '#dbeafe', win: '#2563eb', stripe: '#60a5fa' },
  { base: '#fed7aa', win: '#0ea5e9', stripe: '#ea580c' },
  { base: '#e0e7ff', win: '#818cf8', stripe: '#6366f1' },
  { base: '#cbd5e1', win: '#2dd4bf', stripe: '#64748b' }
];

export class City {
  constructor(scene) {
    this.scene = scene;
    this.group = new THREE.Group();
    this.scene.add(this.group);

    this.buildings = []; // AABB colliders: { minX, maxX, minZ, maxZ, topY, cx, cz }
    this.props = []; // Destructible / knockback props
    this.traffic = []; // Moving traffic cars
    this.rooftopSpawns = [];
    this.streetSpawns = [];
    this.clouds = [];
    this.plazaRing = null;

    this.buildSkyAndGround();
    this.buildCityGrid();
    this.buildTraffic();
    this.buildClouds();
  }

  buildSkyAndGround() {
    // Vibrant comic sunlit sky dome
    const skyGeo = new THREE.SphereGeometry(420, 24, 16);
    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        topColor: { value: new THREE.Color(0x0ea5e9) },
        midColor: { value: new THREE.Color(0x7dd3fc) },
        bottomColor: { value: new THREE.Color(0xfef9c3) }
      },
      vertexShader: `
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 topColor;
        uniform vec3 midColor;
        uniform vec3 bottomColor;
        varying vec3 vWorldPos;
        void main() {
          float h = normalize(vWorldPos).y;
          vec3 col = h > 0.0
            ? mix(midColor, topColor, pow(clamp(h, 0.0, 1.0), 0.7))
            : mix(midColor, bottomColor, pow(clamp(-h * 2.0, 0.0, 1.0), 0.5));
          float horiz = exp(-abs(h) * 6.5);
          col = mix(col, bottomColor, horiz * 0.65);
          gl_FragColor = vec4(col, 1.0);
        }
      `
    });
    this.group.add(new THREE.Mesh(skyGeo, skyMat));

    // Bright stylized sun disc
    const sun = new THREE.Mesh(
      new THREE.SphereGeometry(18, 16, 16),
      new THREE.MeshBasicMaterial({ color: 0xfef08a })
    );
    sun.position.set(160, 190, -140);
    this.group.add(sun);

    // Asphalt ground plane
    const roadTex = createRoadTexture();
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(540, 540),
      celMat(0xffffff, { map: roadTex, bands: 3 })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    this.group.add(ground);

    // Subtle outer boundary wall barrier glow
    const borderMat = new THREE.MeshBasicMaterial({
      color: OMNI_GREEN,
      transparent: true,
      opacity: 0.14,
      side: THREE.DoubleSide
    });
    const wallGeo = new THREE.PlaneGeometry(HALF_WORLD * 2, 12);
    const walls = [
      { pos: [0, 6, -HALF_WORLD], ry: 0 },
      { pos: [0, 6, HALF_WORLD], ry: Math.PI },
      { pos: [-HALF_WORLD, 6, 0], ry: Math.PI / 2 },
      { pos: [HALF_WORLD, 6, 0], ry: -Math.PI / 2 }
    ];
    walls.forEach(w => {
      const m = new THREE.Mesh(wallGeo, borderMat);
      m.position.set(...w.pos);
      m.rotation.y = w.ry;
      this.group.add(m);
    });
  }

  buildCityGrid() {
    const startOffset = -((GRID_COUNT - 1) * CELL_SIZE) / 2;

    const dashMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
    const crossMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
    const sidewalkMat = celMat(0xcbd5e1, { bands: 3 });

    for (let gx = 0; gx < GRID_COUNT; gx++) {
      for (let gz = 0; gz < GRID_COUNT; gz++) {
        const cx = startOffset + gx * CELL_SIZE;
        const cz = startOffset + gz * CELL_SIZE;
        const isCenter = gx === 2 && gz === 2;

        // Sidewalk base slab
        const slab = new THREE.Mesh(
          new THREE.BoxGeometry(BLOCK_SIZE, 0.35, BLOCK_SIZE),
          sidewalkMat
        );
        slab.position.set(cx, 0.175, cz);
        slab.receiveShadow = true;
        this.group.add(slab);

        // Road dashes between blocks
        if (gx < GRID_COUNT - 1) {
          const rx = cx + CELL_SIZE / 2;
          for (let d = -12; d <= 12; d += 6) {
            const dash = new THREE.Mesh(new THREE.PlaneGeometry(0.45, 3.2), dashMat);
            dash.rotation.x = -Math.PI / 2;
            dash.position.set(rx, 0.04, cz + d);
            this.group.add(dash);
          }
          // Crosswalk at edge
          for (let s = -6; s <= 6; s += 2.4) {
            const cw = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 1.1), crossMat);
            cw.rotation.x = -Math.PI / 2;
            cw.position.set(rx + s, 0.04, cz + BLOCK_SIZE / 2 + 1.5);
            this.group.add(cw);
          }
          // Street spawn along avenues
          this.streetSpawns.push(new THREE.Vector3(rx, 0, cz));
        }

        if (gz < GRID_COUNT - 1) {
          const rz = cz + CELL_SIZE / 2;
          for (let d = -12; d <= 12; d += 6) {
            const dash = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 0.45), dashMat);
            dash.rotation.x = -Math.PI / 2;
            dash.position.set(cx + d, 0.04, rz);
            this.group.add(dash);
          }
          this.streetSpawns.push(new THREE.Vector3(cx, 0, rz));
        }

        if (isCenter) {
          this.buildCentralPlaza(cx, cz);
        } else {
          this.buildCityBlock(cx, cz, gx, gz);
        }

        // Streetlights on block corners
        const half = BLOCK_SIZE / 2 - 1.2;
        const corners = [
          [cx - half, cz - half],
          [cx + half, cz - half],
          [cx - half, cz + half],
          [cx + half, cz + half]
        ];
        corners.forEach(([lx, lz], idx) => {
          if ((gx + gz + idx) % 2 === 0 || isCenter) {
            this.spawnLamppost(lx, lz);
          }
        });

        // Parked cars on edges around blocks
        if ((gx + gz) % 2 === 0 || isCenter) {
          this.spawnParkedCar(cx + BLOCK_SIZE / 2 + 4.2, cz + (Math.random() - 0.5) * 14, 0);
        }
        if ((gx * 2 + gz) % 2 === 1 || isCenter) {
          this.spawnParkedCar(cx + (Math.random() - 0.5) * 14, cz - BLOCK_SIZE / 2 - 4.2, Math.PI / 2);
        }
      }
    }

    // Extra destructible crates & parked cars around central plaza for instant mayhem
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const r = 18;
      this.spawnCrate(Math.cos(a) * r, Math.sin(a) * r);
    }
    this.spawnParkedCar(-14, 10, Math.PI * 0.3);
    this.spawnParkedCar(14, -10, -Math.PI * 0.25);
    this.spawnParkedCar(0, 22, Math.PI / 2);
    this.spawnParkedCar(0, -22, Math.PI / 2);
  }

  buildCentralPlaza(cx, cz) {
    // Open sunlit Omnitrix battle plaza with glowing emblem
    const inner = new THREE.Mesh(
      new THREE.CylinderGeometry(13, 13.5, 0.42, 32),
      celMat(0x1e293b, { bands: 3 })
    );
    inner.position.set(cx, 0.21, cz);
    inner.receiveShadow = true;
    this.group.add(inner);

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(9.6, 11.2, 32),
      new THREE.MeshBasicMaterial({ color: OMNI_GREEN, side: THREE.DoubleSide })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(cx, 0.45, cz);
    this.group.add(ring);
    this.plazaRing = ring;

    // Hourglass Omnitrix floor decal
    const shape = new THREE.Shape();
    shape.moveTo(-6, 7);
    shape.lineTo(6, 7);
    shape.lineTo(0, 0);
    shape.lineTo(6, -7);
    shape.lineTo(-6, -7);
    shape.lineTo(0, 0);
    shape.closePath();
    const hourGeo = new THREE.ShapeGeometry(shape);
    const hourMesh = new THREE.Mesh(
      hourGeo,
      new THREE.MeshBasicMaterial({ color: OMNI_GREEN, transparent: true, opacity: 0.72, side: THREE.DoubleSide })
    );
    hourMesh.rotation.x = -Math.PI / 2;
    hourMesh.position.set(cx, 0.46, cz);
    this.group.add(hourMesh);
  }

  buildCityBlock(cx, cz, gx, gz) {
    const distFromCenter = Math.hypot(gx - 2, gz - 2);
    // Split some blocks into two buildings separated by a dramatic alleyway
    const splitBlock = (gx + gz) % 2 === 1;

    if (splitBlock) {
      const alley = 7;
      const bw = (BLOCK_SIZE - 4 - alley) / 2;
      const bd = BLOCK_SIZE - 6;
      const leftX = cx - bw / 2 - alley / 2;
      const rightX = cx + bw / 2 + alley / 2;
      const h1 = 18 + Math.random() * 24 + (distFromCenter > 1.8 ? 14 : 0);
      const h2 = 14 + Math.random() * 22 + (distFromCenter > 1.8 ? 12 : 0);
      this.createSkyscraper(leftX, cz, bw, h1, bd, (gx + gz) % BUILDING_PALETTES.length);
      this.createSkyscraper(rightX, cz, bw, h2, bd, (gx + gz + 2) % BUILDING_PALETTES.length);

      // Alleyway crates
      this.spawnCrate(cx, cz - 5);
      this.spawnCrate(cx, cz + 5);
    } else {
      const bw = BLOCK_SIZE - 6;
      const bd = BLOCK_SIZE - 6;
      const h = 24 + Math.random() * 32 + (distFromCenter > 1.6 ? 18 : 0);
      this.createSkyscraper(cx, cz, bw, h, bd, (gx * 3 + gz) % BUILDING_PALETTES.length);
    }
  }

  createSkyscraper(x, z, w, h, d, paletteIdx) {
    const pal = BUILDING_PALETTES[paletteIdx % BUILDING_PALETTES.length];
    const tex = getBuildingTexture(pal.base, pal.win, pal.stripe);
    const clonedTex = tex.clone();
    clonedTex.needsUpdate = true;
    clonedTex.repeat.set(Math.max(1, Math.round(w / 10)), Math.max(1, Math.round(h / 12)));

    const geo = new THREE.BoxGeometry(w, h, d);
    const bldg = createCelMesh(geo, 0xffffff, {
      map: clonedTex,
      bands: 3,
      outlineThickness: 1.018,
      outlineColor: 0x0f172a
    });
    bldg.position.set(x, h / 2, z);
    this.group.add(bldg);

    // Rooftop parapet trim
    const roofCap = createCelMesh(new THREE.BoxGeometry(w + 0.8, 1.1, d + 0.8), pal.stripe, {
      outlineThickness: 1.015
    });
    roofCap.position.set(x, h + 0.55, z);
    this.group.add(roofCap);

    // Rooftop AC unit or spire
    const ac = createCelMesh(
      new THREE.BoxGeometry(w * 0.3, 2.2, d * 0.25),
      0x64748b,
      { outlineThickness: 1.04 }
    );
    ac.position.set(x + (Math.random() - 0.5) * w * 0.28, h + 2.2, z + (Math.random() - 0.5) * d * 0.25);
    this.group.add(ac);

    if (h > 36 && Math.random() > 0.35) {
      const spire = new THREE.Mesh(
        new THREE.CylinderGeometry(0.15, 0.4, 12, 8),
        celMat(0x94a3b8)
      );
      spire.position.set(x, h + 7, z);
      this.group.add(spire);
      const beacon = new THREE.Mesh(
        new THREE.SphereGeometry(0.55, 8, 8),
        new THREE.MeshBasicMaterial({ color: Math.random() > 0.5 ? OMNI_GREEN : 0xef4444 })
      );
      beacon.position.set(x, h + 13.2, z);
      this.group.add(beacon);
    }

    // Sci-fi neon billboard on selected towers
    if (Math.random() > 0.48) {
      const ads = [
        { text: 'OMNI-TECH', bg: '#052e16', fg: '#39ff14' },
        { text: 'BELLWOOD', bg: '#0c4a6e', fg: '#38bdf8' },
        { text: 'SMOOTHIE', bg: '#4c1d95', fg: '#facc15' },
        { text: 'PLUMBERS', bg: '#1e293b', fg: '#4ade80' }
      ];
      const ad = ads[Math.floor(Math.random() * ads.length)];
      const board = new THREE.Mesh(
        new THREE.PlaneGeometry(Math.min(w * 0.72, 11), 5.2),
        new THREE.MeshBasicMaterial({ map: createBillboardTexture(ad.text, ad.bg, ad.fg) })
      );
      const side = Math.floor(Math.random() * 4);
      const by = Math.min(h * 0.6, 22);
      if (side === 0) {
        board.position.set(x, by, z + d / 2 + 0.16);
      } else if (side === 1) {
        board.position.set(x, by, z - d / 2 - 0.16);
        board.rotation.y = Math.PI;
      } else if (side === 2) {
        board.position.set(x + w / 2 + 0.16, by, z);
        board.rotation.y = Math.PI / 2;
      } else {
        board.position.set(x - w / 2 - 0.16, by, z);
        board.rotation.y = -Math.PI / 2;
      }
      this.group.add(board);
    }

    this.buildings.push({
      minX: x - w / 2,
      maxX: x + w / 2,
      minZ: z - d / 2,
      maxZ: z + d / 2,
      topY: h + 1.1,
      cx: x,
      cz: z
    });

    this.rooftopSpawns.push(new THREE.Vector3(x, h + 1.15, z));
  }

  createCarMesh(color) {
    const car = new THREE.Group();
    const body = createCelMesh(new THREE.BoxGeometry(2.3, 1.05, 4.7), color, {
      outlineThickness: 1.045
    });
    body.position.y = 0.85;
    car.add(body);

    const cabin = createCelMesh(new THREE.BoxGeometry(1.95, 0.82, 2.35), color, {
      outlineThickness: 1.045
    });
    cabin.position.set(0, 1.65, -0.2);
    car.add(cabin);

    const glass = new THREE.Mesh(
      new THREE.BoxGeometry(2.02, 0.56, 1.95),
      celMat(0x0f172a, { bands: 3, emissive: 0x1e3a8a, emissiveIntensity: 0.25 })
    );
    glass.position.set(0, 1.66, -0.2);
    car.add(glass);

    // Headlights & taillights
    const headMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
    const tailMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
    [-0.75, 0.75].forEach(lx => {
      const h = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.24, 0.12), headMat);
      h.position.set(lx, 0.92, 2.36);
      car.add(h);
      const t = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.24, 0.12), tailMat);
      t.position.set(lx, 0.92, -2.36);
      car.add(t);
    });

    // Wheels
    const wheelGeo = new THREE.CylinderGeometry(0.44, 0.44, 0.32, 10);
    wheelGeo.rotateZ(Math.PI / 2);
    const wheelMat = celMat(0x111827);
    [[-1.12, 0.44, 1.4], [1.12, 0.44, 1.4], [-1.12, 0.44, -1.4], [1.12, 0.44, -1.4]].forEach(p => {
      const w = new THREE.Mesh(wheelGeo, wheelMat);
      w.position.set(...p);
      car.add(w);
    });

    return car;
  }

  spawnParkedCar(x, z, rotY = 0) {
    const color = CAR_COLORS[Math.floor(Math.random() * CAR_COLORS.length)];
    const mesh = this.createCarMesh(color);
    mesh.position.set(x, 0, z);
    mesh.rotation.y = rotY;
    this.group.add(mesh);

    this.props.push({
      type: 'car',
      mesh,
      pos: mesh.position,
      vel: new THREE.Vector3(),
      angVel: new THREE.Vector3(),
      radius: 2.1,
      height: 1.9,
      hp: 65,
      maxHp: 65,
      destroyed: false,
      frozen: 0,
      color,
      baseY: 0,
      activePhysics: false,
      iceShell: null,
      trafficRef: null
    });
  }

  spawnCrate(x, z) {
    const mesh = createCelMesh(new THREE.BoxGeometry(1.8, 1.8, 1.8), 0xd97706, {
      outlineThickness: 1.06
    });
    mesh.position.set(x, 0.9, z);
    this.group.add(mesh);

    this.props.push({
      type: 'crate',
      mesh,
      pos: mesh.position,
      vel: new THREE.Vector3(),
      angVel: new THREE.Vector3(),
      radius: 1.1,
      height: 1.8,
      hp: 20,
      maxHp: 20,
      destroyed: false,
      frozen: 0,
      color: 0xf59e0b,
      baseY: 0.9,
      activePhysics: false,
      iceShell: null
    });
  }

  spawnLamppost(x, z) {
    const pole = new THREE.Group();
    const shaft = createCelMesh(new THREE.CylinderGeometry(0.14, 0.22, 6.2, 8), 0x334155, {
      outlineThickness: 1.12
    });
    shaft.position.y = 3.1;
    pole.add(shaft);

    const bulb = new THREE.Mesh(
      new THREE.SphereGeometry(0.45, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xfef08a })
    );
    bulb.position.y = 6.35;
    pole.add(bulb);

    pole.position.set(x, 0.35, z);
    this.group.add(pole);

    this.props.push({
      type: 'lamp',
      mesh: pole,
      pos: pole.position,
      vel: new THREE.Vector3(),
      angVel: new THREE.Vector3(),
      radius: 0.6,
      height: 6.4,
      hp: 15,
      maxHp: 15,
      destroyed: false,
      frozen: 0,
      color: 0xfef08a,
      baseY: 0.35,
      activePhysics: false,
      iceShell: null
    });
  }

  buildTraffic() {
    // 14 moving traffic cars cruising smoothly on the 4 main avenues
    const laneOffsets = [-CELL_SIZE * 1.5, -CELL_SIZE * 0.5, CELL_SIZE * 0.5, CELL_SIZE * 1.5];
    for (let i = 0; i < 14; i++) {
      const horiz = i % 2 === 0;
      const laneIdx = i % laneOffsets.length;
      const dir = laneIdx % 2 === 0 ? 1 : -1;
      const laneShift = dir * 3.8;
      const color = CAR_COLORS[(i + 2) % CAR_COLORS.length];
      const mesh = this.createCarMesh(color);

      let x = 0;
      let z = 0;
      if (horiz) {
        z = laneOffsets[laneIdx] + laneShift;
        x = (Math.random() - 0.5) * 240;
        mesh.rotation.y = dir > 0 ? Math.PI / 2 : -Math.PI / 2;
      } else {
        x = laneOffsets[laneIdx] + laneShift;
        z = (Math.random() - 0.5) * 240;
        mesh.rotation.y = dir > 0 ? 0 : Math.PI;
      }
      mesh.position.set(x, 0, z);
      this.group.add(mesh);

      const prop = {
        type: 'car',
        mesh,
        pos: mesh.position,
        vel: new THREE.Vector3(),
        angVel: new THREE.Vector3(),
        radius: 2.1,
        height: 1.9,
        hp: 65,
        maxHp: 65,
        destroyed: false,
        frozen: 0,
        color,
        baseY: 0,
        activePhysics: false,
        iceShell: null,
        trafficRef: { horiz, dir, speed: 12 + Math.random() * 7 }
      };
      this.props.push(prop);
      this.traffic.push(prop);
    }
  }

  buildClouds() {
    const cloudMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9 });
    for (let i = 0; i < 16; i++) {
      const cloud = new THREE.Group();
      const puffs = 3 + Math.floor(Math.random() * 3);
      for (let p = 0; p < puffs; p++) {
        const m = new THREE.Mesh(
          new THREE.SphereGeometry(5 + Math.random() * 4.5, 10, 8),
          cloudMat
        );
        m.position.set((p - 1.5) * 6.5, (Math.random() - 0.5) * 2.2, (Math.random() - 0.5) * 3.5);
        m.scale.y = 0.55;
        cloud.add(m);
      }
      cloud.position.set((Math.random() - 0.5) * 360, 78 + Math.random() * 40, (Math.random() - 0.5) * 360);
      this.group.add(cloud);
      this.clouds.push({ mesh: cloud, speed: 1.5 + Math.random() * 2.2 });
    }
  }

  update(dt, time) {
    // Pulse central Omnitrix ring
    if (this.plazaRing) {
      const s = 1 + Math.sin(time * 2.8) * 0.04;
      this.plazaRing.scale.set(s, s, 1);
    }

    // Drift clouds
    for (const c of this.clouds) {
      c.mesh.position.x += c.speed * dt;
      if (c.mesh.position.x > 210) c.mesh.position.x = -210;
    }

    // Move un-smashed ambient traffic
    for (const t of this.traffic) {
      if (t.destroyed || t.activePhysics || t.frozen > 0 || !t.trafficRef) continue;
      if (t.trafficRef.horiz) {
        t.pos.x += t.trafficRef.dir * t.trafficRef.speed * dt;
        if (t.pos.x > HALF_WORLD) t.pos.x = -HALF_WORLD;
        if (t.pos.x < -HALF_WORLD) t.pos.x = HALF_WORLD;
      } else {
        t.pos.z += t.trafficRef.dir * t.trafficRef.speed * dt;
        if (t.pos.z > HALF_WORLD) t.pos.z = -HALF_WORLD;
        if (t.pos.z < -HALF_WORLD) t.pos.z = HALF_WORLD;
      }
    }
  }

  resolveBuildingCollisions(pos, radius, height, allowPhase = false) {
    // Always keep within city boundary
    pos.x = THREE.MathUtils.clamp(pos.x, -HALF_WORLD + radius + 1, HALF_WORLD - radius - 1);
    pos.z = THREE.MathUtils.clamp(pos.z, -HALF_WORLD + radius + 1, HALF_WORLD - radius - 1);

    if (allowPhase) return false;

    let hitWall = false;
    for (const b of this.buildings) {
      // Only collide if vertically overlapping side of building
      if (pos.y >= b.topY - 0.5 || pos.y + height <= 0) continue;

      const closestX = Math.max(b.minX, Math.min(pos.x, b.maxX));
      const closestZ = Math.max(b.minZ, Math.min(pos.z, b.maxZ));
      const dx = pos.x - closestX;
      const dz = pos.z - closestZ;
      const distSq = dx * dx + dz * dz;

      if (distSq < radius * radius) {
        hitWall = true;
        if (distSq > 0.0001) {
          const dist = Math.sqrt(distSq);
          const overlap = radius - dist;
          pos.x += (dx / dist) * overlap;
          pos.z += (dz / dist) * overlap;
        } else {
          // Inside AABB: eject to nearest side
          const penLeft = Math.abs(pos.x - b.minX);
          const penRight = Math.abs(b.maxX - pos.x);
          const penTop = Math.abs(pos.z - b.minZ);
          const penBot = Math.abs(b.maxZ - pos.z);
          const m = Math.min(penLeft, penRight, penTop, penBot);
          if (m === penLeft) pos.x = b.minX - radius;
          else if (m === penRight) pos.x = b.maxX + radius;
          else if (m === penTop) pos.z = b.minZ - radius;
          else pos.z = b.maxZ + radius;
        }
      }
    }
    return hitWall;
  }

  getGroundHeight(x, z, currentY, radius = 0.7) {
    let ground = 0;
    for (const b of this.buildings) {
      if (
        x + radius * 0.6 > b.minX &&
        x - radius * 0.6 < b.maxX &&
        z + radius * 0.6 > b.minZ &&
        z - radius * 0.6 < b.maxZ
      ) {
        if (currentY >= b.topY - 1.2 && b.topY > ground) {
          ground = b.topY;
        }
      }
    }
    return ground;
  }
}
