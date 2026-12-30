import * as THREE from "three";
import type { EnrichedListing } from "../types/radar";
import type { DeviceQualityProfile, DiskSculptureId } from "../utils/radar3dMath";

/**
 * Procedural city/map texture rendered onto a high-DPI HTML5 2D Canvas.
 * Zero external image dependencies — guarantees 0 404s and razor-sharp radar cartography.
 */
export function createCityMapDiskTexture(size = 1024, maxAnisotropy = 4): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  const cx = size / 2;
  const cy = size / 2;
  const radius = size * 0.49;

  // Deep obsidian-emerald base gradient
  const baseGrad = ctx.createRadialGradient(cx, cy, size * 0.04, cx, cy, radius);
  baseGrad.addColorStop(0, "#102826");
  baseGrad.addColorStop(0.38, "#0B1B22");
  baseGrad.addColorStop(0.78, "#08121A");
  baseGrad.addColorStop(1, "#050A10");
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, size, size);

  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.clip();

  // Subtle green park patches across the urban map
  const parks: Array<[number, number, number, number]> = [
    [0.32, 0.28, 0.12, 0.08],
    [0.68, 0.34, 0.11, 0.09],
    [0.29, 0.66, 0.1, 0.07],
    [0.65, 0.71, 0.13, 0.08],
    [0.5, 0.5, 0.11, 0.11],
  ];
  for (const [px, py, rx, ry] of parks) {
    const g = ctx.createRadialGradient(px * size, py * size, 2, px * size, py * size, rx * size);
    g.addColorStop(0, "rgba(16, 185, 129, 0.22)");
    g.addColorStop(1, "rgba(16, 185, 129, 0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(px * size, py * size, rx * size, ry * size, 0.4, 0, Math.PI * 2);
    ctx.fill();
  }

  // Stylized urban river winding across the map
  ctx.beginPath();
  ctx.moveTo(size * 0.05, size * 0.66);
  ctx.bezierCurveTo(size * 0.28, size * 0.58, size * 0.42, size * 0.74, size * 0.62, size * 0.58);
  ctx.bezierCurveTo(size * 0.76, size * 0.48, size * 0.85, size * 0.36, size * 0.96, size * 0.38);
  ctx.strokeStyle = "rgba(14, 116, 144, 0.38)";
  ctx.lineWidth = size * 0.036;
  ctx.lineCap = "round";
  ctx.stroke();

  ctx.strokeStyle = "rgba(56, 189, 248, 0.22)";
  ctx.lineWidth = size * 0.012;
  ctx.stroke();

  // Secondary city street grid blocks
  ctx.strokeStyle = "rgba(148, 163, 184, 0.12)";
  ctx.lineWidth = Math.max(1, size * 0.002);
  const step = size / 16;
  for (let i = 1; i < 16; i++) {
    const pos = i * step;
    ctx.beginPath();
    ctx.moveTo(pos, 0);
    ctx.lineTo(pos, size);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, pos);
    ctx.lineTo(size, pos);
    ctx.stroke();
  }

  // Subtle filled city blocks for authentic cartographic depth
  ctx.fillStyle = "rgba(30, 41, 59, 0.42)";
  for (let gx = 2; gx < 14; gx++) {
    for (let gy = 2; gy < 14; gy++) {
      const dx = (gx + 0.5) * step - cx;
      const dy = (gy + 0.5) * step - cy;
      const d = Math.hypot(dx, dy);
      if (d > radius * 0.86 || d < radius * 0.16) continue;
      if ((gx * 7 + gy * 13) % 3 === 0) continue;
      ctx.fillRect(gx * step + 5, gy * step + 5, step - 10, step - 10);
    }
  }

  // Major golden & emerald radial arterial avenues
  ctx.strokeStyle = "rgba(212, 175, 55, 0.26)";
  ctx.lineWidth = Math.max(2, size * 0.0045);
  for (let deg = 0; deg < 360; deg += 45) {
    const rad = (deg * Math.PI) / 180;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(rad) * radius * 0.14, cy + Math.sin(rad) * radius * 0.14);
    ctx.lineTo(cx + Math.cos(rad) * radius * 0.96, cy + Math.sin(rad) * radius * 0.96);
    ctx.stroke();
  }

  // Ring road highway
  ctx.beginPath();
  ctx.arc(cx, cy, radius * 0.58, 0, Math.PI * 2);
  ctx.strokeStyle = "rgba(243, 201, 105, 0.3)";
  ctx.lineWidth = Math.max(2, size * 0.005);
  ctx.stroke();

  // Concentric radar distance rings
  const rings = [0.22, 0.42, 0.64, 0.82, 0.95];
  rings.forEach((ratio, idx) => {
    ctx.beginPath();
    ctx.arc(cx, cy, radius * ratio, 0, Math.PI * 2);
    ctx.strokeStyle =
      idx === 2 || idx === 4 ? "rgba(212, 175, 55, 0.42)" : "rgba(16, 232, 138, 0.32)";
    ctx.lineWidth = idx === 4 ? size * 0.004 : size * 0.0022;
    ctx.setLineDash(idx === 1 || idx === 3 ? [8, 8] : []);
    ctx.stroke();
  });
  ctx.setLineDash([]);

  // Outer compass tick marks & degree / cardinal indicators
  for (let deg = 0; deg < 360; deg += 15) {
    const rad = ((deg - 90) * Math.PI) / 180;
    const isMajor = deg % 90 === 0;
    const isMid = deg % 45 === 0;
    const r0 = radius * (isMajor ? 0.9 : isMid ? 0.92 : 0.945);
    const r1 = radius * 0.985;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(rad) * r0, cy + Math.sin(rad) * r0);
    ctx.lineTo(cx + Math.cos(rad) * r1, cy + Math.sin(rad) * r1);
    ctx.strokeStyle = isMajor ? "#F3C969" : "rgba(16, 232, 138, 0.55)";
    ctx.lineWidth = isMajor ? size * 0.004 : size * 0.002;
    ctx.stroke();
  }

  // Cardinal letters N / L / S / O subtly printed near the edge
  ctx.font = `700 ${Math.round(size * 0.026)}px ui-monospace, SFMono-Regular, monospace`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#F3C969";
  ctx.fillText("N", cx, cy - radius * 0.855);
  ctx.fillText("S", cx, cy + radius * 0.855);
  ctx.fillText("L", cx + radius * 0.855, cy);
  ctx.fillText("O", cx - radius * 0.855, cy);

  // Center PVSR radar hub emblem
  const hubGrad = ctx.createRadialGradient(cx, cy, 4, cx, cy, radius * 0.16);
  hubGrad.addColorStop(0, "rgba(16, 232, 138, 0.36)");
  hubGrad.addColorStop(0.6, "rgba(7, 25, 22, 0.92)");
  hubGrad.addColorStop(1, "rgba(7, 13, 21, 0.95)");
  ctx.fillStyle = hubGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, radius * 0.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "rgba(212, 175, 55, 0.75)";
  ctx.lineWidth = size * 0.0035;
  ctx.stroke();

  ctx.fillStyle = "#F3C969";
  ctx.font = `800 ${Math.round(size * 0.032)}px system-ui, sans-serif`;
  ctx.fillText("PVSR", cx, cy - size * 0.012);
  ctx.fillStyle = "#10E88A";
  ctx.font = `700 ${Math.round(size * 0.016)}px ui-monospace, monospace`;
  ctx.fillText("RADAR 3D", cx, cy + size * 0.02);

  ctx.restore();

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = Math.min(8, maxAnisotropy);
  texture.needsUpdate = true;
  return texture;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 4, size / 2, size / 2, size / 2);
  grad.addColorStop(0, "rgba(0, 0, 0, 0.65)");
  grad.addColorStop(0.55, "rgba(0, 0, 0, 0.25)");
  grad.addColorStop(1, "rgba(0, 0, 0, 0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

export function createScreenTexture(accentHex: string, kind: "phone" | "laptop" | "watch"): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = kind === "phone" ? 420 : 256;
  const ctx = canvas.getContext("2d")!;
  const w = canvas.width;
  const h = canvas.height;

  const bg = ctx.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, "#051916");
  bg.addColorStop(1, "#0B1320");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  if (kind === "watch") {
    const cx = w / 2;
    const cy = h / 2;
    ctx.strokeStyle = "#F3C969";
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(cx, cy, w * 0.42, 0, Math.PI * 2);
    ctx.stroke();

    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * w * 0.31, cy + Math.sin(a) * w * 0.31);
      ctx.lineTo(cx + Math.cos(a) * w * 0.38, cy + Math.sin(a) * w * 0.38);
      ctx.strokeStyle = i % 3 === 0 ? "#10E88A" : "#CBD5E1";
      ctx.lineWidth = i % 3 === 0 ? 5 : 2.5;
      ctx.stroke();
    }
    // Watch hands
    ctx.strokeStyle = "#FFFFFF";
    ctx.lineWidth = 7;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + 42, cy - 52);
    ctx.stroke();

    ctx.strokeStyle = "#10E88A";
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx - 56, cy - 18);
    ctx.stroke();

    ctx.fillStyle = "#F3C969";
    ctx.beginPath();
    ctx.arc(cx, cy, 9, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Mini radar UI + price chart on phone / laptop display
    ctx.strokeStyle = accentHex;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(w * 0.5, h * 0.38, Math.min(w, h) * 0.22, 0, Math.PI * 2);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(w * 0.16, h * 0.78);
    ctx.lineTo(w * 0.36, h * 0.66);
    ctx.lineTo(w * 0.56, h * 0.72);
    ctx.lineTo(w * 0.84, h * 0.56);
    ctx.strokeStyle = "#10E88A";
    ctx.lineWidth = 7;
    ctx.lineCap = "round";
    ctx.stroke();

    ctx.fillStyle = "#F3C969";
    ctx.fillRect(w * 0.16, h * 0.1, w * 0.42, h * 0.045);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createPlaqueSprite(label: string, active: boolean): THREE.Sprite {
  const canvas = document.createElement("canvas");
  canvas.width = 320;
  canvas.height = 92;
  const ctx = canvas.getContext("2d")!;

  const r = 18;
  const pad = 8;
  const w = canvas.width - pad * 2;
  const h = canvas.height - pad * 2;

  ctx.beginPath();
  ctx.roundRect(pad, pad, w, h, r);
  ctx.fillStyle = active ? "rgba(6, 30, 22, 0.95)" : "rgba(8, 13, 22, 0.92)";
  ctx.fill();
  ctx.lineWidth = active ? 5 : 3.5;
  ctx.strokeStyle = active ? "#10E88A" : "#D4AF37";
  ctx.stroke();

  ctx.font = "700 32px system-ui, -apple-system, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = active ? "#10E88A" : "#F3C969";
  ctx.fillText(label, canvas.width / 2, canvas.height / 2 + 1);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;

  const mat = new THREE.SpriteMaterial({
    map: tex,
    transparent: true,
    depthTest: false,
    depthWrite: false,
  });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(1.42, 0.41, 1);
  sprite.renderOrder = 25;
  return sprite;
}

export function createNumberedPinSprite(
  indexNumber: number,
  colorHex: string,
  isLocked: boolean,
): THREE.Sprite {
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext("2d")!;
  const cx = 64;
  const cy = 64;

  // Outer glow ring when locked
  if (isLocked) {
    ctx.beginPath();
    ctx.arc(cx, cy, 56, 0, Math.PI * 2);
    ctx.strokeStyle = "#F3C969";
    ctx.lineWidth = 7;
    ctx.stroke();
  }

  ctx.beginPath();
  ctx.arc(cx, cy, 42, 0, Math.PI * 2);
  ctx.fillStyle = colorHex;
  ctx.fill();
  ctx.lineWidth = 6;
  ctx.strokeStyle = "#06090F";
  ctx.stroke();

  ctx.font = "800 44px ui-monospace, SFMono-Regular, monospace";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = colorHex === "#EF4444" ? "#FFFFFF" : "#04110B";
  ctx.fillText(String(indexNumber), cx, cy + 2);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;

  const mat = new THREE.SpriteMaterial({
    map: tex,
    transparent: true,
    depthTest: false,
    depthWrite: false,
  });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(isLocked ? 0.62 : 0.5, isLocked ? 0.62 : 0.5, 1);
  sprite.renderOrder = 30;
  return sprite;
}

function roundedRectShape(w: number, h: number, r: number): THREE.Shape {
  const s = new THREE.Shape();
  const x = -w / 2;
  const y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r);
  s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h);
  s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r);
  s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

