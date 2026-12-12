import * as THREE from 'three';

export interface MaterialLibrary {
  lobbyFloor: THREE.MeshPhysicalMaterial;
  corridorFloor: THREE.MeshPhysicalMaterial;
  stairTread: THREE.MeshStandardMaterial;
  bulkheadWall: THREE.MeshStandardMaterial;
  bulkheadRib: THREE.MeshStandardMaterial;
  ceilingDark: THREE.MeshStandardMaterial;
  brassRail: THREE.MeshStandardMaterial;
  velvetSeat: THREE.MeshStandardMaterial;
  tableCloth: THREE.MeshStandardMaterial;
  darkWood: THREE.MeshStandardMaterial;
  portholeGlass: THREE.MeshPhysicalMaterial;
  emergencyRedGlow: THREE.MeshStandardMaterial;
  emergencyAmberGlow: THREE.MeshStandardMaterial;
  exitGreenGlow: THREE.MeshStandardMaterial;
  exitBlockedRedGlow: THREE.MeshStandardMaterial;
  debrisSteel: THREE.MeshStandardMaterial;
  shaftGrate: THREE.MeshStandardMaterial;
  spiderChitin: THREE.MeshStandardMaterial;
  spiderDarkJoint: THREE.MeshStandardMaterial;
  spiderWorkwear: THREE.MeshStandardMaterial;
  spiderSackHead: THREE.MeshStandardMaterial;
  spiderMouthVoid: THREE.MeshStandardMaterial;
  batteryBody: THREE.MeshStandardMaterial;
  batteryGlow: THREE.MeshStandardMaterial;
  textures: THREE.Texture[];
  dispose: () => void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function createMarbleDeckTextures(maxAniso: number) {
  const [c, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = '#15191f';
  ctx.fillRect(0, 0, 512, 512);

  const tile = 128;
  for (let y = 0; y < 512; y += tile) {
    for (let x = 0; x < 512; x += tile) {
      const shade = 20 + ((x * 7 + y * 13) % 9);
      ctx.fillStyle = `rgb(${shade}, ${shade + 4}, ${shade + 9})`;
      ctx.fillRect(x + 2, y + 2, tile - 4, tile - 4);
    }
  }
  for (let i = 0; i < 900; i++) {
    const rx = Math.random() * 512;
    const ry = Math.random() * 512;
    const r = 2 + Math.random() * 14;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.015)' : 'rgba(0,0,0,0.08)';
    ctx.beginPath();
    ctx.arc(rx, ry, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(6, 6);
  map.anisotropy = maxAniso;

  const [rc, rctx] = makeCanvas(512, 512);
  rctx.fillStyle = '#484848';
  rctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 160; i++) {
    const gx = Math.random() * 512;
    const gy = Math.random() * 512;
    const gr = 14 + Math.random() * 44;
    const g = rctx.createRadialGradient(gx, gy, 2, gx, gy, gr);
    g.addColorStop(0, i % 3 === 0 ? '#181818' : '#707070');
    g.addColorStop(1, 'rgba(72,72,72,0)');
    rctx.fillStyle = g;
    rctx.fillRect(gx - gr, gy - gr, gr * 2, gr * 2);
  }
  const roughnessMap = new THREE.CanvasTexture(rc);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(6, 6);
  roughnessMap.anisotropy = maxAniso;

  return { map, roughnessMap };
}

function createBulkheadTexture(maxAniso: number) {
  const [c, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = '#20262e';
  ctx.fillRect(0, 0, 512, 512);

  ctx.strokeStyle = '#11151a';
  ctx.lineWidth = 4;
  for (let x = 0; x <= 512; x += 128) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 512);
    ctx.stroke();
  }
  ctx.strokeStyle = '#141920';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, 256);
  ctx.lineTo(512, 256);
  ctx.stroke();

  ctx.fillStyle = '#33291b';
  ctx.fillRect(0, 440, 512, 14);

