import * as THREE from 'three';
import { GRAVITY } from './constants.js';
import { createCelMesh, celMat } from './celMaterial.js';

function createEnemyHealthBar(width = 2.1) {
  const group = new THREE.Group();
  const bg = new THREE.Mesh(
    new THREE.PlaneGeometry(width, 0.24),
    new THREE.MeshBasicMaterial({ color: 0x09090b, side: THREE.DoubleSide })
  );
  group.add(bg);
  const fillGeo = new THREE.PlaneGeometry(width - 0.1, 0.14);
  const fill = new THREE.Mesh(
    fillGeo,
    new THREE.MeshBasicMaterial({ color: 0xef4444, side: THREE.DoubleSide })
  );
  fill.position.z = 0.02;
  group.add(fill);
  group.visible = false;
  return { group, fill, width: width - 0.1 };
}

function buildDroneMesh() {
  const root = new THREE.Group();
  const hull = createCelMesh(new THREE.OctahedronGeometry(0.95, 0), 0x334155, { outlineThickness: 1.07 });
  hull.scale.set(1.2, 0.8, 1.2);
  root.add(hull);

  const eye = new THREE.Mesh(
    new THREE.SphereGeometry(0.38, 10, 10),
    new THREE.MeshBasicMaterial({ color: 0xff2a55 })
  );
  eye.position.set(0, 0, 0.72);
  root.add(eye);

  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(1.3, 0.12, 6, 16),
    celMat(0xf97316, { emissive: 0xea580c, emissiveIntensity: 0.45 })
  );
  ring.rotation.x = Math.PI / 2;
  root.add(ring);

  return { root, ring, eye };
}

function buildThugMesh(heavy = false) {
  const s = heavy ? 1.38 : 1.0;
  const root = new THREE.Group();
  const armorColor = heavy ? 0x581c87 : 0x3b0764;
  const trimColor = heavy ? 0xfacc15 : 0xf97316;

  const legL = createCelMesh(new THREE.BoxGeometry(0.42 * s, 1.0 * s, 0.42 * s), 0x1e1b4b);
  legL.position.set(-0.28 * s, 0.5 * s, 0);
  root.add(legL);
  const legR = createCelMesh(new THREE.BoxGeometry(0.42 * s, 1.0 * s, 0.42 * s), 0x1e1b4b);
  legR.position.set(0.28 * s, 0.5 * s, 0);
  root.add(legR);

  const torso = createCelMesh(new THREE.BoxGeometry(1.28 * s, 1.22 * s, 0.8 * s), armorColor);
  torso.position.y = 1.6 * s;
  root.add(torso);

  const shoulderL = createCelMesh(new THREE.BoxGeometry(0.5 * s, 0.44 * s, 0.85 * s), trimColor);
  shoulderL.position.set(-0.72 * s, 2.05 * s, 0);
  root.add(shoulderL);
  const shoulderR = createCelMesh(new THREE.BoxGeometry(0.5 * s, 0.44 * s, 0.85 * s), trimColor);
  shoulderR.position.set(0.72 * s, 2.05 * s, 0);
  root.add(shoulderR);

  const head = createCelMesh(new THREE.BoxGeometry(0.62 * s, 0.56 * s, 0.62 * s), armorColor);
  head.position.y = 2.5 * s;
  root.add(head);

  const visor = new THREE.Mesh(
    new THREE.BoxGeometry(0.52 * s, 0.14 * s, 0.12 * s),
    new THREE.MeshBasicMaterial({ color: heavy ? 0xfacc15 : 0xff2a55 })
  );
  visor.position.set(0, 2.52 * s, 0.3 * s);
  root.add(visor);

  const armL = createCelMesh(new THREE.BoxGeometry(0.38 * s, 1.05 * s, 0.38 * s), armorColor);
  armL.position.set(-0.85 * s, 1.48 * s, 0);
  root.add(armL);
  const armR = createCelMesh(new THREE.BoxGeometry(0.38 * s, 1.05 * s, 0.38 * s), armorColor);
  armR.position.set(0.85 * s, 1.48 * s, 0);
  root.add(armR);

  return { root, armL, armR, legL, legR };
}

export class EnemyManager {
  constructor(scene, city, vfx) {
    this.scene = scene;
    this.city = city;
    this.vfx = vfx;
    this.enemies = [];
    this.enemyProjectiles = [];
    this.wave = 1;
    this.waveTimer = 0;
    this.spawnTimer = 0;
  }

  spawnWave(playerPos) {
    const count = Math.min(14, 5 + this.wave * 2);
    for (let i = 0; i < count; i++) {
      const r = Math.random();
      const type = r < 0.42 ? 'drone' : r < 0.85 ? 'thug' : 'heavy';
      const angle = (i / count) * Math.PI * 2 + Math.random() * 0.4;
      const dist = 16 + Math.random() * 26;
      const sx = THREE.MathUtils.clamp(playerPos.x + Math.cos(angle) * dist, -110, 110);
      const sz = THREE.MathUtils.clamp(playerPos.z + Math.sin(angle) * dist, -110, 110);

      // Put some drones higher or near rooftops
      const baseG = this.city.getGroundHeight(sx, sz, 200, 1);
      const sy = type === 'drone' ? Math.max(baseG, 4.5 + Math.random() * 8) : 0;
      this.spawnEnemy(type, new THREE.Vector3(sx, sy, sz));
    }
  }