function markCastShadow(group: THREE.Object3D) {
  group.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.castShadow = true;
      obj.receiveShadow = true;
    }
  });
}

function createBeveledPanelGeo(
  w: number,
  h: number,
  depth: number,
  radius: number,
  bevel = 0.018,
  bevelSegments = 3,
): THREE.ExtrudeGeometry {
  const geo = new THREE.ExtrudeGeometry(roundedRectShape(w, h, Math.min(radius, w * 0.45, h * 0.45)), {
    depth,
    bevelEnabled: true,
    bevelSize: bevel,
    bevelThickness: bevel,
    bevelSegments,
    curveSegments: 10,
  });
  geo.center();
  return geo;
}

/**
 * Builds the 8 distinct, hand-sculpted upright 3D category models (7–14 parts each,
 * smooth beveled profiles, bottom-center pivoted at y = 0, varied PBR clearcoat/metal/matte materials).
 */
export function buildCategorySculpture3D(
  id: DiskSculptureId,
  accentHex: string,
): THREE.Group {
  const root = new THREE.Group();
  const goldMat = new THREE.MeshPhysicalMaterial({
    color: 0xc9a038,
    metalness: 0.84,
    roughness: 0.28,
    clearcoat: 0.22,
  });
  const titaniumMat = new THREE.MeshPhysicalMaterial({
    color: 0x243245,
    metalness: 0.76,
    roughness: 0.32,
    clearcoat: 0.2,
  });
  const darkMetalMat = new THREE.MeshStandardMaterial({
    color: 0x16202e,
    metalness: 0.72,
    roughness: 0.36,
  });
  const matteRubberMat = new THREE.MeshStandardMaterial({
    color: 0x0e1219,
    metalness: 0.05,
    roughness: 0.92,
  });
  const accentGlowMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(accentHex),
    emissive: new THREE.Color(accentHex),
    emissiveIntensity: 0.38,
    roughness: 0.3,
    metalness: 0.18,
  });

  switch (id) {
    case "celular": {
      // Sculpted rounded-chamfer brushed gold titanium outer frame
      const outerFrame = new THREE.Mesh(
        createBeveledPanelGeo(0.49, 0.92, 0.052, 0.095, 0.018, 4),
        goldMat,
      );
      outerFrame.position.set(0, 0.5, 0);
      root.add(outerFrame);

      // Matte glass obsidian back & front bezel
      const bodyCore = new THREE.Mesh(
        createBeveledPanelGeo(0.455, 0.885, 0.058, 0.085, 0.012, 3),
        titaniumMat,
      );
      bodyCore.position.set(0, 0.5, 0);
      root.add(bodyCore);

      // Rounded OLED screen with glossy clearcoat reflection
      const screenTex = createScreenTexture(accentHex, "phone");
      const screenShape = roundedRectShape(0.41, 0.82, 0.065);
      const screenGeo = new THREE.ShapeGeometry(screenShape, 10);
      // Normalize UVs cleanly to 0..1 for ShapeGeometry
      const posAttr = screenGeo.attributes.position;
      const uvs = new Float32Array(posAttr.count * 2);
      for (let i = 0; i < posAttr.count; i++) {
        uvs[i * 2] = (posAttr.getX(i) + 0.205) / 0.41;
        uvs[i * 2 + 1] = (posAttr.getY(i) + 0.41) / 0.82;
      }
      screenGeo.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
      const screen = new THREE.Mesh(
        screenGeo,
        new THREE.MeshPhysicalMaterial({
          map: screenTex,
          emissive: new THREE.Color(accentHex),
          emissiveIntensity: 0.25,
          roughness: 0.08,
          metalness: 0.1,
          clearcoat: 1.0,
        }),
      );
      screen.position.set(0, 0.5, 0.044);
      root.add(screen);

      // Dynamic Island pill on top of screen
      const island = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.014, 0.075, 4, 8),
        matteRubberMat,
      );
      island.rotation.z = Math.PI / 2;
      island.position.set(0, 0.84, 0.046);
      root.add(island);

      // Rounded rear triple-camera glass plateau + 3 stepped optical rings
      const camPlateau = new THREE.Mesh(
        createBeveledPanelGeo(0.19, 0.2, 0.022, 0.042, 0.008, 3),
        new THREE.MeshPhysicalMaterial({
          color: 0x0b1220,
          metalness: 0.7,
          roughness: 0.14,
          clearcoat: 0.9,
        }),
      );
      camPlateau.position.set(-0.095, 0.76, -0.046);
      root.add(camPlateau);

      const ringGeo = new THREE.TorusGeometry(0.032, 0.007, 8, 18);
      const lensGlassGeo = new THREE.CylinderGeometry(0.028, 0.028, 0.016, 16);
      lensGlassGeo.rotateX(Math.PI / 2);
      const lensGlassMat = new THREE.MeshPhysicalMaterial({
        color: 0x04070d,
        metalness: 0.9,
        roughness: 0.05,
        clearcoat: 1.0,
      });
      const lensOffsets: Array<[number, number]> = [
        [-0.135, 0.805],
        [-0.135, 0.715],
        [-0.055, 0.76],
      ];
      for (const [lx, ly] of lensOffsets) {
        const lens = new THREE.Mesh(lensGlassGeo, lensGlassMat);
        lens.position.set(lx, ly, -0.06);
        root.add(lens);
        const bezelRing = new THREE.Mesh(ringGeo, goldMat);
        bezelRing.position.set(lx, ly, -0.068);
        root.add(bezelRing);
      }

      // Sculpted tiered circular dock base
      const standBase = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.036, 24), darkMetalMat);
      standBase.position.set(0, 0.018, 0);
      root.add(standBase);
      const standRing = new THREE.Mesh(new THREE.TorusGeometry(0.255, 0.01, 8, 28), goldMat);
      standRing.rotation.x = Math.PI / 2;
      standRing.position.set(0, 0.036, 0);
      root.add(standRing);
      break;
    }

    case "carro": {
      // Flowing fastback coupe silhouette with curved hood, roof, and fender profile
      const carShape = new THREE.Shape();
      carShape.moveTo(-0.63, 0.16);
      carShape.quadraticCurveTo(-0.66, 0.26, -0.61, 0.35);
      carShape.quadraticCurveTo(-0.46, 0.39, -0.34, 0.42);
      carShape.quadraticCurveTo(-0.18, 0.62, 0.05, 0.61);
      carShape.quadraticCurveTo(0.28, 0.59, 0.45, 0.41);
      carShape.quadraticCurveTo(0.61, 0.39, 0.66, 0.29);
      carShape.quadraticCurveTo(0.67, 0.17, 0.62, 0.15);
      carShape.lineTo(-0.63, 0.16);

      const chassisGeo = new THREE.ExtrudeGeometry(carShape, {
        depth: 0.46,
        bevelEnabled: true,
        bevelSize: 0.045,
        bevelThickness: 0.045,
        bevelSegments: 4,
        curveSegments: 14,
      });
      chassisGeo.translate(0, 0, -0.23);

      const paintMat = new THREE.MeshPhysicalMaterial({
        color: 0x164e63,
        metalness: 0.78,
        roughness: 0.15,
        clearcoat: 1.0,
        clearcoatRoughness: 0.08,
      });
      const chassis = new THREE.Mesh(chassisGeo, paintMat);
      root.add(chassis);

      // Smooth curved tinted panoramic greenhouse canopy
      const canopyShape = new THREE.Shape();
      canopyShape.moveTo(-0.31, 0.4);
      canopyShape.quadraticCurveTo(-0.15, 0.59, 0.06, 0.585);
      canopyShape.quadraticCurveTo(0.25, 0.56, 0.39, 0.4);
      canopyShape.closePath();
      const canopyGeo = new THREE.ExtrudeGeometry(canopyShape, {
        depth: 0.48,
        bevelEnabled: true,
        bevelSize: 0.022,
        bevelThickness: 0.022,
        bevelSegments: 3,
        curveSegments: 12,
      });
      canopyGeo.translate(0, 0, -0.24);
      const glassMat = new THREE.MeshPhysicalMaterial({
        color: 0x07131f,
        metalness: 0.92,
        roughness: 0.06,
        clearcoat: 1.0,
      });
      root.add(new THREE.Mesh(canopyGeo, glassMat));

      // 4 sculpted low-profile tires with deep-dish metallic gold alloy rims
      const tireGeo = new THREE.TorusGeometry(0.135, 0.045, 10, 22);
      const rimGeo = new THREE.CylinderGeometry(0.105, 0.105, 0.07, 16);
      rimGeo.rotateX(Math.PI / 2);
      const centerCapGeo = new THREE.CylinderGeometry(0.036, 0.036, 0.085, 12);
      centerCapGeo.rotateX(Math.PI / 2);
      const wheelCoords: Array<[number, number]> = [
        [-0.38, 0.27],
        [-0.38, -0.27],
        [0.39, 0.27],
        [0.39, -0.27],
      ];
      for (const [wx, wz] of wheelCoords) {
        const tire = new THREE.Mesh(tireGeo, matteRubberMat);
        tire.position.set(wx, 0.165, wz);
        root.add(tire);
        const rim = new THREE.Mesh(rimGeo, goldMat);
        rim.position.set(wx, 0.165, wz);
        root.add(rim);
        const cap = new THREE.Mesh(centerCapGeo, darkMetalMat);
        cap.position.set(wx, 0.165, wz);
        root.add(cap);
      }

      // Sleek curved LED headlight bar & sculpted taillight strip
      const headMat = new THREE.MeshStandardMaterial({
        color: 0xf6df9c,
        emissive: 0xe5be5c,
        emissiveIntensity: 0.65,
      });
      for (const hz of [-0.15, 0.15]) {
        const light = new THREE.Mesh(new THREE.CapsuleGeometry(0.022, 0.08, 4, 8), headMat);
        light.rotation.x = Math.PI / 2;
        light.position.set(0.665, 0.26, hz);
        root.add(light);
      }
      const tailBar = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.018, 0.38, 4, 8),
        new THREE.MeshStandardMaterial({ color: 0xdc2626, emissive: 0xef4444, emissiveIntensity: 0.65 }),
      );
      tailBar.rotation.x = Math.PI / 2;
      tailBar.position.set(-0.655, 0.295, 0);
      root.add(tailBar);

      // Swept aerodynamic ducktail spoiler
      const spoiler = new THREE.Mesh(
        createBeveledPanelGeo(0.11, 0.026, 0.48, 0.012, 0.008, 2),
        goldMat,
      );
      spoiler.rotation.z = 0.22;
      spoiler.position.set(-0.56, 0.415, 0);
      root.add(spoiler);
      break;
    }

    case "moto": {
      // Sculpted sportbike tires + golden alloy hubs
      const tireGeo = new THREE.TorusGeometry(0.195, 0.062, 12, 26);
      const rimRingGeo = new THREE.TorusGeometry(0.145, 0.014, 8, 22);
      const hubGeo = new THREE.CylinderGeometry(0.055, 0.055, 0.085, 14);
      hubGeo.rotateX(Math.PI / 2);

      for (const mx of [-0.4, 0.42]) {
        const tire = new THREE.Mesh(tireGeo, matteRubberMat);
        tire.position.set(mx, 0.255, 0);
        root.add(tire);
        const rimRing = new THREE.Mesh(rimRingGeo, goldMat);
        rimRing.position.set(mx, 0.255, 0);
        root.add(rimRing);
        const hub = new THREE.Mesh(hubGeo, darkMetalMat);
        hub.position.set(mx, 0.255, 0);
        root.add(hub);
      }

      // Tubular trellis chassis frame (curved TubeGeometry)
      const frameCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.38, 0.26, 0),
        new THREE.Vector3(-0.14, 0.46, 0),
        new THREE.Vector3(0.24, 0.56, 0),
        new THREE.Vector3(0.14, 0.3, 0),
        new THREE.Vector3(-0.12, 0.28, 0),
      ]);
      const frameTube = new THREE.Mesh(new THREE.TubeGeometry(frameCurve, 22, 0.024, 8, false), goldMat);
      root.add(frameTube);

      // Sculpted twin-cylinder engine core (rounded cylinders, not a box)
      for (const ez of [-0.045, 0.045]) {
        const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.095, 0.22, 14), titaniumMat);
        cyl.rotation.z = -0.25;
        cyl.position.set(0.02, 0.34, ez);
        root.add(cyl);
      }

      // Metallic contoured sport fuel tank + sculpted front fairing
      const tankMat = new THREE.MeshPhysicalMaterial({
        color: 0x0284c7,
        metalness: 0.72,
        roughness: 0.16,
        clearcoat: 0.95,
      });
      const tankShape = new THREE.Shape();
      tankShape.moveTo(-0.16, 0.48);
      tankShape.quadraticCurveTo(0.04, 0.68, 0.25, 0.62);
      tankShape.quadraticCurveTo(0.32, 0.54, 0.22, 0.45);
      tankShape.quadraticCurveTo(0.02, 0.44, -0.16, 0.48);
      const tankGeo = new THREE.ExtrudeGeometry(tankShape, {
        depth: 0.18,
        bevelEnabled: true,
        bevelSize: 0.032,
        bevelThickness: 0.032,
        bevelSegments: 4,
        curveSegments: 12,
      });
      tankGeo.translate(0, 0, -0.09);
      root.add(new THREE.Mesh(tankGeo, tankMat));

      // Contoured ergonomic leather saddle + upswept sport tail
      const seat = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.075, 0.26, 6, 12),
        matteRubberMat,
      );
      seat.rotation.z = Math.PI / 2 + 0.18;
      seat.scale.set(0.65, 1, 1.15);
      seat.position.set(-0.24, 0.53, 0);
      root.add(seat);

      const tailFairing = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.26, 12), tankMat);
      tailFairing.rotation.z = Math.PI / 2 + 0.34;
      tailFairing.position.set(-0.46, 0.6, 0);
      root.add(tailFairing);

      // Inverted golden telescopic front forks
      const forkGeo = new THREE.CylinderGeometry(0.024, 0.02, 0.54, 12);
      for (const fz of [-0.068, 0.068]) {
        const fork = new THREE.Mesh(forkGeo, goldMat);
        fork.rotation.z = 0.4;
        fork.position.set(0.31, 0.48, fz);
        root.add(fork);
      }

      // Swept handlebars + translucent smoked windscreen + round LED lamp
      const barCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0.2, 0.72, -0.22),
        new THREE.Vector3(0.24, 0.74, 0),
        new THREE.Vector3(0.2, 0.72, 0.22),
      ]);
      root.add(new THREE.Mesh(new THREE.TubeGeometry(barCurve, 12, 0.017, 8, false), darkMetalMat));

      const headlight = new THREE.Mesh(
        new THREE.SphereGeometry(0.072, 16, 12),
        new THREE.MeshStandardMaterial({ color: 0xbae6fd, emissive: 0x38bdf8, emissiveIntensity: 0.68 }),
      );
      headlight.position.set(0.38, 0.62, 0);
      root.add(headlight);

      // Curved brushed-gold exhaust pipe
      const exhaustCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0.06, 0.24, 0.11),
        new THREE.Vector3(-0.14, 0.23, 0.13),
        new THREE.Vector3(-0.44, 0.34, 0.14),
      ]);
      root.add(new THREE.Mesh(new THREE.TubeGeometry(exhaustCurve, 14, 0.03, 10, false), goldMat));
      break;
    }

    case "notebook": {
      const aluMat = new THREE.MeshPhysicalMaterial({
        color: 0xaab8c8,
        metalness: 0.8,
        roughness: 0.32,
        clearcoat: 0.16,
      });

      // Machined unibody rounded aluminum deck
      const baseGeo = createBeveledPanelGeo(0.86, 0.56, 0.034, 0.055, 0.012, 3);
      baseGeo.rotateX(Math.PI / 2);
      const base = new THREE.Mesh(baseGeo, aluMat);
      base.position.set(0, 0.032, 0.04);
      root.add(base);

      // Recessed matte keyboard island + rounded glass trackpad
      const kbGeo = createBeveledPanelGeo(0.72, 0.27, 0.008, 0.025, 0.004, 2);
      kbGeo.rotateX(Math.PI / 2);
      const kb = new THREE.Mesh(kbGeo, matteRubberMat);
      kb.position.set(0, 0.056, -0.02);
      root.add(kb);

      const tpGeo = createBeveledPanelGeo(0.24, 0.14, 0.006, 0.02, 0.003, 2);
      tpGeo.rotateX(Math.PI / 2);
      const trackpad = new THREE.Mesh(tpGeo, titaniumMat);
      trackpad.position.set(0, 0.056, 0.205);
      root.add(trackpad);

      // Precision golden cylindrical hinge
      const hinge = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.62, 16), goldMat);
      hinge.rotation.z = Math.PI / 2;
      hinge.position.set(0, 0.068, -0.235);
      root.add(hinge);

      // Rounded ultra-thin display lid angled open
      const lidPivot = new THREE.Group();
      lidPivot.position.set(0, 0.068, -0.235);
      lidPivot.rotation.x = -0.28;

      const lidShell = new THREE.Mesh(
        createBeveledPanelGeo(0.86, 0.56, 0.018, 0.055, 0.01, 3),
        aluMat,
      );
      lidShell.position.set(0, 0.285, 0);
      lidPivot.add(lidShell);

      const lidBezel = new THREE.Mesh(
        createBeveledPanelGeo(0.82, 0.52, 0.008, 0.04, 0.004, 2),
        matteRubberMat,
      );
      lidBezel.position.set(0, 0.285, 0.014);
      lidPivot.add(lidBezel);

      const screenTex = createScreenTexture(accentHex, "laptop");
      const display = new THREE.Mesh(
        new THREE.PlaneGeometry(0.75, 0.45),
        new THREE.MeshPhysicalMaterial({
          map: screenTex,
          emissive: new THREE.Color(accentHex),
          emissiveIntensity: 0.34,
          roughness: 0.08,
          clearcoat: 0.9,
        }),
      );
      display.position.set(0, 0.285, 0.022);
      lidPivot.add(display);

      // Golden emblem disc on lid rear
      const rearBadge = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.008, 18), goldMat);
      rearBadge.rotation.x = Math.PI / 2;
      rearBadge.position.set(0, 0.29, -0.02);
      lidPivot.add(rearBadge);

      root.add(lidPivot);
      break;
    }

    case "relogio": {
      // Stepped luxury velvet-and-gold pedestal
      const standBase = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.29, 0.05, 28), darkMetalMat);
      standBase.position.set(0, 0.025, 0);
      root.add(standBase);
      const standTrim = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.01, 8, 28), goldMat);
      standTrim.rotation.x = Math.PI / 2;
      standTrim.position.set(0, 0.05, 0);
      root.add(standTrim);

      // Curved leather/fluoroelastomer strap loop
      const strap = new THREE.Mesh(
        new THREE.TorusGeometry(0.275, 0.054, 14, 30),
        new THREE.MeshStandardMaterial({ color: 0x1a2232, roughness: 0.82, metalness: 0.08 }),
      );
      strap.scale.set(0.62, 1.06, 1.3);
      strap.rotation.y = Math.PI / 2;
      strap.position.set(0, 0.36, -0.05);
      root.add(strap);

      // Sculpted brushed-gold horology case + double stepped bezel
      const caseMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.265, 0.25, 0.12, 32), goldMat);
      caseMesh.rotation.x = Math.PI / 2;
      caseMesh.position.set(0, 0.44, 0.14);
      root.add(caseMesh);

      const bezel = new THREE.Mesh(new THREE.TorusGeometry(0.242, 0.03, 12, 32), goldMat);
      bezel.position.set(0, 0.44, 0.2);
      root.add(bezel);

      // Crisp dial + subtle domed crystal sheen
      const watchTex = createScreenTexture("#F3C969", "watch");
      const dial = new THREE.Mesh(
        new THREE.CircleGeometry(0.222, 32),
        new THREE.MeshPhysicalMaterial({
          map: watchTex,
          emissive: 0x10e88a,
          emissiveIntensity: 0.16,
          roughness: 0.06,
          clearcoat: 1.0,
        }),
      );
      dial.position.set(0, 0.44, 0.208);
      root.add(dial);

      // Knurled winding crown + emerald chrono pusher
      const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.075, 16), goldMat);
      crown.rotation.z = Math.PI / 2;
      crown.position.set(0.285, 0.44, 0.14);
      root.add(crown);

      const pusher = new THREE.Mesh(new THREE.CapsuleGeometry(0.02, 0.035, 4, 8), accentGlowMat);
      pusher.rotation.z = Math.PI / 2;
      pusher.position.set(0.265, 0.56, 0.14);
      root.add(pusher);
      break;
    }

    case "tenis": {
      // Sculpted ergonomic sneaker midsole with curved toe spring
      const soleShape = new THREE.Shape();
      soleShape.moveTo(-0.5, 0.01);
      soleShape.lineTo(0.45, 0.0);
      soleShape.quadraticCurveTo(0.64, 0.02, 0.63, 0.145);
      soleShape.quadraticCurveTo(0.46, 0.165, 0.26, 0.165);
      soleShape.lineTo(-0.48, 0.19);
      soleShape.quadraticCurveTo(-0.57, 0.12, -0.5, 0.01);

      const soleGeo = new THREE.ExtrudeGeometry(soleShape, {
        depth: 0.33,
        bevelEnabled: true,
        bevelSize: 0.032,
        bevelThickness: 0.032,
        bevelSegments: 4,
        curveSegments: 14,
      });
      soleGeo.translate(0, 0.025, -0.165);
      const sole = new THREE.Mesh(
        soleGeo,
        new THREE.MeshStandardMaterial({ color: 0xc2cddb, roughness: 0.68, metalness: 0.04 }),
      );
      root.add(sole);

      // Translucent emerald air-cushion pod in heel midsole
      const airPod = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.04, 0.14, 6, 10),
        accentGlowMat,
      );
      airPod.rotation.z = Math.PI / 2;
      airPod.position.set(-0.28, 0.1, 0);
      airPod.scale.set(1, 1, 2.2);
      root.add(airPod);

      // Contoured sneaker knit/leather upper
      const upperShape = new THREE.Shape();
      upperShape.moveTo(-0.46, 0.16);
      upperShape.lineTo(0.51, 0.135);
      upperShape.quadraticCurveTo(0.59, 0.26, 0.37, 0.31);
      upperShape.quadraticCurveTo(0.18, 0.39, 0.06, 0.47);
      upperShape.quadraticCurveTo(-0.04, 0.55, -0.16, 0.52);
      upperShape.lineTo(-0.42, 0.5);
      upperShape.quadraticCurveTo(-0.53, 0.35, -0.46, 0.16);

      const upperGeo = new THREE.ExtrudeGeometry(upperShape, {
        depth: 0.28,
        bevelEnabled: true,
        bevelSize: 0.04,
        bevelThickness: 0.04,
        bevelSegments: 4,
        curveSegments: 14,
      });
      upperGeo.translate(0, 0, -0.14);
      const upper = new THREE.Mesh(
        upperGeo,
        new THREE.MeshPhysicalMaterial({ color: 0xea580c, roughness: 0.52, metalness: 0.12, clearcoat: 0.2 }),
      );
      root.add(upper);

      // Plush padded ankle collar + curved tongue
      const collar = new THREE.Mesh(new THREE.TorusGeometry(0.145, 0.055, 10, 20), matteRubberMat);
      collar.rotation.x = Math.PI / 2;
      collar.scale.set(1.15, 0.92, 1);
      collar.position.set(-0.24, 0.51, 0);
      root.add(collar);

      const tongue = new THREE.Mesh(
        createBeveledPanelGeo(0.11, 0.22, 0.18, 0.04, 0.016, 3),
        goldMat,
      );
      tongue.rotation.z = -0.48;
      tongue.position.set(0.02, 0.47, 0);
      root.add(tongue);

      // 4 rounded tubular shoelaces
      const laceMat = new THREE.MeshStandardMaterial({ color: 0xd2dce8, roughness: 0.88 });
      for (let i = 0; i < 4; i++) {
        const lace = new THREE.Mesh(new THREE.CapsuleGeometry(0.016, 0.24, 4, 8), laceMat);
        lace.rotation.x = Math.PI / 2;
        lace.position.set(0.08 + i * 0.088, 0.41 - i * 0.044, 0);
        root.add(lace);
      }

      // Swept metallic gold swoosh/side contour on both flanks
      for (const side of [-1, 1]) {
        const swoop = new THREE.CatmullRomCurve3([
          new THREE.Vector3(-0.34, 0.34, side * 0.188),
          new THREE.Vector3(-0.04, 0.26, side * 0.194),
          new THREE.Vector3(0.24, 0.29, side * 0.185),
        ]);
        root.add(new THREE.Mesh(new THREE.TubeGeometry(swoop, 12, 0.022, 8, false), goldMat));
      }
      break;
    }

    case "sofa": {
      const velvetMat = new THREE.MeshStandardMaterial({
        color: 0x3b2f63,
        roughness: 0.86,
        metalness: 0.05,
      });
      const cushionMat = new THREE.MeshStandardMaterial({
        color: 0x4f4082,
        roughness: 0.8,
        metalness: 0.06,
      });

      // 4 tapered brushed-gold mid-century legs flush at y = 0
      const legGeo = new THREE.CylinderGeometry(0.026, 0.017, 0.145, 12);
      const legCoords: Array<[number, number]> = [
        [-0.49, 0.21],
        [0.49, 0.21],
        [-0.49, -0.21],
        [0.49, -0.21],
      ];
      for (const [lx, lz] of legCoords) {
        const leg = new THREE.Mesh(legGeo, goldMat);
        leg.position.set(lx, 0.072, lz);
        root.add(leg);
      }

      // Rounded upholstered base platform
      const baseDeckGeo = createBeveledPanelGeo(1.08, 0.52, 0.09, 0.08, 0.024, 3);
      baseDeckGeo.rotateX(Math.PI / 2);
      const baseDeck = new THREE.Mesh(baseDeckGeo, velvetMat);
      baseDeck.position.set(0, 0.195, 0);
      root.add(baseDeck);

      // 3 plump rounded seat cushions (beveled ExtrudeGeometry)
      for (const cx of [-0.31, 0, 0.31]) {
        const seatGeo = createBeveledPanelGeo(0.28, 0.42, 0.085, 0.065, 0.03, 4);
        seatGeo.rotateX(Math.PI / 2);
        const seat = new THREE.Mesh(seatGeo, cushionMat);
        seat.position.set(cx, 0.31, 0.04);
        root.add(seat);
      }

      // Contoured rounded backrest + 3 plush back cushions
      const backFrame = new THREE.Mesh(
        createBeveledPanelGeo(1.08, 0.38, 0.1, 0.08, 0.028, 3),
        velvetMat,
      );
      backFrame.rotation.x = -0.14;
      backFrame.position.set(0, 0.47, -0.22);
      root.add(backFrame);

      for (const bx of [-0.31, 0, 0.31]) {
        const backCushion = new THREE.Mesh(
          createBeveledPanelGeo(0.27, 0.28, 0.065, 0.06, 0.026, 3),
          cushionMat,
        );
        backCushion.rotation.x = -0.12;
        backCushion.position.set(bx, 0.47, -0.145);
        root.add(backCushion);
      }

      // Rolled plush armrests
      for (const ax of [-0.535, 0.535]) {
        const armBase = new THREE.Mesh(
          createBeveledPanelGeo(0.12, 0.3, 0.52, 0.045, 0.024, 3),
          velvetMat,
        );
        armBase.position.set(ax, 0.37, 0);
        root.add(armBase);
        const armRoll = new THREE.Mesh(new THREE.CapsuleGeometry(0.068, 0.44, 6, 12), cushionMat);
        armRoll.rotation.x = Math.PI / 2;
        armRoll.position.set(ax, 0.53, 0);
        root.add(armRoll);
      }

      // 2 plump rounded golden & emerald accent throw pillows
      const pillowGeo = createBeveledPanelGeo(0.145, 0.145, 0.04, 0.045, 0.022, 3);
      const p1 = new THREE.Mesh(pillowGeo, goldMat);
      p1.rotation.set(-0.22, 0.38, 0.16);
      p1.position.set(-0.36, 0.44, -0.04);
      root.add(p1);

      const p2 = new THREE.Mesh(pillowGeo, accentGlowMat);
      p2.rotation.set(-0.22, -0.38, -0.16);
      p2.position.set(0.36, 0.44, -0.04);
      root.add(p2);
      break;
    }

    case "console": {
      const shellWhiteMat = new THREE.MeshPhysicalMaterial({
        color: 0xc3cfdd,
        roughness: 0.36,
        metalness: 0.12,
        clearcoat: 0.22,
      });
      const glossyCoreMat = new THREE.MeshPhysicalMaterial({
        color: 0x090e18,
        roughness: 0.16,
        metalness: 0.55,
        clearcoat: 0.72,
      });

      // Stepped metallic display stand
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.27, 0.042, 26), darkMetalMat);
      base.position.set(0, 0.021, -0.08);
      root.add(base);

      // Smooth rounded glossy obsidian center core
      const core = new THREE.Mesh(
        createBeveledPanelGeo(0.145, 0.78, 0.32, 0.045, 0.018, 3),
        glossyCoreMat,
      );
      core.position.set(0, 0.44, -0.08);
      root.add(core);

      // Iconic curved flared side wings (sculpted bezier ExtrudeGeometry)
      const wingProfile = new THREE.Shape();
      wingProfile.moveTo(-0.19, 0.04);
      wingProfile.quadraticCurveTo(-0.16, 0.46, -0.22, 0.88);
      wingProfile.quadraticCurveTo(0.0, 0.92, 0.21, 0.86);
      wingProfile.quadraticCurveTo(0.17, 0.44, 0.19, 0.04);
      wingProfile.closePath();
      const wingGeo = new THREE.ExtrudeGeometry(wingProfile, {
        depth: 0.028,
        bevelEnabled: true,
        bevelSize: 0.012,
        bevelThickness: 0.012,
        bevelSegments: 3,
        curveSegments: 12,
      });
      wingGeo.rotateY(Math.PI / 2);
      wingGeo.center();

      for (const side of [-1, 1]) {
        const wing = new THREE.Mesh(wingGeo, shellWhiteMat);
        wing.position.set(side * 0.105, 0.46, -0.08);
        wing.rotation.z = side * -0.075;
        root.add(wing);

        // Glowing curved emerald LED light bar
        const ledCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(side * 0.078, 0.16, 0.088),
          new THREE.Vector3(side * 0.085, 0.48, 0.1),
          new THREE.Vector3(side * 0.092, 0.78, 0.09),
        ]);
        root.add(new THREE.Mesh(new THREE.TubeGeometry(ledCurve, 12, 0.01, 8, false), accentGlowMat));
      }

      // Sculpted ergonomic DualSense-style wireless gamepad in front
      const padGroup = new THREE.Group();
      padGroup.position.set(0, 0.085, 0.32);
      padGroup.rotation.x = -0.3;

      const padBodyGeo = createBeveledPanelGeo(0.32, 0.17, 0.06, 0.065, 0.02, 3);
      padBodyGeo.rotateX(Math.PI / 2);
      padGroup.add(new THREE.Mesh(padBodyGeo, shellWhiteMat));

      // Center touchpad with subtle glowing trim
      const touchGeo = createBeveledPanelGeo(0.11, 0.075, 0.014, 0.018, 0.004, 2);
      touchGeo.rotateX(Math.PI / 2);
      const touchPad = new THREE.Mesh(touchGeo, glossyCoreMat);
      touchPad.position.set(0, 0.044, -0.02);
      padGroup.add(touchPad);

      for (const gx of [-0.165, 0.165]) {
        const grip = new THREE.Mesh(new THREE.CapsuleGeometry(0.052, 0.13, 6, 12), shellWhiteMat);
        grip.rotation.set(Math.PI / 2 - 0.25, 0, gx < 0 ? 0.34 : -0.34);
        grip.position.set(gx, -0.02, 0.07);
        padGroup.add(grip);

        const stickBase = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.022, 0.042, 14), matteRubberMat);
        stickBase.position.set(gx * 0.44, 0.056, 0.025);
        padGroup.add(stickBase);

        const stickCap = new THREE.Mesh(new THREE.SphereGeometry(0.028, 12, 8), darkMetalMat);
        stickCap.scale.set(1, 0.45, 1);
        stickCap.position.set(gx * 0.44, 0.076, 0.025);
        padGroup.add(stickCap);
      }

      // Colored face action buttons
      const btnCoords: Array<[number, number, number]> = [
        [0.11, 0.052, -0.042],
        [0.132, 0.052, -0.02],
        [0.11, 0.052, 0.002],
        [0.088, 0.052, -0.02],
      ];
      btnCoords.forEach(([bx, by, bz], idx) => {
        const btn = new THREE.Mesh(
          new THREE.SphereGeometry(0.014, 10, 8),
          idx % 2 === 0 ? accentGlowMat : goldMat,
        );
        btn.position.set(bx, by, bz);
        padGroup.add(btn);
      });

      root.add(padGroup);
      break;
    }
  }

  markCastShadow(root);
  return root;
}

