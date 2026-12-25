import * as THREE from 'three';

let toonGrad3 = null;
let toonGrad4 = null;
let outlineMat = null;
let outlineMatLight = null;
let magmaTex = null;
let cosmicTex = null;
let buildingTexCache = {};

export function getToonGradient(bands = 3) {
  if (bands === 3 && toonGrad3) return toonGrad3;
  if (bands === 4 && toonGrad4) return toonGrad4;

  const data = bands === 3
    ? new Uint8Array([88, 88, 88, 255, 178, 178, 178, 255, 255, 255, 255, 255])
    : new Uint8Array([64, 64, 64, 255, 128, 128, 128, 255, 198, 198, 198, 255, 255, 255, 255, 255]);

  const tex = new THREE.DataTexture(data, bands, 1, THREE.RGBAFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;

  if (bands === 3) toonGrad3 = tex;
  else toonGrad4 = tex;
  return tex;
}

export function celMat(color, opts = {}) {
  const mat = new THREE.MeshToonMaterial({
    color,
    gradientMap: getToonGradient(opts.bands || 3),
    emissive: opts.emissive ?? 0x000000,
    emissiveIntensity: opts.emissiveIntensity ?? 0,
    transparent: opts.transparent ?? false,
    opacity: opts.opacity ?? 1,
    side: opts.side ?? THREE.FrontSide,
    map: opts.map ?? null,
    depthWrite: opts.depthWrite ?? true
  });
  return mat;
}

export function getOutlineMaterial(color = 0x10131d) {
  if (color === 0x10131d && outlineMat) return outlineMat;
  if (color === 0x0f172a && outlineMatLight) return outlineMatLight;
  const mat = new THREE.MeshBasicMaterial({
    color,
    side: THREE.BackSide
  });
  if (color === 0x10131d) outlineMat = mat;
  if (color === 0x0f172a) outlineMatLight = mat;
  return mat;
}

export function addOutline(mesh, thickness = 1.055, color = 0x10131d) {
  const outline = new THREE.Mesh(mesh.geometry, getOutlineMaterial(color));
  outline.scale.setScalar(thickness);
  outline.castShadow = false;
  outline.receiveShadow = false;
  outline.userData.isOutline = true;
  mesh.add(outline);
  return outline;
}

export function createCelMesh(geometry, color, opts = {}) {
  const mesh = new THREE.Mesh(geometry, celMat(color, opts));
  mesh.castShadow = opts.castShadow ?? true;
  mesh.receiveShadow = opts.receiveShadow ?? true;
  if (opts.outline !== false) {
    addOutline(mesh, opts.outlineThickness ?? 1.055, opts.outlineColor ?? 0x10131d);
  }
  return mesh;
}

export function getMagmaTexture() {
  if (magmaTex) return magmaTex;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  // Base dark volcanic rock
  ctx.fillStyle = '#291712';
  ctx.fillRect(0, 0, 256, 256);

  // Glowing magma veins
  for (let i = 0; i < 40; i++) {
    ctx.strokeStyle = i % 2 === 0 ? '#ff6b00' : '#facc15';
    ctx.lineWidth = i % 3 === 0 ? 7 : 3;
    ctx.beginPath();
    let x = Math.random() * 256;
    let y = Math.random() * 256;
    ctx.moveTo(x, y);
    for (let s = 0; s < 5; s++) {
      x += (Math.random() - 0.5) * 80;
      y += (Math.random() - 0.5) * 80;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  // Dark rock plates overlaid slightly
  ctx.fillStyle = 'rgba(28, 18, 16, 0.55)';
  for (let i = 0; i < 24; i++) {
    const rx = Math.random() * 256;
    const ry = Math.random() * 256;
    const rw = 24 + Math.random() * 34;
    const rh = 20 + Math.random() * 30;
    ctx.beginPath();
    ctx.roundRect(rx, ry, rw, rh, 6);
    ctx.fill();
  }
  magmaTex = new THREE.CanvasTexture(c);
  magmaTex.wrapS = THREE.RepeatWrapping;
  magmaTex.wrapT = THREE.RepeatWrapping;
  return magmaTex;
}

export function getCosmicTexture() {
  if (cosmicTex) return cosmicTex;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#070b1a';
  ctx.fillRect(0, 0, 256, 256);

  // Subtle nebula swirls
  const grad1 = ctx.createRadialGradient(80, 90, 5, 80, 90, 110);
  grad1.addColorStop(0, 'rgba(56, 189, 248, 0.45)');
  grad1.addColorStop(1, 'rgba(7, 11, 26, 0)');
  ctx.fillStyle = grad1;
  ctx.fillRect(0, 0, 256, 256);

  const grad2 = ctx.createRadialGradient(190, 175, 5, 190, 175, 100);
  grad2.addColorStop(0, 'rgba(192, 132, 252, 0.35)');
  grad2.addColorStop(1, 'rgba(7, 11, 26, 0)');
  ctx.fillStyle = grad2;
  ctx.fillRect(0, 0, 256, 256);

  // Crisp stars
  for (let i = 0; i < 160; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const r = Math.random() < 0.12 ? 2.1 : 1.1;
    ctx.fillStyle = Math.random() < 0.25 ? '#7dd3fc' : '#ffffff';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  cosmicTex = new THREE.CanvasTexture(c);
  cosmicTex.wrapS = THREE.RepeatWrapping;
  cosmicTex.wrapT = THREE.RepeatWrapping;
  return cosmicTex;
}

export function getBuildingTexture(baseColorHex, windowColorHex, stripeColorHex) {
  const key = `${baseColorHex}_${windowColorHex}_${stripeColorHex}`;
  if (buildingTexCache[key]) return buildingTexCache[key];

  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');

  ctx.fillStyle = baseColorHex;
  ctx.fillRect(0, 0, 256, 256);

  // Subtle vertical comic shading bands
  ctx.fillStyle = 'rgba(0,0,0,0.06)';
  ctx.fillRect(0, 0, 20, 256);
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  ctx.fillRect(236, 0, 20, 256);

  // Floor trim lines
  ctx.fillStyle = stripeColorHex;
  for (let y = 0; y < 256; y += 32) {
    ctx.fillRect(0, y, 256, 5);
  }

  // Stylized windows
  for (let row = 0; row < 8; row++) {
    for (let col = 0; col < 6; col++) {
      const wx = 14 + col * 40;
      const wy = 9 + row * 32;
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(wx - 2, wy - 2, 28, 21);
      const lit = Math.random() > 0.22;
      ctx.fillStyle = lit ? windowColorHex : '#1e293b';
      ctx.fillRect(wx, wy, 24, 17);
      if (lit) {
        // Diagonal glossy glass highlight
        ctx.fillStyle = 'rgba(255,255,255,0.35)';
        ctx.beginPath();
        ctx.moveTo(wx, wy + 17);
        ctx.lineTo(wx + 11, wy);
        ctx.lineTo(wx + 17, wy);
        ctx.lineTo(wx + 6, wy + 17);
        ctx.closePath();
        ctx.fill();
      }
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  buildingTexCache[key] = tex;
  return tex;
}

export function createRoadTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');

  // Crisp sunlit asphalt
  ctx.fillStyle = '#2d3545';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle asphalt grain
  for (let i = 0; i < 3200; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.05)';
    ctx.fillRect(Math.random() * 512, Math.random() * 512, 3, 3);
  }

  // Sidewalk curb feel along borders
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(0, 0, 512, 8);
  ctx.fillRect(0, 504, 512, 8);

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(16, 16);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createBillboardTexture(text, bg, accent) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 256, 128);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 8;
  ctx.strokeRect(6, 6, 244, 116);
  ctx.fillStyle = accent;
  ctx.font = 'bold 42px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 128, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
