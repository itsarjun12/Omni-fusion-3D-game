import * as THREE from 'three';

export class VFXManager {
  constructor(scene) {
    this.scene = scene;
    this.particles = [];
    this.rings = [];
    this.beams = [];
    this.spikes = [];
    this.domes = [];
    this.slashes = [];

    // Shared geometries for fast 60 FPS pooling
    this.boxGeo = new THREE.BoxGeometry(0.45, 0.45, 0.45);
    this.sphereGeo = new THREE.SphereGeometry(0.32, 6, 6);
    this.ringGeo = new THREE.RingGeometry(0.72, 1.0, 28);
    this.ringGeo.rotateX(-Math.PI / 2);
    this.spikeGeo = new THREE.ConeGeometry(0.85, 5.2, 5);
    this.slashGeo = new THREE.RingGeometry(1.6, 2.45, 16, 1, -Math.PI * 0.42, Math.PI * 0.84);
  }

  burst(pos, color, count = 14, speed = 16, size = 1, gravity = -24, shape = 'box') {
    const geo = shape === 'sphere' ? this.sphereGeo : this.boxGeo;
    for (let i = 0; i < count; i++) {
      if (this.particles.length > 260) {
        const old = this.particles.shift();
        this.scene.remove(old.mesh);
        old.mesh.material.dispose();
      }
      const mat = new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 1
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.copy(pos);
      const s = (0.55 + Math.random() * 0.9) * size;
      mesh.scale.setScalar(s);
      this.scene.add(mesh);

      const angle = Math.random() * Math.PI * 2;
      const elev = (Math.random() - 0.15) * Math.PI * 0.8;
      const spd = speed * (0.4 + Math.random() * 0.85);
      this.particles.push({
        mesh,
        vel: new THREE.Vector3(
          Math.cos(angle) * Math.cos(elev) * spd,
          Math.sin(elev) * spd + 5,
          Math.sin(angle) * Math.cos(elev) * spd
        ),
        life: 0.35 + Math.random() * 0.45,
        maxLife: 0.8,
        gravity
      });
    }
  }