/**
 * Builds the living urban diorama around the 3D radar disk:
 * stylized dark-glass city buildings, trees, golden lamp posts, and drifting clouds.
 */
export function buildCityScenery3D(
  quality: DeviceQualityProfile,
): {
  sceneryGroup: THREE.Group;
  cloudsGroup: THREE.Group;
} {
  const sceneryGroup = new THREE.Group();
  const cloudsGroup = new THREE.Group();

  // 1. Low-profile stylized urban buildings tucked safely away from the 8 hero pedestals
  const bldgMat = new THREE.MeshStandardMaterial({
    color: 0x132030,
    metalness: 0.45,
    roughness: 0.45,
  });
  const roofTrimMat = new THREE.MeshStandardMaterial({
    color: 0xd4af37,
    emissive: 0xd4af37,
    emissiveIntensity: 0.18,
    metalness: 0.75,
    roughness: 0.3,
  });

  const buildingSpecs: Array<[number, number, number, number, number]> = [
    [22, 2.2, 0.32, 0.52, 0.3],
    [66, 2.5, 0.28, 0.44, 0.28],
    [112, 2.15, 0.34, 0.62, 0.3],
    [156, 2.55, 0.26, 0.38, 0.26],
    [202, 2.3, 0.36, 0.54, 0.28],
    [248, 2.45, 0.3, 0.46, 0.32],
    [292, 2.2, 0.32, 0.58, 0.28],
    [338, 2.5, 0.28, 0.42, 0.26],
  ];

  for (const [deg, dist, w, h, d] of buildingSpecs) {
    const rad = (deg * Math.PI) / 180;
    const x = Math.sin(rad) * dist;
    const z = -Math.cos(rad) * dist;
    const tower = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), bldgMat);
    tower.position.set(x, h / 2, z);
    tower.rotation.y = -rad;
    tower.castShadow = true;
    tower.receiveShadow = true;
    sceneryGroup.add(tower);

    const trim = new THREE.Mesh(new THREE.BoxGeometry(w + 0.02, 0.03, d + 0.02), roofTrimMat);
    trim.position.set(x, h + 0.015, z);
    trim.rotation.y = -rad;
    sceneryGroup.add(trim);
  }

  // 2. Trees using InstancedMesh (trunks + tiered canopies with per-instance color/scale variation)
  const treeCount = quality.treeCount;
  const trunkGeo = new THREE.CylinderGeometry(0.028, 0.042, 0.22, 6);
  trunkGeo.translate(0, 0.11, 0);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x4b3621, roughness: 0.9, metalness: 0.02 });
  const trunksInst = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCount);

  const canopyGeo = new THREE.ConeGeometry(0.145, 0.38, 7);
  canopyGeo.translate(0, 0.36, 0);
  const canopyMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.78, metalness: 0.05 });
  const canopiesInst = new THREE.InstancedMesh(canopyGeo, canopyMat, treeCount);

  const dummy = new THREE.Object3D();
  const foliagePalette = [0x10b981, 0x059669, 0x16a34a, 0x15803d, 0x0d9488];
  const tempColor = new THREE.Color();

  for (let i = 0; i < treeCount; i++) {
    // Place trees along mid-ring avenues between the 8 hero pedestals (offset by 22.5°)
    const sector = i % 8;
    const baseAngle = sector * 45 + 16 + ((i * 19) % 16);
    const radius = 1.55 + ((i * 0.43) % 2.15);
    const rad = (baseAngle * Math.PI) / 180;
    const scale = 0.85 + ((i * 0.17) % 0.32);

    dummy.position.set(Math.sin(rad) * radius, 0, -Math.cos(rad) * radius);
    dummy.rotation.set(0, (i * 1.1) % (Math.PI * 2), 0);
    dummy.scale.setScalar(scale);
    dummy.updateMatrix();

    trunksInst.setMatrixAt(i, dummy.matrix);
    canopiesInst.setMatrixAt(i, dummy.matrix);

    tempColor.setHex(foliagePalette[i % foliagePalette.length]);
    canopiesInst.setColorAt(i, tempColor);
  }
  trunksInst.instanceMatrix.needsUpdate = true;
  canopiesInst.instanceMatrix.needsUpdate = true;
  if (canopiesInst.instanceColor) canopiesInst.instanceColor.needsUpdate = true;
  trunksInst.computeBoundingSphere();
  canopiesInst.computeBoundingSphere();
  trunksInst.castShadow = true;
  canopiesInst.castShadow = true;
  canopiesInst.receiveShadow = true;
  sceneryGroup.add(trunksInst, canopiesInst);

  // 3. Street Lamp Posts with warm amber lantern bulbs & road glow halos
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.74, roughness: 0.36 });
  const bulbMat = new THREE.MeshStandardMaterial({
    color: 0xf5d98a,
    emissive: 0xd99b26,
    emissiveIntensity: 0.75,
    roughness: 0.22,
  });
  const poolMat = new THREE.MeshBasicMaterial({
    color: 0xd4af37,
    transparent: true,
    opacity: 0.12,
    depthWrite: false,
  });

  for (let i = 0; i < quality.lampCount; i++) {
    const deg = i * (360 / quality.lampCount) + 22.5;
    const rad = (deg * Math.PI) / 180;
    const dist = i % 2 === 0 ? 3.1 : 1.7;
    const lampGroup = new THREE.Group();
    lampGroup.position.set(Math.sin(rad) * dist, 0, -Math.cos(rad) * dist);
    lampGroup.rotation.y = -rad;

    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.024, 0.56, 6), poleMat);
    pole.position.y = 0.28;
    lampGroup.add(pole);

    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.02, 0.14), poleMat);
    arm.position.set(0, 0.55, 0.06);
    lampGroup.add(arm);

    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.042, 8, 8), bulbMat);
    bulb.position.set(0, 0.53, 0.12);
    lampGroup.add(bulb);

    const pool = new THREE.Mesh(new THREE.CircleGeometry(0.24, 14), poolMat);
    pool.rotation.x = -Math.PI / 2;
    pool.position.set(0, 0.022, 0.12);
    lampGroup.add(pool);

    sceneryGroup.add(lampGroup);
  }

  // 4. Subtle Twilight Atmospheric Clouds drifting gently above the outer rim (no harsh white glare)
  const cloudMat = new THREE.MeshStandardMaterial({
    color: 0x64748b,
    emissive: 0x0f172a,
    emissiveIntensity: 0.12,
    roughness: 0.96,
    metalness: 0,
    transparent: true,
    opacity: 0.24,
    depthWrite: false,
  });

  for (let c = 0; c < quality.cloudCount; c++) {
    const cloud = new THREE.Group();
    const angle = (c / quality.cloudCount) * Math.PI * 2 + 0.4;
    const orbitR = 3.55 + (c % 2) * 0.9;
    const y = 2.45 + (c % 3) * 0.28;
    cloud.position.set(Math.cos(angle) * orbitR, y, Math.sin(angle) * orbitR);

    const puffs: Array<[number, number, number, number]> = [
      [0, 0, 0, 0.34],
      [-0.28, -0.05, 0.04, 0.25],
      [0.29, -0.04, -0.03, 0.26],
      [0.08, 0.11, 0.05, 0.22],
    ];
    for (const [px, py, pz, pr] of puffs) {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(pr, 10, 8), cloudMat);
      puff.scale.set(1.25, 0.72, 0.95);
      puff.position.set(px, py, pz);
      cloud.add(puff);
    }

    cloud.userData = { baseAngle: angle, orbitR, baseY: y, speed: 0.055 + (c % 3) * 0.015 };
    cloudsGroup.add(cloud);
  }

  return { sceneryGroup, cloudsGroup };
}