  spawnEnemy(type, pos) {
    const isDrone = type === 'drone';
    const isHeavy = type === 'heavy';
    const parts = isDrone ? buildDroneMesh() : buildThugMesh(isHeavy);
    const mesh = parts.root;
    mesh.position.copy(pos);
    this.scene.add(mesh);

    const maxHp = isDrone ? 55 + this.wave * 8 : isHeavy ? 140 + this.wave * 18 : 80 + this.wave * 12;
    const hpBar = createEnemyHealthBar(isHeavy ? 2.8 : 2.1);
    hpBar.group.position.set(0, isDrone ? 1.85 : isHeavy ? 4.3 : 3.3, 0);
    mesh.add(hpBar.group);

    // Frozen crystalline ice cube shell (shown when frozen by Chill-X)
    const iceShell = new THREE.Mesh(
      new THREE.BoxGeometry(isHeavy ? 2.8 : 2.1, isDrone ? 2.1 : isHeavy ? 4.0 : 3.0, isHeavy ? 2.8 : 2.1),
      celMat(0x7dd3fc, { transparent: true, opacity: 0.62, emissive: 0x0ea5e9, emissiveIntensity: 0.55 })
    );
    iceShell.position.y = isDrone ? 0 : isHeavy ? 2.0 : 1.5;
    iceShell.visible = false;
    mesh.add(iceShell);

    const enemy = {
      type,
      mesh,
      parts,
      hpBar,
      iceShell,
      pos: mesh.position,
      vel: new THREE.Vector3(),
      hp: maxHp,
      maxHp,
      radius: isHeavy ? 1.45 : isDrone ? 1.1 : 1.0,
      height: isHeavy ? 3.8 : isDrone ? 1.6 : 2.8,
      attackCd: 1.0 + Math.random() * 1.4,
      stun: 0,
      slowTimer: 0,
      burnTimer: 0,
      frozen: 0,
      dead: false,
      flashTimer: 0,
      hoverBase: pos.y
    };
    this.enemies.push(enemy);
    this.vfx.shockwave(pos, 0xf97316, 4.5, 0.32, 0.4);
    return enemy;
  }

  damageEnemy(e, amount, knockDir, knockForce, opts = {}) {
    if (e.dead) return false;
    e.hp -= amount;
    e.stun = Math.max(e.stun, opts.stun ?? 0.25);
    e.flashTimer = 0.12;

    if (knockDir && knockForce > 0 && e.frozen <= 0) {
      e.vel.x += knockDir.x * knockForce;
      e.vel.z += knockDir.z * knockForce;
      e.vel.y = Math.max(e.vel.y, (opts.upForce ?? 6) * (e.type === 'heavy' ? 0.6 : 1));
    }

    if (opts.slow) e.slowTimer = Math.max(e.slowTimer, opts.slow);
    if (opts.burn) e.burnTimer = Math.max(e.burnTimer, opts.burn);
    if (opts.freeze) {
      e.frozen = Math.max(e.frozen, opts.freeze);
      e.iceShell.visible = true;
    }

    // Update 3D health bar
    e.hpBar.group.visible = true;
    const ratio = Math.max(0, e.hp / e.maxHp);
    e.hpBar.fill.scale.x = Math.max(0.001, ratio);
    e.hpBar.fill.position.x = -(e.hpBar.width * (1 - ratio)) / 2;

    if (e.hp <= 0) {
      e.dead = true;
      this.vfx.burst(
        e.pos.clone().add(new THREE.Vector3(0, 1.4, 0)),
        e.frozen > 0 ? 0x7dd3fc : e.type === 'drone' ? 0xf97316 : 0xa855f7,
        e.type === 'heavy' ? 24 : 16,
        20,
        1.15
      );
      this.vfx.shockwave(e.pos, e.frozen > 0 ? 0x38bdf8 : 0xfacc15, 6.2, 0.35, 0.5);
      this.scene.remove(e.mesh);
      return true;
    }
    return false;
  }

