import * as THREE from 'three';
import {
  FORMS,
  ALIEN_ORDER,
  GRAVITY,
  OMNI_GREEN,
  HALF_WORLD
} from './constants.js';
import { City } from './city.js';
import { createCharacterRig, animateCharacterRig } from './aliens.js';
import { EnemyManager } from './enemies.js';
import { VFXManager } from './vfx.js';
import { sound } from './audio.js';
import { celMat } from './celMaterial.js';

export class GameEngine {
  constructor(canvas, callbacks = {}) {
    this.canvas = canvas;
    this.callbacks = callbacks;

    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(0xbae6fd, 0.0032);

    this.camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.25, 650);

    // Bright comic-book sunlit lighting so alien silhouettes pop sharply
    const hemi = new THREE.HemisphereLight(0xe0f2fe, 0x64748b, 1.15);
    this.scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xfffbeb, 1.85);
    sun.position.set(85, 130, 65);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.near = 10;
    sun.shadow.camera.far = 360;
    const d = 115;
    sun.shadow.camera.left = -d;
    sun.shadow.camera.right = d;
    sun.shadow.camera.top = d;
    sun.shadow.camera.bottom = -d;
    sun.shadow.bias = -0.0005;
    this.scene.add(sun);

    const rim = new THREE.DirectionalLight(0x38bdf8, 0.55);
    rim.position.set(-70, 50, -80);
    this.scene.add(rim);

    // Subsystems
    this.city = new City(this.scene);
    this.vfx = new VFXManager(this.scene);
    this.enemies = new EnemyManager(this.scene, this.city, this.vfx);

    // Game state
    this.started = false;
    this.wheelOpen = false;
    this.time = 0;
    this.hitstop = 0;
    this.shakeTrauma = 0;
    this.gameOver = false;

    // Player state
    this.playerGroup = new THREE.Group();
    this.scene.add(this.playerGroup);
    this.currentFormId = 'fourfly'; // Start immediately transformed as Four-Fly!
    this.rig = null;
    this.pos = this.playerGroup.position;
    this.pos.set(0, 0.45, 0);
    this.vel = new THREE.Vector3();
    this.yaw = 0;
    this.camYaw = 0;
    this.camPitch = 0.28;
    this.grounded = true;
    this.jumpsLeft = 2;
    this.flying = false;
    this.hp = FORMS.fourfly.maxHp;
    this.maxHp = FORMS.fourfly.maxHp;
    this.combo = 0;
    this.comboTimer = 0;
    this.comboStep = 0;
    this.destruction = 0;
    this.kills = 0;
    this.invulnTimer = 0;
    this.phasingTimer = 0;

    // Timers & cooldowns
    this.meleeCd = 0;
    this.secondaryCd = 0;
    this.specialCd = 0;
    this.dashCd = 0;
    this.dashTimer = 0;
    this.attackAnim = 0;
    this.transformAnim = 0;
    this.trailTimer = 0;
    this.specialState = null; // Active multi-stage ultimate state
    this.projectiles = [];
    this.activeVortices = [];
    this.hudTick = 0;

    // Input state
    this.keys = {};
    this.mouseDownL = false;
    this.mouseDownR = false;
    this.draggingCam = false;
    this.lastMouse = { x: 0, y: 0 };
    this.qHoldTimer = null;
    this.qOpenedWheel = false;

    this.setForm('fourfly', true);
    this.enemies.spawnWave(this.pos);

    this.bindEvents();
    this.lastFrame = performance.now();
    this.loop = this.loop.bind(this);
    requestAnimationFrame(this.loop);
  }

  startGame() {
    this.started = true;
    this.gameOver = false;
    sound.unlock();
    sound.playTransform(false);
    this.vfx.shockwave(this.pos, OMNI_GREEN, 10, 0.45, 0.5);
    this.tryPointerLock();
    this.emitHud();
  }

  restartGame() {
    this.hp = FORMS.fourfly.maxHp;
    this.maxHp = FORMS.fourfly.maxHp;
    this.combo = 0;
    this.destruction = 0;
    this.kills = 0;
    this.gameOver = false;
    this.specialCd = 0;
    this.specialState = null;
    this.pos.set(0, 0.45, 0);
    this.vel.set(0, 0, 0);
    this.flying = false;
    // Clear enemies
    for (const e of this.enemies.enemies) this.scene.remove(e.mesh);
    this.enemies.enemies = [];
    for (const p of this.enemies.enemyProjectiles) this.scene.remove(p.mesh);
    this.enemies.enemyProjectiles = [];
    this.enemies.wave = 1;
    this.setForm('fourfly', true);
    this.enemies.spawnWave(this.pos);
    this.started = true;
    this.tryPointerLock();
    this.emitHud();
  }

  tryPointerLock() {
    try {
      if (this.canvas.requestPointerLock) {
        this.canvas.requestPointerLock();
      }
    } catch {
      // Fallback drag/auto-cam handles headless or blocked pointer lock
    }
  }

  setWheelOpen(open) {
    if (this.wheelOpen === open) return;
    this.wheelOpen = open;
    if (open) {
      sound.playWatchTick();
      if (document.pointerLockElement === this.canvas) {
        document.exitPointerLock?.();
      }
    }
    this.callbacks.onWheelChange?.(open, this.currentFormId);
  }

  setForm(formId, silent = false) {
    const def = FORMS[formId];
    if (!def) return;

    const prevRatio = this.maxHp > 0 ? this.hp / this.maxHp : 1;
    this.currentFormId = formId;
    this.maxHp = def.maxHp;
    this.hp = Math.max(25, Math.min(def.maxHp, Math.round(prevRatio * def.maxHp)));
    this.flying = false;
    this.specialState = null;

    if (this.rig) {
      this.playerGroup.remove(this.rig.root);
    }
    this.rig = createCharacterRig(formId);
    this.rig.root.scale.setScalar(def.scale);
    this.playerGroup.add(this.rig.root);
    this.transformAnim = 1.0;

    if (!silent) {
      const isRevert = formId === 'human';
      sound.playTransform(isRevert);
      this.vfx.shockwave(this.pos, OMNI_GREEN, 12, 0.45, 0.7);
      this.vfx.burst(this.pos.clone().add(new THREE.Vector3(0, 1.8, 0)), OMNI_GREEN, 20, 18, 1.0, -8, 'sphere');
      this.addShake(0.35);
      this.hitstop = 0.04;
      this.callbacks.onTransformFlash?.(isRevert ? '#16a34a' : def.color, def.name);
    }

    this.setWheelOpen(false);
    this.emitHud();
  }

  revertHuman() {
    if (this.currentFormId === 'human') return;
    this.setForm('human');
  }

  addShake(amount) {
    this.shakeTrauma = Math.min(1, this.shakeTrauma + amount);
  }

  addCombo(hits = 1) {
    this.combo += hits;
    this.comboTimer = 3.2;
  }

  bindEvents() {
    window.addEventListener('resize', () => {
      this.camera.aspect = window.innerWidth / window.innerHeight;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(window.innerWidth, window.innerHeight);
    });

    window.addEventListener('keydown', (e) => {
      const code = e.code;
      if (['Space', 'Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(code)) {
        e.preventDefault();
      }
      if (!this.started) {
        if (code === 'Enter' || code === 'Space') this.startGame();
        return;
      }
      sound.unlock();

      // Instant swap 1-6
      if (code.startsWith('Digit')) {
        const n = parseInt(code.replace('Digit', ''), 10);
        if (n >= 1 && n <= ALIEN_ORDER.length) {
          this.setForm(ALIEN_ORDER[n - 1]);
          return;
        }
      }

      // E toggles radial selection wheel
      if (code === 'KeyE' && !e.repeat) {
        this.setWheelOpen(!this.wheelOpen);
        return;
      }

      // Tab reverts to human immediately
      if (code === 'Tab' && !e.repeat) {
        this.revertHuman();
        return;
      }

      // Q: tap reverts to human; hold opens radial wheel
      if (code === 'KeyQ' && !e.repeat) {
        this.qOpenedWheel = false;
        this.qHoldTimer = setTimeout(() => {
          this.qOpenedWheel = true;
          this.setWheelOpen(true);
        }, 210);
        return;
      }

      // Jump / Double jump / Flight toggle
      if (code === 'Space' && !e.repeat) {
        this.handleJumpOrFlight();
      }

      // Shift dash/sprint cancel
      if ((code === 'ShiftLeft' || code === 'ShiftRight') && !e.repeat) {
        this.triggerDash();
      }

      // F Special Ultimate
      if (code === 'KeyF' && !e.repeat) {
        this.triggerSpecial();
      }

      this.keys[code] = true;
    });

    window.addEventListener('keyup', (e) => {
      const code = e.code;
      this.keys[code] = false;

      if (code === 'KeyQ') {
        if (this.qHoldTimer) {
          clearTimeout(this.qHoldTimer);
          this.qHoldTimer = null;
        }
        if (this.qOpenedWheel) {
          this.qOpenedWheel = false;
          this.setWheelOpen(false);
        } else if (this.started) {
          this.revertHuman();
        }
      }
    });

    this.canvas.addEventListener('mousedown', (e) => {
      if (!this.started || this.wheelOpen) return;
      sound.unlock();
      if (e.button === 0) {
        this.mouseDownL = true;
        this.triggerPrimaryAttack();
        if (document.pointerLockElement !== this.canvas && !this.draggingCam) {
          this.draggingCam = true;
          this.lastMouse = { x: e.clientX, y: e.clientY };
        }
      } else if (e.button === 2) {
        this.mouseDownR = true;
        this.triggerSecondaryAttack();
      }
    });

    window.addEventListener('mouseup', (e) => {
      if (e.button === 0) {
        this.mouseDownL = false;
        this.draggingCam = false;
      } else if (e.button === 2) {
        this.mouseDownR = false;
      }
    });

    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());

    window.addEventListener('mousemove', (e) => {
      if (!this.started || this.wheelOpen) return;
      if (document.pointerLockElement === this.canvas) {
        this.camYaw -= e.movementX * 0.0028;
        this.camPitch = THREE.MathUtils.clamp(this.camPitch + e.movementY * 0.0024, 0.08, 1.15);
      } else if (this.draggingCam) {
        const dx = e.clientX - this.lastMouse.x;
        const dy = e.clientY - this.lastMouse.y;
        this.lastMouse = { x: e.clientX, y: e.clientY };
        this.camYaw -= dx * 0.0045;
        this.camPitch = THREE.MathUtils.clamp(this.camPitch + dy * 0.0035, 0.08, 1.15);
      }
    });
  }

  getMoveInput() {
    let f = 0;
    let r = 0;
    if (this.keys.KeyW || this.keys.ArrowUp) f += 1;
    if (this.keys.KeyS || this.keys.ArrowDown) f -= 1;
    if (this.keys.KeyD || this.keys.ArrowRight) r += 1;
    if (this.keys.KeyA || this.keys.ArrowLeft) r -= 1;
    const v = new THREE.Vector3();
    if (f !== 0 || r !== 0) {
      const fwd = new THREE.Vector3(-Math.sin(this.camYaw), 0, -Math.cos(this.camYaw));
      const right = new THREE.Vector3(Math.cos(this.camYaw), 0, -Math.sin(this.camYaw));
      v.addScaledVector(fwd, f).addScaledVector(right, r).normalize();
    }
    return v;
  }

  getAimDir() {
    const dir = new THREE.Vector3(
      -Math.sin(this.camYaw) * Math.cos(this.camPitch * 0.65),
      -Math.sin(this.camPitch * 0.4) + 0.04,
      -Math.cos(this.camYaw) * Math.cos(this.camPitch * 0.65)
    ).normalize();
    return dir;
  }

  handleJumpOrFlight() {
    const def = FORMS[this.currentFormId];
    if (this.grounded) {
      this.vel.y = def.jumpForce;
      this.grounded = false;
      this.jumpsLeft = def.canFly ? 2 : 1;
      sound.playJump();
      this.vfx.shockwave(this.pos, def.hexColor, 3.8, 0.25, 0.15);
    } else if (def.canFly && !this.flying) {
      this.flying = true;
      this.vel.y = Math.max(this.vel.y, 10);
      sound.playDash('normal');
      this.vfx.shockwave(this.pos, def.hexColor, 5.2, 0.3, 0.5);
    } else if (this.flying) {
      this.flying = false;
    } else if (this.jumpsLeft > 0) {
      this.jumpsLeft--;
      this.vel.y = def.jumpForce * 0.92;
      sound.playJump();
      this.vfx.shockwave(this.pos, OMNI_GREEN, 4.2, 0.28, 0.2);
    }
  }

  triggerDash() {
    if (this.dashCd > 0) return;
    const def = FORMS[this.currentFormId];
    this.dashCd = def.dashCooldown;
    this.dashTimer = 0.2;

    const move = this.getMoveInput();
    const dir = move.lengthSq() > 0.01 ? move : new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    this.yaw = Math.atan2(-dir.x, -dir.z);

    if (def.blinkDash) {
      // Chill-X teleport blink!
      this.vfx.burst(this.pos.clone().add(new THREE.Vector3(0, 1.5, 0)), 0x7dd3fc, 16, 12, 1.0, -4, 'sphere');
      this.pos.addScaledVector(dir, 14);
      this.city.resolveBuildingCollisions(this.pos, def.radius, def.height, false);
      this.vfx.shockwave(this.pos, 0x38bdf8, 6, 0.3, 0.8);
      sound.playDash('blink');
    } else {
      this.vel.x = dir.x * def.dashSpeed;
      this.vel.z = dir.z * def.dashSpeed;
      if (def.phaseDash) {
        this.phasingTimer = 0.45;
        sound.playDash('phase');
        this.vfx.burst(this.pos.clone().add(new THREE.Vector3(0, 1.5, 0)), 0xe879f9, 12, 10, 0.9, 0, 'sphere');
      } else if (this.currentFormId === 'heatlr8') {
        sound.playDash('fire');
        this.vfx.burst(this.pos.clone().add(new THREE.Vector3(0, 0.6, 0)), 0xf97316, 14, 14, 1.0, 2, 'sphere');
      } else {
        sound.playDash('normal');
      }
      this.vfx.shockwave(this.pos, def.hexColor, 5, 0.25, 0.5);
    }
    this.addShake(0.18);
  }

  triggerPrimaryAttack() {
    if (this.meleeCd > 0 || this.wheelOpen) return;
    const def = FORMS[this.currentFormId];
    this.meleeCd = def.meleeCooldown;
    this.attackAnim = 1.0;
    this.comboStep = (this.comboStep + 1) % 3;

    // Lunge slightly forward for aggressive game feel
    const fwd = new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    this.vel.addScaledVector(fwd, this.comboStep === 2 ? 18 : 11);

    sound.playSwing(this.comboStep === 2 ? 0.82 : 1.05 + this.comboStep * 0.12);
    this.vfx.slashArc(
      this.pos,
      this.yaw,
      this.comboStep === 2 ? 0xffffff : def.hexColor,
      def.meleeRange * 0.85,
      this.comboStep === 0 ? 0.25 : this.comboStep === 1 ? -0.25 : 0
    );

    const hitCenter = this.pos.clone().addScaledVector(fwd, def.meleeRange * 0.52);
    const dmg = def.meleeDamage * (this.comboStep === 2 ? 1.45 : 1.0);
    const knock = def.meleeKnockback * (this.comboStep === 2 ? 1.35 : 1.0);
    let landed = false;

    const opts = {
      upForce: this.comboStep === 2 ? 12 : 6,
      stun: this.comboStep === 2 ? 0.42 : 0.22,
      burn: this.currentFormId === 'heatlr8' ? 2.5 : 0,
      freeze: this.currentFormId === 'chillx' && this.comboStep === 2 ? 2.2 : 0
    };

    for (const e of this.enemies.enemies) {
      if (e.dead) continue;
      if (e.pos.distanceTo(hitCenter) <= def.meleeRange + e.radius) {
        const dir = new THREE.Vector3().subVectors(e.pos, this.pos);
        dir.y = 0;
        if (dir.lengthSq() < 0.001) dir.copy(fwd);
        else dir.normalize();
        const killed = this.enemies.damageEnemy(e, dmg, dir, knock, opts);
        if (killed) this.kills++;
        this.vfx.burst(e.pos.clone().add(new THREE.Vector3(0, 1.5, 0)), def.hexColor, 8, 14, 0.9);
        this.addCombo(1);
        landed = true;
      }
    }

    // Smash nearby cars, crates, lampposts!
    for (const p of this.city.props) {
      if (p.destroyed) continue;
      if (p.pos.distanceTo(hitCenter) <= def.meleeRange + p.radius + 0.5) {
        const dir = new THREE.Vector3().subVectors(p.pos, this.pos);
        dir.y = 0;
        if (dir.lengthSq() < 0.001) dir.copy(fwd);
        else dir.normalize();
        this.hitProp(p, dmg * 0.9, dir, knock * 1.15);
        landed = true;
      }
    }

    if (landed) {
      sound.playImpact(this.comboStep === 2 || this.currentFormId === 'jetsaur');
      this.hitstop = this.comboStep === 2 ? 0.055 : 0.032;
      this.addShake(this.comboStep === 2 ? 0.42 : 0.24);
    }
  }

  triggerSecondaryAttack() {
    if (this.secondaryCd > 0 || this.wheelOpen) return;
    const def = FORMS[this.currentFormId];
    this.secondaryCd = def.secondaryCooldown;
    const aim = this.getAimDir();
    const spawnPos = this.pos.clone().add(new THREE.Vector3(0, def.height * 0.65, 0)).addScaledVector(aim, 1.4);

    if (this.currentFormId === 'fourfly') {
      // High-pressure corrosive green slime blasts from eye stalks
      sound.playPower('slime');
      this.spawnProjectile(spawnPos, aim.clone().multiplyScalar(42), 0xa3e635, 0.55, 22, 16, {
        slow: 3.5,
        splash: 5.5,
        type: 'slime'
      });
    } else if (this.currentFormId === 'heatlr8') {
      // Rapid-fire magma fireballs
      sound.playPower('fire');
      this.spawnProjectile(spawnPos, aim.clone().multiplyScalar(54), 0xf97316, 0.48, 20, 14, {
        burn: 3.0,
        splash: 4.5,
        type: 'fire'
      });
    } else if (this.currentFormId === 'ghosthead') {
      // Barrage of 3 seeking ghost-infused crystal shards!
      sound.playPower('crystal');
      for (let i = -1; i <= 1; i++) {
        const sDir = aim.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), i * 0.22);
        this.spawnProjectile(spawnPos, sDir.multiplyScalar(36), 0x2dd4bf, 0.36, 19, 12, {
          homing: true,
          type: 'crystal'
        });
      }
    } else if (this.currentFormId === 'jetsaur') {
      // Twin neuroshock laser beams!
      sound.playPower('laser');
      this.addShake(0.28);
      const end = spawnPos.clone().addScaledVector(aim, 58);
      const leftStart = spawnPos.clone().add(new THREE.Vector3(-0.6, 0.35, 0));
      const rightStart = spawnPos.clone().add(new THREE.Vector3(0.6, 0.35, 0));
      this.vfx.beam(leftStart, end, 0x39ff14, 0.28, 0.2);
      this.vfx.beam(rightStart, end, 0xfacc15, 0.28, 0.2);
      this.rayDamageLine(spawnPos, aim, 58, 36, 26);
    } else if (this.currentFormId === 'chillx') {
      // Sweeping sub-zero cosmic breath beam that freezes enemies & cars!
      sound.playPower('frost');
      const end = spawnPos.clone().addScaledVector(aim, 24);
      this.vfx.beam(spawnPos, end, 0x7dd3fc, 0.9, 0.24);
      this.vfx.burst(spawnPos.clone().addScaledVector(aim, 6), 0xbae6fd, 12, 16, 1.0, -2, 'sphere');
      this.rayDamageLine(spawnPos, aim, 24, 18, 8, { freeze: 4.0 });
    } else if (this.currentFormId === 'omniapex') {
      // OMNI-ANNIHILATION: Fire ALL 5 destructive powers simultaneously!
      sound.playPower('laser');
      sound.playPower('frost');
      this.addShake(0.42);
      // Twin neuroshock lasers (Jetray + Humungousaur)
      const end = spawnPos.clone().addScaledVector(aim, 64);
      this.vfx.beam(spawnPos.clone().add(new THREE.Vector3(-0.9, 0.45, 0)), end, 0x39ff14, 0.34, 0.24);
      this.vfx.beam(spawnPos.clone().add(new THREE.Vector3(0.9, 0.45, 0)), end, 0xfacc15, 0.34, 0.24);
      this.rayDamageLine(spawnPos, aim, 64, 42, 32, { burn: 3.0 });
      // Sub-zero cosmic frost beam (Big Chill + Alien X)
      this.vfx.beam(spawnPos, spawnPos.clone().addScaledVector(aim, 28), 0x7dd3fc, 0.95, 0.26);
      this.rayDamageLine(spawnPos, aim, 28, 22, 12, { freeze: 3.8 });
      // Seeking ghost crystal shards (Diamondhead + Ghostfreak)
      for (let i = -1; i <= 1; i++) {
        const sDir = aim.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), i * 0.26);
        this.spawnProjectile(spawnPos, sDir.multiplyScalar(42), 0x2dd4bf, 0.4, 24, 14, { homing: true, type: 'crystal' });
      }
      // Magma fireball (Heatblast + XLR8) + Corrosive slime blast (Stinkfly + Four Arms)
      this.spawnProjectile(spawnPos.clone().add(new THREE.Vector3(-0.5, 0.2, 0)), aim.clone().multiplyScalar(56), 0xf97316, 0.56, 28, 18, { burn: 3.5, splash: 6.5, type: 'fire' });
      this.spawnProjectile(spawnPos.clone().add(new THREE.Vector3(0.5, 0.2, 0)), aim.clone().multiplyScalar(48), 0xa3e635, 0.58, 26, 20, { slow: 4.0, splash: 6.5, type: 'slime' });
    } else {
      // Human Omnitrix Watch pulse
      sound.playPower('pulse');
      this.spawnProjectile(spawnPos, aim.clone().multiplyScalar(34), OMNI_GREEN, 0.42, 14, 18, { type: 'pulse' });
    }
  }

  rayDamageLine(origin, dir, maxDist, damage, knock, opts = {}) {
    const lineEnd = origin.clone().addScaledVector(dir, maxDist);
    const seg = new THREE.Line3(origin, lineEnd);
    const closest = new THREE.Vector3();

    for (const e of this.enemies.enemies) {
      if (e.dead) continue;
      seg.closestPointToPoint(e.pos.clone().add(new THREE.Vector3(0, 1.4, 0)), true, closest);
      if (closest.distanceTo(e.pos.clone().add(new THREE.Vector3(0, 1.4, 0))) < e.radius + 2.4) {
        const k = this.enemies.damageEnemy(e, damage, dir, knock, opts);
        if (k) this.kills++;
        this.vfx.burst(e.pos.clone().add(new THREE.Vector3(0, 1.5, 0)), opts.freeze ? 0x7dd3fc : 0xfacc15, 8, 12, 0.9);
        this.addCombo(1);
      }
    }
    for (const p of this.city.props) {
      if (p.destroyed) continue;
      seg.closestPointToPoint(p.pos.clone().add(new THREE.Vector3(0, 1, 0)), true, closest);
      if (closest.distanceTo(p.pos.clone().add(new THREE.Vector3(0, 1, 0))) < p.radius + 2.2) {
        if (opts.freeze) {
          p.frozen = 4.5;
        }
        this.hitProp(p, damage, dir, knock);
      }
    }
  }

  spawnProjectile(pos, vel, color, size, damage, knock, opts = {}) {
    const geo = opts.type === 'crystal'
      ? new THREE.OctahedronGeometry(size, 0)
      : new THREE.SphereGeometry(size, 8, 8);
    const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color }));
    mesh.position.copy(pos);
    this.scene.add(mesh);
    this.projectiles.push({
      mesh,
      vel,
      color,
      damage,
      knock,
      opts,
      life: 2.2
    });
  }

  triggerSpecial() {
    if (this.specialCd > 0 || this.wheelOpen) return;
    const def = FORMS[this.currentFormId];
    this.specialCd = def.specialCooldown;
    sound.playSpecial();
    this.addShake(0.65);

    if (this.currentFormId === 'fourfly') {
      // Aerial Slam: shoot upward then crash down with four-armed slime shockwave!
      this.vel.y = 38;
      this.grounded = false;
      this.specialState = { type: 'aerialSlam', timer: 0.36 };
      this.vfx.shockwave(this.pos, 0xa3e635, 9, 0.4, 0.4);
    } else if (this.currentFormId === 'heatlr8') {
      // Fire Tornado Dash: spawn blazing flame vortex that pulls in & burns enemies
      const vGroup = new THREE.Group();
      for (let i = 0; i < 6; i++) {
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(2.2 + i * 1.1, 0.45, 6, 18),
          new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? 0xf97316 : 0xfacc15, transparent: true, opacity: 0.85 })
        );
        ring.rotation.x = Math.PI / 2;
        ring.position.y = i * 2.1 + 0.8;
        vGroup.add(ring);
      }
      vGroup.position.copy(this.pos);
      this.scene.add(vGroup);
      this.activeVortices.push({ mesh: vGroup, pos: vGroup.position, life: 3.4, radius: 16 });
      this.vfx.shockwave(this.pos, 0xf97316, 18, 0.55, 0.5);
    } else if (this.currentFormId === 'ghosthead') {
      // Phantasm Crystal Eruption: intangible + erupt giant dark-teal spikes + lifesteal!
      this.phasingTimer = 1.4;
      let drained = 0;
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2;
        const r = 4 + Math.random() * 14;
        const spPos = new THREE.Vector3(this.pos.x + Math.cos(a) * r, this.pos.y, this.pos.z + Math.sin(a) * r);
        this.vfx.crystalSpike(spPos, i % 2 === 0 ? 0x14b8a6 : 0xe879f9, 1.0 + Math.random() * 0.65, 1.1);
      }
      drained = this.radialExplosion(this.pos, 20, 62, 26, { upForce: 18 });
      this.hp = Math.min(this.maxHp, this.hp + drained * 10);
      this.vfx.shockwave(this.pos, 0x2dd4bf, 22, 0.6, 0.5);
    } else if (this.currentFormId === 'jetsaur') {
      // Meteor Divebomb: rocket high up then slam straight down like a missile!
      this.vel.y = 56;
      this.grounded = false;
      this.specialState = { type: 'meteorDive', timer: 0.45 };
      this.vfx.shockwave(this.pos, 0xfacc15, 12, 0.45, 0.5);
    } else if (this.currentFormId === 'chillx') {
      // Cosmic Absolute Zero: freeze everything in wide dome then shatter!
      sound.playShatter();
      this.vfx.dome(this.pos.clone().add(new THREE.Vector3(0, 1.5, 0)), 0x38bdf8, 28, 0.85);
      for (const e of this.enemies.enemies) {
        if (!e.dead && e.pos.distanceTo(this.pos) < 28) {
          e.frozen = 4.5;
          e.iceShell.visible = true;
        }
      }
      for (const p of this.city.props) {
        if (!p.destroyed && p.pos.distanceTo(this.pos) < 28) {
          p.frozen = 4.5;
        }
      }
      this.specialState = { type: 'shatter', timer: 0.85, origin: this.pos.clone() };
    } else if (this.currentFormId === 'omniapex') {
      // BIG BANG CATACLYSM: Rocket + Tornado + Crystal Eruption + Absolute Zero Dome + Meteor Shatter!
      this.phasingTimer = 1.8;
      this.vel.y = 48;
      this.grounded = false;
      sound.playSpecial();
      sound.playShatter();
      // Erupt Fire Tornado right here!
      const vGroup = new THREE.Group();
      for (let i = 0; i < 6; i++) {
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(2.8 + i * 1.4, 0.55, 6, 18),
          new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? 0xf97316 : 0x39ff14, transparent: true, opacity: 0.85 })
        );
        ring.rotation.x = Math.PI / 2;
        ring.position.y = i * 2.4 + 0.8;
        vGroup.add(ring);
      }
      vGroup.position.copy(this.pos);
      this.scene.add(vGroup);
      this.activeVortices.push({ mesh: vGroup, pos: vGroup.position, life: 4.0, radius: 22 });
      // Erupt 16 crystal spikes & freeze dome
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2;
        const r = 5 + Math.random() * 18;
        this.vfx.crystalSpike(
          new THREE.Vector3(this.pos.x + Math.cos(a) * r, this.pos.y, this.pos.z + Math.sin(a) * r),
          i % 3 === 0 ? 0x14b8a6 : i % 3 === 1 ? 0xe879f9 : 0x39ff14,
          1.2 + Math.random() * 0.7,
          1.3
        );
      }
      this.vfx.dome(this.pos.clone().add(new THREE.Vector3(0, 1.5, 0)), 0x38bdf8, 34, 0.9);
      for (const e of this.enemies.enemies) {
        if (!e.dead && e.pos.distanceTo(this.pos) < 34) {
          e.frozen = 4.2;
          e.iceShell.visible = true;
        }
      }
      this.specialState = { type: 'bigBang', timer: 0.42 };
    } else {
      // Human Omnitrix Overload Blast
      this.vfx.shockwave(this.pos, OMNI_GREEN, 16, 0.5, 0.5);
      this.radialExplosion(this.pos, 16, 36, 32, { upForce: 14 });
    }
  }

  radialExplosion(origin, radius, damage, knock, opts = {}) {
    let hitCount = 0;
    for (const e of this.enemies.enemies) {
      if (e.dead) continue;
      if (e.pos.distanceTo(origin) <= radius) {
        const dir = new THREE.Vector3().subVectors(e.pos, origin);
        dir.y = 0;
        if (dir.lengthSq() < 0.001) dir.set(1, 0, 0);
        else dir.normalize();
        const killed = this.enemies.damageEnemy(e, damage, dir, knock, opts);
        if (killed) this.kills++;
        this.addCombo(1);
        hitCount++;
      }
    }
    for (const p of this.city.props) {
      if (p.destroyed) continue;
      if (p.pos.distanceTo(origin) <= radius) {
        const dir = new THREE.Vector3().subVectors(p.pos, origin);
        dir.y = 0;
        if (dir.lengthSq() < 0.001) dir.set(1, 0, 0);
        else dir.normalize();
        this.hitProp(p, damage, dir, knock * 1.15);
      }
    }
    return hitCount;
  }

  hitProp(p, damage, dir, knockForce) {
    if (p.destroyed) return;
    p.hp -= damage;
    p.activePhysics = true;
    p.trafficRef = null; // Knocked out of traffic lane permanently!
    p.vel.x += dir.x * knockForce;
    p.vel.z += dir.z * knockForce;
    p.vel.y = Math.max(p.vel.y, 7 + Math.random() * 6);
    p.angVel.set((Math.random() - 0.5) * 9, (Math.random() - 0.5) * 9, (Math.random() - 0.5) * 9);

    if (p.hp <= 0) {
      p.destroyed = true;
      this.destruction++;
      this.addCombo(1);
      sound.playExplosion();
      this.vfx.burst(p.pos.clone().add(new THREE.Vector3(0, 1, 0)), p.frozen > 0 ? 0x7dd3fc : p.color, p.type === 'car' ? 22 : 12, 22, 1.1);
      if (p.type === 'car') {
        this.vfx.burst(p.pos.clone().add(new THREE.Vector3(0, 1, 0)), 0xf97316, 12, 14, 1.2, 4, 'sphere');
        this.vfx.shockwave(p.pos, 0xf97316, 9, 0.35, 0.4);
        this.radialExplosion(p.pos, 9, 28, 22);
      }
      this.city.group.remove(p.mesh);
    }
  }

  onPlayerHit(damage, knockDir) {
    if (this.invulnTimer > 0 || this.phasingTimer > 0 || this.gameOver) return;
    this.hp = Math.max(0, this.hp - damage);
    this.invulnTimer = 0.45;
    this.addShake(0.32);
    sound.playPlayerHit();
    if (knockDir) {
      this.vel.addScaledVector(knockDir, 10);
    }
    if (this.hp <= 0) {
      this.gameOver = true;
      if (document.pointerLockElement === this.canvas) {
        document.exitPointerLock?.();
      }
      this.callbacks.onGameOver?.({
        kills: this.kills,
        destruction: this.destruction,
        wave: this.enemies.wave
      });
    }
    this.emitHud();
  }

  update(dt) {
    this.time += dt;

    // Brief hitstop freeze-frame for crunchy impact feel!
    if (this.hitstop > 0) {
      this.hitstop -= dt;
      this.updateCamera(dt);
      return;
    }

    // Slow motion slightly while radial Watch wheel is open
    const simDt = this.wheelOpen ? dt * 0.12 : dt;

    if (this.started && !this.gameOver) {
      this.updatePlayer(simDt);
      this.updateProjectiles(simDt);
      this.updateVortices(simDt);
      this.updateProps(simDt);
      this.enemies.update(
        simDt,
        this.time,
        this.pos,
        this.camera.position,
        (dmg, dir) => this.onPlayerHit(dmg, dir),
        () => {
          this.kills++;
          this.addCombo(1);
        }
      );
    }

    this.city.update(simDt, this.time);
    this.vfx.update(simDt);
    this.updateCamera(dt);

    this.hudTick += dt;
    if (this.hudTick >= 0.08) {
      this.hudTick = 0;
      this.emitHud();
    }
  }

  updatePlayer(dt) {
    const def = FORMS[this.currentFormId];

    // Cooldowns
    this.meleeCd = Math.max(0, this.meleeCd - dt);
    this.secondaryCd = Math.max(0, this.secondaryCd - dt);
    this.specialCd = Math.max(0, this.specialCd - dt);
    this.dashCd = Math.max(0, this.dashCd - dt);
    this.dashTimer = Math.max(0, this.dashTimer - dt);
    this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    this.phasingTimer = Math.max(0, this.phasingTimer - dt);
    this.attackAnim = Math.max(0, this.attackAnim - dt * 5.2);
    if (this.transformAnim > 0) {
      this.transformAnim = Math.max(0, this.transformAnim - dt * 3.8);
      const pop = 1 + Math.sin(this.transformAnim * Math.PI) * 0.32;
      this.rig.root.scale.setScalar(def.scale * pop);
    }

    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) this.combo = 0;
    }

    // Hold LMB/RMB for rapid combos & barrages
    if (this.mouseDownL && this.meleeCd <= 0) this.triggerPrimaryAttack();
    if (this.mouseDownR && this.secondaryCd <= 0) this.triggerSecondaryAttack();

    // Multi-stage special abilities
    if (this.specialState) {
      this.specialState.timer -= dt;
      if (this.specialState.type === 'aerialSlam' && this.specialState.timer <= 0) {
        this.vel.y = -68;
        this.specialState = { type: 'aerialSlamWait' };
      } else if (this.specialState.type === 'meteorDive' && this.specialState.timer <= 0) {
        const aim = this.getAimDir();
        this.vel.set(aim.x * 38, -82, aim.z * 38);
        this.specialState = { type: 'meteorDiveWait' };
      } else if (this.specialState.type === 'shatter' && this.specialState.timer <= 0) {
        sound.playShatter();
        this.vfx.burst(this.pos.clone().add(new THREE.Vector3(0, 2, 0)), 0xe0f2fe, 34, 28, 1.3);
        this.vfx.shockwave(this.pos, 0x38bdf8, 30, 0.55, 0.6);
        this.radialExplosion(this.specialState.origin, 28, 86, 38, { upForce: 18 });
        this.hitstop = 0.08;
        this.addShake(0.8);
        this.specialState = null;
      }
    }

    // Movement
    const move = this.getMoveInput();
    const sprinting = Boolean(this.keys.ShiftLeft || this.keys.ShiftRight);
    const targetSpeed = this.flying
      ? def.flySpeed * (sprinting ? 1.35 : 1.0)
      : sprinting ? def.sprintSpeed : def.speed;

    if (this.dashTimer <= 0) {
      const accel = this.grounded ? 18 : 9;
      this.vel.x = THREE.MathUtils.lerp(this.vel.x, move.x * targetSpeed, Math.min(1, dt * accel));
      this.vel.z = THREE.MathUtils.lerp(this.vel.z, move.z * targetSpeed, Math.min(1, dt * accel));
    }

    if (move.lengthSq() > 0.01) {
      const targetYaw = Math.atan2(-move.x, -move.z);
      let diff = targetYaw - this.yaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.yaw += diff * Math.min(1, dt * 15);
    }

    // Vertical physics (gravity vs flight)
    if (this.flying) {
      let vy = 0;
      if (this.keys.Space) vy += def.flySpeed * 0.72;
      if (this.keys.ControlLeft || this.keys.KeyC) vy -= def.flySpeed * 0.72;
      this.vel.y = THREE.MathUtils.lerp(this.vel.y, vy, Math.min(1, dt * 8));
    } else {
      this.vel.y += GRAVITY * dt;
    }

    this.pos.addScaledVector(this.vel, dt);

    // Building collision (Ghost-Head can phase straight through!)
    const canPhase = this.phasingTimer > 0 && def.phaseDash;
    this.city.resolveBuildingCollisions(this.pos, def.radius, def.height, canPhase);

    // Ground & rooftop landing check
    const groundY = this.city.getGroundHeight(this.pos.x, this.pos.z, this.pos.y, def.radius);
    if (this.pos.y <= groundY) {
      const impactSpeed = -this.vel.y;
      this.pos.y = groundY;
      this.vel.y = 0;
      if (!this.grounded && impactSpeed > 18) {
        this.vfx.shockwave(this.pos, def.hexColor, 5.5, 0.3, 0.2);
        this.addShake(0.22);
      }
      this.grounded = true;
      this.flying = false;
      this.jumpsLeft = def.canFly ? 2 : 1;

      // Landing payoff for Aerial Slam / Meteor Divebomb!
      if (this.specialState?.type === 'aerialSlamWait') {
        this.specialState = null;
        sound.playExplosion();
        this.hitstop = 0.08;
        this.addShake(0.85);
        this.vfx.shockwave(this.pos, 0xa3e635, 22, 0.6, 0.35);
        this.vfx.shockwave(this.pos, 0xe11d48, 16, 0.45, 0.4);
        this.vfx.burst(this.pos.clone().add(new THREE.Vector3(0, 0.8, 0)), 0xa3e635, 28, 24, 1.3);
        this.radialExplosion(this.pos, 20, 68, 42, { slow: 4.0, upForce: 18 });
      } else if (this.specialState?.type === 'meteorDiveWait') {
        this.specialState = null;
        sound.playExplosion();
        this.hitstop = 0.1;
        this.addShake(1.0);
        this.vfx.shockwave(this.pos, 0xfacc15, 28, 0.65, 0.4);
        this.vfx.shockwave(this.pos, 0xf97316, 20, 0.5, 0.45);
        this.vfx.burst(this.pos.clone().add(new THREE.Vector3(0, 1.0, 0)), 0xf97316, 36, 30, 1.5);
        this.radialExplosion(this.pos, 26, 90, 52, { upForce: 22 });
      } else if (this.specialState?.type === 'bigBangWait') {
        this.specialState = null;
        sound.playExplosion();
        sound.playShatter();
        this.hitstop = 0.12;
        this.addShake(1.0);
        this.vfx.shockwave(this.pos, 0x39ff14, 38, 0.72, 0.35);
        this.vfx.shockwave(this.pos, 0xfacc15, 30, 0.6, 0.42);
        this.vfx.shockwave(this.pos, 0x38bdf8, 24, 0.5, 0.48);
        this.vfx.burst(this.pos.clone().add(new THREE.Vector3(0, 1.2, 0)), 0x39ff14, 28, 32, 1.6);
        this.vfx.burst(this.pos.clone().add(new THREE.Vector3(0, 1.2, 0)), 0xf97316, 24, 28, 1.4, -18, 'sphere');
        this.vfx.burst(this.pos.clone().add(new THREE.Vector3(0, 1.2, 0)), 0x7dd3fc, 22, 26, 1.3);
        const drained = this.radialExplosion(this.pos, 36, 130, 68, { slow: 4.5, burn: 4.0, upForce: 28 });
        this.hp = Math.min(this.maxHp, this.hp + drained * 14);
      }
    } else {
      this.grounded = false;
    }

    // Visual trails for Heat-LR8, Chill-X, and OMNI-APEX
    this.trailTimer -= dt;
    const horizSpeed = Math.hypot(this.vel.x, this.vel.z);
    if (this.trailTimer <= 0 && horizSpeed > 14) {
      if (this.currentFormId === 'heatlr8') {
        this.trailTimer = 0.04;
        this.vfx.burst(this.pos.clone().add(new THREE.Vector3(0, 0.3, 0)), Math.random() > 0.4 ? 0xf97316 : 0xfacc15, 2, 3, 0.9, 5, 'sphere');
      } else if (this.currentFormId === 'chillx') {
        this.trailTimer = 0.06;
        this.vfx.burst(this.pos.clone().add(new THREE.Vector3(0, 0.8, 0)), 0xbae6fd, 1, 2, 0.85, 2, 'sphere');
      } else if (this.currentFormId === 'omniapex') {
        this.trailTimer = 0.035;
        const c = [0x39ff14, 0xf97316, 0x38bdf8, 0xe879f9][Math.floor(Math.random() * 4)];
        this.vfx.burst(this.pos.clone().add(new THREE.Vector3(0, 0.6, 0)), c, 2, 4, 1.0, 4, 'sphere');
      }
    }

    // Orient & animate character rig
    this.playerGroup.rotation.y = this.yaw + Math.PI;
    animateCharacterRig(
      this.rig,
      this.currentFormId,
      {
        horizSpeed,
        flying: this.flying,
        attackAnim: this.attackAnim,
        comboStep: this.comboStep
      },
      this.time,
      dt
    );
  }

  updateProjectiles(dt) {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.scene.remove(p.mesh);
        this.projectiles.splice(i, 1);
        continue;
      }

      // Seeking behavior for Ghost-Head crystal shards!
      if (p.opts.homing) {
        let nearest = null;
        let bestD = 32;
        for (const e of this.enemies.enemies) {
          if (e.dead) continue;
          const d = e.pos.distanceTo(p.mesh.position);
          if (d < bestD) {
            bestD = d;
            nearest = e;
          }
        }
        if (nearest) {
          const desired = nearest.pos.clone().add(new THREE.Vector3(0, 1.5, 0)).sub(p.mesh.position).normalize().multiplyScalar(p.vel.length());
          p.vel.lerp(desired, Math.min(1, dt * 8));
        }
      }

      p.mesh.position.addScaledVector(p.vel, dt);
      p.mesh.rotation.y += dt * 10;

      let hit = p.mesh.position.y <= 0.25;
      for (const e of this.enemies.enemies) {
        if (e.dead) continue;
        if (e.pos.clone().add(new THREE.Vector3(0, 1.4, 0)).distanceTo(p.mesh.position) < e.radius + 1.1) {
          const dir = p.vel.clone().normalize();
          const k = this.enemies.damageEnemy(e, p.damage, dir, p.knock, p.opts);
          if (k) this.kills++;
          this.addCombo(1);
          hit = true;
          break;
        }
      }

      if (!hit) {
        for (const pr of this.city.props) {
          if (pr.destroyed) continue;
          if (pr.pos.clone().add(new THREE.Vector3(0, 1, 0)).distanceTo(p.mesh.position) < pr.radius + 0.9) {
            this.hitProp(pr, p.damage, p.vel.clone().normalize(), p.knock);
            hit = true;
            break;
          }
        }
      }

      if (hit) {
        this.vfx.burst(p.mesh.position, p.color, 9, 14, 0.85, -14, 'sphere');
        if (p.opts.splash) {
          this.vfx.shockwave(p.mesh.position, p.color, p.opts.splash, 0.28, 0.1);
          this.radialExplosion(p.mesh.position, p.opts.splash, p.damage * 0.45, p.knock * 0.6, p.opts);
        }
        this.scene.remove(p.mesh);
        this.projectiles.splice(i, 1);
      }
    }
  }

  updateVortices(dt) {
    for (let i = this.activeVortices.length - 1; i >= 0; i--) {
      const v = this.activeVortices[i];
      v.life -= dt;
      v.mesh.rotation.y += dt * 12;
      if (v.life <= 0) {
        this.scene.remove(v.mesh);
        this.activeVortices.splice(i, 1);
        continue;
      }
      // Pull nearby enemies in & burn them!
      for (const e of this.enemies.enemies) {
        if (e.dead) continue;
        const dist = e.pos.distanceTo(v.pos);
        if (dist < v.radius) {
          const pull = new THREE.Vector3().subVectors(v.pos, e.pos).normalize();
          e.pos.addScaledVector(pull, 18 * dt);
          e.burnTimer = 2.5;
          if (Math.random() < dt * 5) {
            const k = this.enemies.damageEnemy(e, 10, pull, 2);
            if (k) this.kills++;
            this.addCombo(1);
          }
        }
      }
    }
  }

  updateProps(dt) {
    for (const p of this.city.props) {
      if (p.destroyed) continue;
      if (p.frozen > 0) p.frozen -= dt;
      if (!p.activePhysics) continue;

      p.vel.y += GRAVITY * 0.9 * dt;
      p.pos.addScaledVector(p.vel, dt);
      p.mesh.rotation.x += p.angVel.x * dt;
      p.mesh.rotation.y += p.angVel.y * dt;
      p.mesh.rotation.z += p.angVel.z * dt;

      // Flying cars smash into enemies!
      const speed = p.vel.length();
      if (speed > 10) {
        for (const e of this.enemies.enemies) {
          if (e.dead) continue;
          if (e.pos.distanceTo(p.pos) < p.radius + e.radius + 0.6) {
            const k = this.enemies.damageEnemy(e, 34, p.vel.clone().normalize(), 24);
            if (k) this.kills++;
            this.addCombo(1);
            sound.playImpact(true);
            this.vfx.burst(e.pos.clone().add(new THREE.Vector3(0, 1.2, 0)), 0xfacc15, 10, 16, 1.0);
          }
        }
      }

      const hitWall = this.city.resolveBuildingCollisions(p.pos, p.radius, p.height, false);
      if (hitWall) {
        p.vel.x *= -0.4;
        p.vel.z *= -0.4;
      }

      if (p.pos.y < p.baseY) {
        p.pos.y = p.baseY;
        p.vel.y *= -0.35;
        p.vel.x *= 0.78;
        p.vel.z *= 0.78;
        p.angVel.multiplyScalar(0.76);
        if (speed < 1.2) {
          p.activePhysics = false;
        }
      }
    }
  }

  updateCamera(dt) {
    const def = FORMS[this.currentFormId];
    const horizSpeed = Math.hypot(this.vel.x, this.vel.z);

    // Dynamic FOV kick during high speed sprints/dashes/flight!
    const targetFov = 62 + Math.min(18, horizSpeed * 0.34);
    this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, targetFov, Math.min(1, dt * 8));
    this.camera.updateProjectionMatrix();

    // Camera shake trauma decay
    this.shakeTrauma = Math.max(0, this.shakeTrauma - dt * 2.4);
    const shake = this.shakeTrauma * this.shakeTrauma * 0.85;
    const ox = (Math.random() - 0.5) * shake;
    const oy = (Math.random() - 0.5) * shake;

    const dist = def.cameraDist + Math.min(4.2, horizSpeed * 0.08);
    const target = this.pos.clone().add(new THREE.Vector3(0, def.cameraHeight * 0.58, 0));
    const camPos = new THREE.Vector3(
      target.x + Math.sin(this.camYaw) * Math.cos(this.camPitch) * dist + ox,
      Math.max(1.2, target.y + Math.sin(this.camPitch) * dist + oy),
      target.z + Math.cos(this.camYaw) * Math.cos(this.camPitch) * dist
    );

    this.camera.position.lerp(camPos, Math.min(1, dt * 12));
    this.camera.lookAt(target);
  }

  emitHud() {
    const def = FORMS[this.currentFormId];
    this.callbacks.onHudUpdate?.({
      formId: this.currentFormId,
      form: def,
      hp: Math.ceil(this.hp),
      maxHp: this.maxHp,
      specialCd: this.specialCd,
      specialMax: def.specialCooldown,
      combo: this.combo,
      destruction: this.destruction,
      kills: this.kills,
      wave: this.enemies.wave,
      flying: this.flying
    });
  }

  loop(now) {
    const rawDt = (now - this.lastFrame) / 1000;
    this.lastFrame = now;
    const dt = Math.min(0.05, Math.max(0.001, rawDt));
    this.update(dt);
    this.renderer.render(this.scene, this.camera);
    requestAnimationFrame(this.loop);
  }
}