  ctx.fillStyle = '#343e4b';
  for (let x = 14; x < 512; x += 128) {
    for (let y = 18; y < 512; y += 64) {
      ctx.beginPath();
      ctx.arc(x, y, 2.5, 0, Math.PI * 2);
      ctx.arc(x + 100, y, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  for (let i = 0; i < 36; i++) {
    const rx = Math.random() * 512;
    const ry = Math.random() * 380;
    const rh = 30 + Math.random() * 90;
    const grad = ctx.createLinearGradient(rx, ry, rx, ry + rh);
    grad.addColorStop(0, 'rgba(92, 48, 25, 0.25)');
    grad.addColorStop(1, 'rgba(92, 48, 25, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(rx - 2, ry, 5, rh);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 1);
  tex.anisotropy = maxAniso;
  return tex;
}

function createStairTreadTexture(maxAniso: number) {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#252a30';
  ctx.fillRect(0, 0, 256, 256);

  ctx.fillStyle = '#323942';
  for (let y = 12; y < 256; y += 24) {
    ctx.fillRect(0, y, 256, 6);
  }
  ctx.fillStyle = '#996d1e';
  ctx.fillRect(0, 0, 256, 18);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 4);
  tex.anisotropy = maxAniso;
  return tex;
}

/**
 * Procedural weathered sandstone texture with irregular dark cracks and pitted erosion (hairless)
 */
function createSandstoneCrackTextures(maxAniso: number) {
  const [c, ctx] = makeCanvas(512, 512);
  const [bc, bctx] = makeCanvas(512, 512);

  // Base warm pale sandstone
  ctx.fillStyle = '#bfa074';
  ctx.fillRect(0, 0, 512, 512);

  bctx.fillStyle = '#8a8a8a';
  bctx.fillRect(0, 0, 512, 512);

  // Mineral sedimentary strata & dust mottling
  for (let i = 0; i < 420; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const rx = 8 + Math.random() * 34;
    const ry = 4 + Math.random() * 14;
    const dark = i % 3 === 0;
    ctx.fillStyle = dark ? 'rgba(92, 68, 42, 0.16)' : 'rgba(222, 198, 158, 0.14)';
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, (Math.random() - 0.5) * 0.6, 0, Math.PI * 2);
    ctx.fill();

    bctx.fillStyle = dark ? 'rgba(95,95,95,0.22)' : 'rgba(175,175,175,0.18)';
    bctx.beginPath();
    bctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    bctx.fill();
  }

  // Pitted erosion craters ("패인 마모")
  for (let i = 0; i < 160; i++) {
    const px = Math.random() * 512;
    const py = Math.random() * 512;
    const pr = 2 + Math.random() * 9;
    const g = ctx.createRadialGradient(px, py, 0.5, px, py, pr);
    g.addColorStop(0, 'rgba(54, 38, 24, 0.55)');
    g.addColorStop(0.7, 'rgba(84, 62, 40, 0.25)');
    g.addColorStop(1, 'rgba(84, 62, 40, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(px, py, pr, 0, Math.PI * 2);
    ctx.fill();

    bctx.fillStyle = 'rgba(28, 28, 28, 0.55)';
    bctx.beginPath();
    bctx.arc(px, py, pr * 0.85, 0, Math.PI * 2);
    bctx.fill();
  }

  // Irregular branching dark cracks ("불규칙한 어두운 균열")
  for (let cIdx = 0; cIdx < 26; cIdx++) {
    let cx = Math.random() * 512;
    let cy = Math.random() * 512;
    let angle = Math.random() * Math.PI * 2;
    const segs = 6 + Math.floor(Math.random() * 10);

    ctx.strokeStyle = 'rgba(34, 24, 16, 0.86)';
    ctx.lineWidth = 1.2 + Math.random() * 2.2;
    bctx.strokeStyle = '#121212';
    bctx.lineWidth = ctx.lineWidth + 0.8;

    ctx.beginPath();
    bctx.beginPath();
    ctx.moveTo(cx, cy);
    bctx.moveTo(cx, cy);

    for (let s = 0; s < segs; s++) {
      angle += (Math.random() - 0.5) * 1.15;
      const step = 10 + Math.random() * 22;
      cx += Math.cos(angle) * step;
      cy += Math.sin(angle) * step;
      ctx.lineTo(cx, cy);
      bctx.lineTo(cx, cy);
    }
    ctx.stroke();
    bctx.stroke();
  }

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = maxAniso;

  const bumpMap = new THREE.CanvasTexture(bc);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.anisotropy = maxAniso;

  return { map, bumpMap };
}

/**
 * Dusty sandstone-colored workwear coveralls & rough sackcloth textures
 */
function createWorkwearAndSackTextures(maxAniso: number) {
  // Workwear texture (dusty sand coveralls with seams and grime)
  const [wc, wctx] = makeCanvas(256, 256);
  wctx.fillStyle = '#9c8360';
  wctx.fillRect(0, 0, 256, 256);

  // Subtle fabric weave
  wctx.fillStyle = 'rgba(0,0,0,0.06)';
  for (let y = 0; y < 256; y += 4) {
    wctx.fillRect(0, y, 256, 1);
  }
  for (let x = 0; x < 256; x += 4) {
    wctx.fillRect(x, 0, 1, 256);
  }
  // Dust stains & dark grime
  for (let i = 0; i < 80; i++) {
    const gx = Math.random() * 256;
    const gy = Math.random() * 256;
    const gr = 6 + Math.random() * 26;
    const g = wctx.createRadialGradient(gx, gy, 1, gx, gy, gr);
    g.addColorStop(0, 'rgba(54, 42, 28, 0.35)');
    g.addColorStop(1, 'rgba(54, 42, 28, 0)');
    wctx.fillStyle = g;
    wctx.fillRect(gx - gr, gy - gr, gr * 2, gr * 2);
  }
  // Coverall stitch line
  wctx.strokeStyle = 'rgba(48, 36, 24, 0.5)';
  wctx.setLineDash([5, 4]);
  wctx.lineWidth = 2;
  wctx.beginPath();
  wctx.moveTo(128, 0);
  wctx.lineTo(128, 256);
  wctx.stroke();

  const workwearMap = new THREE.CanvasTexture(wc);
  workwearMap.colorSpace = THREE.SRGBColorSpace;
  workwearMap.anisotropy = maxAniso;

  // Coarse burlap sackcloth texture (no eyes, no nose, raw weave)
  const [sc, sctx] = makeCanvas(256, 256);
  sctx.fillStyle = '#ad8f65';
  sctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 3) {
    sctx.fillStyle = y % 6 === 0 ? 'rgba(62,46,28,0.22)' : 'rgba(218,194,154,0.12)';
    sctx.fillRect(0, y, 256, 2);
  }
  for (let x = 0; x < 256; x += 3) {
    sctx.fillStyle = x % 6 === 0 ? 'rgba(56,40,24,0.2)' : 'rgba(210,186,146,0.1)';
    sctx.fillRect(x, 0, 2, 256);
  }
  for (let i = 0; i < 65; i++) {
    sctx.fillStyle = 'rgba(42, 30, 18, 0.24)';
    sctx.beginPath();
    sctx.arc(Math.random() * 256, Math.random() * 256, 3 + Math.random() * 14, 0, Math.PI * 2);
    sctx.fill();
  }

  const sackMap = new THREE.CanvasTexture(sc);
  sackMap.colorSpace = THREE.SRGBColorSpace;
  sackMap.anisotropy = maxAniso;

  return { workwearMap, sackMap };
}

export function createSignTexture(
  title: string,
  subtitle: string,
  accent: 'amber' | 'red' | 'green' | 'steel' = 'amber',
  maxAniso = 4
): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 192);
  ctx.fillStyle = '#0c1015';
  ctx.fillRect(0, 0, 512, 192);

  const colorMap = {
    amber: '#f59e0b',
    red: '#ef4444',
    green: '#22c55e',
    steel: '#94a3b8',
  };
  const col = colorMap[accent];

  ctx.strokeStyle = col;
  ctx.lineWidth = 6;
  ctx.strokeRect(8, 8, 496, 176);

  ctx.fillStyle = col;
  ctx.fillRect(20, 20, 12, 152);

  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 46px "Noto Sans KR", sans-serif';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 48, 72);

  ctx.fillStyle = col;
  ctx.font = '600 26px "Noto Sans KR", sans-serif';
  ctx.fillText(subtitle, 48, 134);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

export function createMaterialLibrary(renderer: THREE.WebGLRenderer): MaterialLibrary {
  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  const textures: THREE.Texture[] = [];

  const marble = createMarbleDeckTextures(maxAniso);
  const bulkheadTex = createBulkheadTexture(maxAniso);
  const stairTex = createStairTreadTexture(maxAniso);
  const sandstone = createSandstoneCrackTextures(maxAniso);
  const cloth = createWorkwearAndSackTextures(maxAniso);
  textures.push(
    marble.map,
    marble.roughnessMap,
    bulkheadTex,
    stairTex,
    sandstone.map,
    sandstone.bumpMap,
    cloth.workwearMap,
    cloth.sackMap
  );

  const lobbyFloor = new THREE.MeshPhysicalMaterial({
    map: marble.map,
    roughnessMap: marble.roughnessMap,
    roughness: 0.34,
    metalness: 0.18,
    clearcoat: 0.78,
    clearcoatRoughness: 0.22,
  });

  const corridorFloor = new THREE.MeshPhysicalMaterial({
    map: marble.map,
    roughnessMap: marble.roughnessMap,
    color: 0x9aa4b2,
    roughness: 0.42,
    metalness: 0.28,
    clearcoat: 0.55,
    clearcoatRoughness: 0.28,
  });

  const stairTread = new THREE.MeshStandardMaterial({
    map: stairTex,
    roughness: 0.62,
    metalness: 0.45,
  });

  const bulkheadWall = new THREE.MeshStandardMaterial({
    map: bulkheadTex,
    roughness: 0.68,
    metalness: 0.35,
  });

  const bulkheadRib = new THREE.MeshStandardMaterial({
    color: 0x161b22,
    roughness: 0.42,
    metalness: 0.72,
  });

  const ceilingDark = new THREE.MeshStandardMaterial({
    color: 0x0d1015,
    roughness: 0.85,
    metalness: 0.25,
  });

  const brassRail = new THREE.MeshStandardMaterial({
    color: 0xb98d44,
    roughness: 0.28,
    metalness: 0.88,
  });

  const velvetSeat = new THREE.MeshStandardMaterial({
    color: 0x5c141c,
    roughness: 0.88,
    metalness: 0.05,
  });

  const tableCloth = new THREE.MeshStandardMaterial({
    color: 0x9fa3a8,
    roughness: 0.82,
    metalness: 0.04,
  });

  const darkWood = new THREE.MeshStandardMaterial({
    color: 0x3b2618,
    roughness: 0.52,
    metalness: 0.12,
  });

  const portholeGlass = new THREE.MeshPhysicalMaterial({
    color: 0x081620,
    roughness: 0.12,
    metalness: 0.1,
    clearcoat: 1.0,
    transparent: true,
    opacity: 0.82,
  });

  const emergencyRedGlow = new THREE.MeshStandardMaterial({
    color: 0x450a0a,
    emissive: 0xef4444,
    emissiveIntensity: 2.2,
    roughness: 0.3,
  });

  const emergencyAmberGlow = new THREE.MeshStandardMaterial({
    color: 0x452208,
    emissive: 0xf59e0b,
    emissiveIntensity: 1.9,
    roughness: 0.3,
  });

  const exitGreenGlow = new THREE.MeshStandardMaterial({
    color: 0x064e3b,
    emissive: 0x10b981,
    emissiveIntensity: 2.5,
    roughness: 0.25,
  });

  const exitBlockedRedGlow = new THREE.MeshStandardMaterial({
    color: 0x450a0a,
    emissive: 0xdc2626,
    emissiveIntensity: 2.0,
    roughness: 0.3,
  });

  const debrisSteel = new THREE.MeshStandardMaterial({
    color: 0x26292e,
    roughness: 0.72,
    metalness: 0.65,
  });

  const shaftGrate = new THREE.MeshStandardMaterial({
    color: 0x1d232b,
    roughness: 0.58,
    metalness: 0.72,
    wireframe: false,
  });

  // Hairless weathered sandstone with dark cracks & pitted erosion
  const spiderChitin = new THREE.MeshStandardMaterial({
    map: sandstone.map,
    bumpMap: sandstone.bumpMap,
    bumpScale: 0.08,
    color: 0xd8be98,
    roughness: 0.78,
    metalness: 0.04,
  });

  const spiderDarkJoint = new THREE.MeshStandardMaterial({
    map: sandstone.map,
    bumpMap: sandstone.bumpMap,
    bumpScale: 0.05,
    color: 0x6f573d,
    roughness: 0.62,
    metalness: 0.08,
  });

  const spiderWorkwear = new THREE.MeshStandardMaterial({
    map: cloth.workwearMap,
    roughness: 0.92,
    metalness: 0.02,
  });

  const spiderSackHead = new THREE.MeshStandardMaterial({
    map: cloth.sackMap,
    bumpMap: cloth.sackMap,
    bumpScale: 0.04,
    roughness: 0.94,
    metalness: 0.01,
  });

  const spiderMouthVoid = new THREE.MeshStandardMaterial({
    color: 0x060404,
    roughness: 0.96,
    metalness: 0.0,
  });

  const batteryBody = new THREE.MeshStandardMaterial({
    color: 0x1f2937,
    roughness: 0.35,
    metalness: 0.75,
  });

  const batteryGlow = new THREE.MeshStandardMaterial({
    color: 0x064e3b,
    emissive: 0x38bdf8,
    emissiveIntensity: 2.4,
    roughness: 0.2,
  });

  const allMaterials = [
    lobbyFloor,
    corridorFloor,
    stairTread,
    bulkheadWall,
    bulkheadRib,
    ceilingDark,
    brassRail,
    velvetSeat,
    tableCloth,
    darkWood,
    portholeGlass,
    emergencyRedGlow,
    emergencyAmberGlow,
    exitGreenGlow,
    exitBlockedRedGlow,
    debrisSteel,
    shaftGrate,
    spiderChitin,
    spiderDarkJoint,
    spiderWorkwear,
    spiderSackHead,
    spiderMouthVoid,
    batteryBody,
    batteryGlow,
  ];

  return {
    lobbyFloor,
    corridorFloor,
    stairTread,
    bulkheadWall,
    bulkheadRib,
    ceilingDark,
    brassRail,
    velvetSeat,
    tableCloth,
    darkWood,
    portholeGlass,
    emergencyRedGlow,
    emergencyAmberGlow,
    exitGreenGlow,
    exitBlockedRedGlow,
    debrisSteel,
    shaftGrate,
    spiderChitin,
    spiderDarkJoint,
    spiderWorkwear,
    spiderSackHead,
    spiderMouthVoid,
    batteryBody,
    batteryGlow,
    textures,
    dispose: () => {
      textures.forEach((t) => t.dispose());
      allMaterials.forEach((m) => m.dispose());
    },
  };
}