/**
 * Builds an architectural 3D deal structure + beacon + clickable numbered pin
 * for every discovered listing (Real listings in Real Mode, Example listings in Example Mode).
 */
export function buildListingStructure3D(params: {
  listing: EnrichedListing;
  indexNumber: number;
  isLocked: boolean;
}): {
  group: THREE.Group;
  hitMesh: THREE.Mesh;
  lockRing: THREE.Mesh;
  beaconBeam: THREE.Mesh;
} {
  const { listing, indexNumber, isLocked } = params;
  const isRisky = listing.scam.level === "Crítico" || listing.scam.level === "Alto";
  const colorHex = isRisky ? "#EF4444" : listing.isOpportunity ? "#10E88A" : "#F3C969";
  const colorInt = isRisky ? 0xef4444 : listing.isOpportunity ? 0x10e88a : 0xf3c969;

  const group = new THREE.Group();

  // Glowing ground pad ring
  const basePad = new THREE.Mesh(
    new THREE.CylinderGeometry(0.28, 0.31, 0.05, 18),
    new THREE.MeshStandardMaterial({
      color: 0x0b121e,
      metalness: 0.7,
      roughness: 0.28,
    }),
  );
  basePad.position.y = 0.025;
  group.add(basePad);

  // Target-lock golden/emerald ring around base
  const lockRing = new THREE.Mesh(
    new THREE.RingGeometry(0.32, 0.42, 24),
    new THREE.MeshBasicMaterial({
      color: isLocked ? 0xf3c969 : colorInt,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: isLocked ? 0.95 : 0.45,
      depthWrite: false,
    }),
  );
  lockRing.rotation.x = -Math.PI / 2;
  lockRing.position.y = 0.032;
  group.add(lockRing);

  // Sculpted hexagonal architectural locator tower (sleeker than a raw box)
  const height = listing.isOpportunity ? 0.68 : 0.52;
  const body = new THREE.Mesh(
    new THREE.CylinderGeometry(0.16, 0.21, height, 6),
    new THREE.MeshStandardMaterial({
      color: 0x111c2b,
      emissive: colorInt,
      emissiveIntensity: isLocked ? 0.34 : 0.14,
      metalness: 0.64,
      roughness: 0.28,
    }),
  );
  body.position.y = 0.05 + height / 2;
  group.add(body);

  const roof = new THREE.Mesh(
    new THREE.CylinderGeometry(0.22, 0.19, 0.06, 6),
    new THREE.MeshStandardMaterial({
      color: colorInt,
      emissive: colorInt,
      emissiveIntensity: 0.36,
      metalness: 0.52,
      roughness: 0.28,
    }),
  );
  roof.position.y = 0.05 + height + 0.03;
  group.add(roof);

  // Vertical radar beacon spire
  const beaconBeam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.016, 0.028, 0.52, 8),
    new THREE.MeshBasicMaterial({
      color: colorInt,
      transparent: true,
      opacity: isLocked ? 0.68 : 0.3,
      depthWrite: false,
    }),
  );
  beaconBeam.position.y = 0.05 + height + 0.32;
  group.add(beaconBeam);

  // Numbered clickable pin floating cleanly above the building
  const pinSprite = createNumberedPinSprite(indexNumber, colorHex, isLocked);
  pinSprite.position.set(0, 0.05 + height + 0.72, 0);
  group.add(pinSprite);

  // Invisible generous tap/click hit collider for effortless touch & mouse raycasting
  const hitMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.46, 0.46, height + 1.1, 10),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  hitMesh.position.y = (height + 1.1) / 2;
  hitMesh.userData = { kind: "listing", listingId: listing.id };
  group.add(hitMesh);

  markCastShadow(group);
  return { group, hitMesh, lockRing, beaconBeam };
}