  update(dt, time, playerPos, cameraPos, onPlayerHit, onEnemyKilled) {
    // Keep city populated with action
    const alive = this.enemies.filter(e => !e.dead).length;
    if (alive === 0) {
      this.waveTimer += dt;
      if (this.waveTimer > 1.2) {
        this.wave++;
        this.waveTimer = 0;
        this.spawnWave(playerPos);
      }
    }

    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (e.dead) {
        this.enemies.splice(i, 1);
        continue;
      }

      // Billboarding health bar
      if (e.hpBar.group.visible) {
        e.hpBar.group.lookAt(cameraPos);
      }

      // Status timers
      if (e.frozen > 0) {
        e.frozen -= dt;
        e.iceShell.visible = e.frozen > 0;
        // Skip AI movement while frozen in solid ice
        continue;
      } else {
        e.iceShell.visible = false;
      }

      if (e.slowTimer > 0) e.slowTimer -= dt;
      if (e.burnTimer > 0) {
        e.burnTimer -= dt;
        if (Math.random() < dt * 8) {
          this.vfx.burst(e.pos.clone().add(new THREE.Vector3(0, 1.5, 0)), 0xf97316, 1, 5, 0.7, 4, 'sphere');
        }
        e.hp -= 14 * dt;
        if (e.hp <= 0) {
          const killed = this.damageEnemy(e, 1, null, 0);
          if (killed && onEnemyKilled) onEnemyKilled(e);
          continue;
        }
      }

      const toPlayer = new THREE.Vector3().subVectors(playerPos, e.pos);
      const horizDist = Math.hypot(toPlayer.x, toPlayer.z);
      const dir = new THREE.Vector3(toPlayer.x, 0, toPlayer.z).normalize();

      // Knockback damping & gravity
      if (e.type !== 'drone') {
        e.vel.y += GRAVITY * dt;
      } else {
        e.vel.y *= Math.pow(0.08, dt);
      }

      const drag = Math.pow(0.04, dt);
      e.vel.x *= drag;
      e.vel.z *= drag;

      if (e.stun > 0) {
        e.stun -= dt;
        e.mesh.rotation.x = Math.sin(time * 32) * 0.22;
      } else {
        e.mesh.rotation.x = 0;
        e.mesh.rotation.y = Math.atan2(dir.x, dir.z);

        const slowFactor = e.slowTimer > 0 ? 0.42 : 1.0;

        if (e.type === 'drone') {
          e.parts.ring.rotation.z += dt * 6;
          const desiredY = Math.max(playerPos.y + 3.2, 4.5) + Math.sin(time * 3 + i) * 0.8;
          e.pos.y = THREE.MathUtils.lerp(e.pos.y, desiredY, Math.min(1, dt * 2.2));
          if (horizDist > 16) {
            e.pos.addScaledVector(dir, 11 * slowFactor * dt);
          } else if (horizDist < 9) {
            e.pos.addScaledVector(dir, -6 * slowFactor * dt);
          }
          e.attackCd -= dt * slowFactor;
          if (e.attackCd <= 0 && horizDist < 42) {
            e.attackCd = 2.4 + Math.random() * 1.4;
            this.fireDroneBolt(e.pos, playerPos);
          }
        } else {
          // Ground thug / heavy
          const speed = (e.type === 'heavy' ? 8.5 : 11.5) * slowFactor;
          if (horizDist > 2.6) {
            e.pos.addScaledVector(dir, speed * dt);
            if (e.parts.legL && e.parts.legR) {
              e.parts.legL.rotation.x = Math.sin(time * 10 + i) * 0.5;
              e.parts.legR.rotation.x = -Math.sin(time * 10 + i) * 0.5;
            }
          }
          e.attackCd -= dt * slowFactor;
          if (horizDist < (e.type === 'heavy' ? 4.4 : 3.2) && Math.abs(toPlayer.y) < 3.4 && e.attackCd <= 0) {
            e.attackCd = e.type === 'heavy' ? 1.8 : 1.3;
            if (onPlayerHit) onPlayerHit(e.type === 'heavy' ? 14 : 8, dir);
            this.vfx.burst(playerPos.clone().add(new THREE.Vector3(0, 1.4, 0)), 0xff2a55, 6, 10, 0.8);
          }
        }
      }

      e.pos.addScaledVector(e.vel, dt);
      this.city.resolveBuildingCollisions(e.pos, e.radius, e.height, false);
      const g = this.city.getGroundHeight(e.pos.x, e.pos.z, e.pos.y, e.radius);
      if (e.type !== 'drone' && e.pos.y < g) {
        e.pos.y = g;
        e.vel.y = 0;
      }
    }

    // Update enemy projectiles
    for (let i = this.enemyProjectiles.length - 1; i >= 0; i--) {
      const p = this.enemyProjectiles[i];
      p.life -= dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      if (p.life <= 0) {
        this.scene.remove(p.mesh);
        this.enemyProjectiles.splice(i, 1);
        continue;
      }
      if (p.mesh.position.distanceTo(playerPos.clone().add(new THREE.Vector3(0, 1.5, 0))) < 1.8) {
        if (onPlayerHit) onPlayerHit(7, p.vel.clone().normalize());
        this.vfx.burst(p.mesh.position, 0xff2a55, 7, 10, 0.7, -10, 'sphere');
        this.scene.remove(p.mesh);
        this.enemyProjectiles.splice(i, 1);
      }
    }
  }

  fireDroneBolt(origin, playerPos) {
    const start = origin.clone();
    const target = playerPos.clone().add(new THREE.Vector3(0, 1.6, 0));
    const dir = new THREE.Vector3().subVectors(target, start).normalize();
    const mesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.32, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xff2a55 })
    );
    mesh.position.copy(start);
    this.scene.add(mesh);
    this.enemyProjectiles.push({
      mesh,
      vel: dir.multiplyScalar(28),
      life: 2.2
    });
  }
}