  shockwave(pos, color, maxRadius = 10, duration = 0.42, yOffset = 0.25) {
    const mat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.92,
      side: THREE.DoubleSide,
      depthWrite: false
    });
    const mesh = new THREE.Mesh(this.ringGeo, mat);
    mesh.position.set(pos.x, pos.y + yOffset, pos.z);
    mesh.scale.setScalar(0.5);
    this.scene.add(mesh);
    this.rings.push({ mesh, maxRadius, life: duration, maxLife: duration });
  }

  slashArc(pos, yaw, color, radius = 3.2, tilt = 0) {
    const mat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.92,
      side: THREE.DoubleSide,
      depthWrite: false
    });
    const mesh = new THREE.Mesh(this.slashGeo, mat);
    mesh.position.set(pos.x, pos.y + 1.8, pos.z);
    mesh.rotation.order = 'YXZ';
    mesh.rotation.y = yaw + Math.PI / 2;
    mesh.rotation.x = Math.PI / 2 + tilt;
    mesh.scale.setScalar(radius / 2.2);
    this.scene.add(mesh);
    this.slashes.push({ mesh, life: 0.16, maxLife: 0.16 });
  }

  beam(start, end, color, radius = 0.28, duration = 0.16) {
    const dir = new THREE.Vector3().subVectors(end, start);
    const len = Math.max(0.1, dir.length());
    const geo = new THREE.CylinderGeometry(radius, radius * 0.8, len, 6);
    geo.rotateX(Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.95
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.copy(start).addScaledVector(dir, 0.5);
    mesh.lookAt(end);
    this.scene.add(mesh);
    this.beams.push({ mesh, life: duration, maxLife: duration });
  }

  crystalSpike(pos, color = 0x14b8a6, scale = 1, duration = 0.95) {
    const mat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.92
    });
    const mesh = new THREE.Mesh(this.spikeGeo, mat);
    mesh.position.set(pos.x, pos.y - 2.2, pos.z);
    mesh.rotation.set((Math.random() - 0.5) * 0.35, Math.random() * Math.PI, (Math.random() - 0.5) * 0.35);
    mesh.scale.setScalar(scale);
    this.scene.add(mesh);
    this.spikes.push({
      mesh,
      targetY: pos.y + 1.8 * scale,
      life: duration,
      maxLife: duration
    });
  }

  dome(pos, color, maxRadius = 24, duration = 0.65) {
    const geo = new THREE.SphereGeometry(1, 20, 14);
    const mat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.42,
      wireframe: false,
      side: THREE.DoubleSide,
      depthWrite: false
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.copy(pos);
    mesh.scale.setScalar(1);
    this.scene.add(mesh);
    this.domes.push({ mesh, maxRadius, life: duration, maxLife: duration });
  }

  update(dt) {
    // Particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.scene.remove(p.mesh);
        p.mesh.material.dispose();
        this.particles.splice(i, 1);
        continue;
      }
      p.vel.y += p.gravity * dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      p.mesh.rotation.x += dt * 7;
      p.mesh.rotation.y += dt * 5;
      p.mesh.material.opacity = Math.min(1, p.life / (p.maxLife * 0.5));
      if (p.mesh.position.y < 0.15) {
        p.mesh.position.y = 0.15;
        p.vel.y *= -0.35;
        p.vel.x *= 0.72;
        p.vel.z *= 0.72;
      }
    }

    // Shockwave rings
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.life -= dt;
      if (r.life <= 0) {
        this.scene.remove(r.mesh);
        r.mesh.material.dispose();
        this.rings.splice(i, 1);
        continue;
      }
      const prog = 1 - r.life / r.maxLife;
      const eased = 1 - Math.pow(1 - prog, 3);
      r.mesh.scale.setScalar(0.5 + eased * r.maxRadius);
      r.mesh.material.opacity = (1 - prog) * 0.9;
    }

    // Slash arcs
    for (let i = this.slashes.length - 1; i >= 0; i--) {
      const s = this.slashes[i];
      s.life -= dt;
      if (s.life <= 0) {
        this.scene.remove(s.mesh);
        s.mesh.material.dispose();
        this.slashes.splice(i, 1);
        continue;
      }
      const prog = 1 - s.life / s.maxLife;
      s.mesh.material.opacity = 1 - prog;
      s.mesh.scale.multiplyScalar(1 + dt * 4);
    }

    // Beams
    for (let i = this.beams.length - 1; i >= 0; i--) {
      const b = this.beams[i];
      b.life -= dt;
      if (b.life <= 0) {
        this.scene.remove(b.mesh);
        b.mesh.geometry.dispose();
        b.mesh.material.dispose();
        this.beams.splice(i, 1);
        continue;
      }
      b.mesh.material.opacity = b.life / b.maxLife;
    }

    // Erupting crystal spikes
    for (let i = this.spikes.length - 1; i >= 0; i--) {
      const sp = this.spikes[i];
      sp.life -= dt;
      if (sp.life <= 0) {
        this.scene.remove(sp.mesh);
        sp.mesh.material.dispose();
        this.spikes.splice(i, 1);
        continue;
      }
      const prog = 1 - sp.life / sp.maxLife;
      if (prog < 0.25) {
        sp.mesh.position.y = THREE.MathUtils.lerp(sp.mesh.position.y, sp.targetY, Math.min(1, dt * 18));
      } else if (prog > 0.7) {
        sp.mesh.material.opacity = Math.max(0, (1 - prog) / 0.3);
      }
    }

    // Energy domes
    for (let i = this.domes.length - 1; i >= 0; i--) {
      const d = this.domes[i];
      d.life -= dt;
      if (d.life <= 0) {
        this.scene.remove(d.mesh);
        d.mesh.geometry.dispose();
        d.mesh.material.dispose();
        this.domes.splice(i, 1);
        continue;
      }
      const prog = 1 - d.life / d.maxLife;
      const eased = 1 - Math.pow(1 - prog, 2);
      d.mesh.scale.setScalar(1 + eased * d.maxRadius);
      d.mesh.material.opacity = (1 - prog) * 0.45;
    }
  }
}
