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

/**
 * Builds the 8 distinct, recognizable upright 3D category models (6–11 parts each,
 * bottom-center pivoted at y = 0, varied PBR roughness/metalness).
 */
export function buildCategorySculpture3D(
  id: DiskSculptureId,
  accentHex: string,
): THREE.Group {
  const root = new THREE.Group();
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xd4af37,
    metalness: 0.9,
    roughness: 0.22,
  });
  const darkMetalMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    metalness: 0.8,
    roughness: 0.28,
  });
  const matteRubberMat = new THREE.MeshStandardMaterial({
    color: 0x0f131a,
    metalness: 0.08,
    roughness: 0.88,
  });
  const accentGlowMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(accentHex),
    emissive: new THREE.Color(accentHex),
    emissiveIntensity: 0.55,
    roughness: 0.25,
    metalness: 0.2,
  });

  switch (id) {
    case "celular": {
      // Rounded-bevel titanium smartphone standing upright
      const bodyGeo = new THREE.ExtrudeGeometry(roundedRectShape(0.46, 0.88, 0.07), {
        depth: 0.05,
        bevelEnabled: true,
        bevelSize: 0.015,
        bevelThickness: 0.015,
        bevelSegments: 2,
      });
      bodyGeo.center();
      const body = new THREE.Mesh(bodyGeo, darkMetalMat);
      body.position.set(0, 0.48, 0);
      root.add(body);

      // Metallic gold outer frame edge
      const frame = new THREE.Mesh(
        new THREE.BoxGeometry(0.49, 0.91, 0.045),
        goldMat,
      );
      frame.position.set(0, 0.48, -0.002);
      root.add(frame);

      // Glowing OLED screen front
      const screenTex = createScreenTexture(accentHex, "phone");
      const screen = new THREE.Mesh(
        new THREE.PlaneGeometry(0.4, 0.8),
        new THREE.MeshStandardMaterial({
          map: screenTex,
          emissive: new THREE.Color(accentHex),
          emissiveIntensity: 0.28,
          roughness: 0.12,
          metalness: 0.1,
        }),
      );
      screen.position.set(0, 0.48, 0.042);
      root.add(screen);

      // Rear triple camera island + 3 sapphire lenses
      const camIsland = new THREE.Mesh(
        new THREE.BoxGeometry(0.18, 0.19, 0.03),
        new THREE.MeshStandardMaterial({ color: 0x0b121e, metalness: 0.6, roughness: 0.2 }),
      );
      camIsland.position.set(-0.1, 0.74, -0.045);
      root.add(camIsland);

      const lensGeo = new THREE.CylinderGeometry(0.032, 0.032, 0.025, 14);
      lensGeo.rotateX(Math.PI / 2);
      const lensOffsets: Array<[number, number]> = [
        [-0.14, 0.78],
        [-0.14, 0.7],
        [-0.06, 0.74],
      ];
      for (const [lx, ly] of lensOffsets) {
        const lens = new THREE.Mesh(lensGeo, goldMat);
        lens.position.set(lx, ly, -0.06);
        root.add(lens);
      }

      // Base display dock stand
      const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.05, 20), darkMetalMat);
      stand.position.set(0, 0.025, 0);
      root.add(stand);
      break;
    }

    case "carro": {
      // Real sculpted coupe side silhouette extruded with bevel
      const carShape = new THREE.Shape();
      carShape.moveTo(-0.62, 0.14);
      carShape.lineTo(-0.6, 0.34);
      carShape.lineTo(-0.34, 0.38);
      carShape.lineTo(-0.15, 0.6);
      carShape.lineTo(0.24, 0.6);
      carShape.lineTo(0.46, 0.37);
      carShape.lineTo(0.64, 0.32);
      carShape.lineTo(0.64, 0.14);
      carShape.closePath();

      const chassisGeo = new THREE.ExtrudeGeometry(carShape, {
        depth: 0.5,
        bevelEnabled: true,
        bevelSize: 0.03,
        bevelThickness: 0.03,
        bevelSegments: 2,
      });
      chassisGeo.translate(0, 0, -0.25);

      const paintMat = new THREE.MeshPhysicalMaterial({
        color: 0x1d4ed8,
        metalness: 0.72,
        roughness: 0.18,
        clearcoat: 0.9,
      });
      const chassis = new THREE.Mesh(chassisGeo, paintMat);
      root.add(chassis);

      // Tinted cabin greenhouse glass
      const glassMat = new THREE.MeshStandardMaterial({
        color: 0x0b1724,
        metalness: 0.9,
        roughness: 0.08,
      });
      const cabinGlass = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.18, 0.52), glassMat);
      cabinGlass.position.set(0.03, 0.47, 0);
      root.add(cabinGlass);

      // 4 rubber wheels with metallic gold rims flush at y = 0
      const wheelGeo = new THREE.CylinderGeometry(0.16, 0.16, 0.11, 18);
      wheelGeo.rotateX(Math.PI / 2);
      const hubGeo = new THREE.CylinderGeometry(0.09, 0.09, 0.12, 12);
      hubGeo.rotateX(Math.PI / 2);
      const wheelCoords: Array<[number, number]> = [
        [-0.38, 0.27],
        [-0.38, -0.27],
        [0.39, 0.27],
        [0.39, -0.27],
      ];
      for (const [wx, wz] of wheelCoords) {
        const tire = new THREE.Mesh(wheelGeo, matteRubberMat);
        tire.position.set(wx, 0.16, wz);
        root.add(tire);
        const hub = new THREE.Mesh(hubGeo, goldMat);
        hub.position.set(wx, 0.16, wz);
        root.add(hub);
      }

      // Glowing dual headlights + red taillights
      const headMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        emissive: 0xfef08a,
        emissiveIntensity: 1.1,
      });
      for (const hz of [-0.17, 0.17]) {
        const light = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.06, 0.11), headMat);
        light.position.set(0.65, 0.25, hz);
        root.add(light);
      }
      const tail = new THREE.Mesh(
        new THREE.BoxGeometry(0.04, 0.05, 0.44),
        new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 0.9 }),
      );
      tail.position.set(-0.63, 0.28, 0);
      root.add(tail);

      // Sport rear spoiler
      const spoiler = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.03, 0.54), goldMat);
      spoiler.position.set(-0.56, 0.41, 0);
      root.add(spoiler);
      break;
    }

    case "moto": {
      // Front and rear rubber tires + gold rims
      const tireGeo = new THREE.TorusGeometry(0.2, 0.065, 10, 22);
      const hubGeo = new THREE.CylinderGeometry(0.08, 0.08, 0.09, 12);
      hubGeo.rotateX(Math.PI / 2);

      for (const mx of [-0.4, 0.42]) {
        const tire = new THREE.Mesh(tireGeo, matteRubberMat);
        tire.position.set(mx, 0.26, 0);
        root.add(tire);
        const hub = new THREE.Mesh(hubGeo, goldMat);
        hub.position.set(mx, 0.26, 0);
        root.add(hub);
      }

      // Frame & engine block
      const engine = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.24, 0.2), darkMetalMat);
      engine.position.set(-0.02, 0.34, 0);
      root.add(engine);

      // Sculpted sport fuel tank (emerald-cyan metallic)
      const tankMat = new THREE.MeshPhysicalMaterial({
        color: 0x0ea5e9,
        metalness: 0.65,
        roughness: 0.2,
        clearcoat: 0.85,
      });
      const tank = new THREE.Mesh(new THREE.CapsuleGeometry(0.12, 0.24, 6, 12), tankMat);
      tank.rotation.z = Math.PI / 2 - 0.18;
      tank.position.set(0.06, 0.56, 0);
      root.add(tank);

      // Rider seat & tail fairing
      const seat = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.09, 0.18), matteRubberMat);
      seat.rotation.z = 0.16;
      seat.position.set(-0.24, 0.52, 0);
      root.add(seat);

      const tail = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.28, 6), tankMat);
      tail.rotation.z = Math.PI / 2 + 0.3;
      tail.position.set(-0.46, 0.58, 0);
      root.add(tail);

      // Front telescopic forks
      const forkGeo = new THREE.CylinderGeometry(0.024, 0.024, 0.54, 8);
      for (const fz of [-0.07, 0.07]) {
        const fork = new THREE.Mesh(forkGeo, goldMat);
        fork.rotation.z = 0.42;
        fork.position.set(0.31, 0.48, fz);
        root.add(fork);
      }

      // Handlebar + glowing round LED headlight
      const handlebar = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.42, 8), darkMetalMat);
      handlebar.rotation.x = Math.PI / 2;
      handlebar.position.set(0.22, 0.72, 0);
      root.add(handlebar);

      const headlight = new THREE.Mesh(
        new THREE.SphereGeometry(0.07, 12, 10),
        new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0x38bdf8, emissiveIntensity: 1.2 }),
      );
      headlight.position.set(0.38, 0.62, 0);
      root.add(headlight);

      // Chrome exhaust pipe
      const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.026, 0.42, 10), goldMat);
      exhaust.rotation.z = Math.PI / 2 - 0.22;
      exhaust.position.set(-0.34, 0.31, 0.14);
      root.add(exhaust);
      break;
    }

    case "notebook": {
      const aluMat = new THREE.MeshStandardMaterial({
        color: 0xcbd5e1,
        metalness: 0.82,
        roughness: 0.24,
      });
      // Base aluminum deck
      const base = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.055, 0.58), aluMat);
      base.position.set(0, 0.03, 0.04);
      root.add(base);

      // Dark keyboard recess + trackpad
      const kb = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.015, 0.28), matteRubberMat);
      kb.position.set(0, 0.062, -0.02);
      root.add(kb);

      const trackpad = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.012, 0.14), darkMetalMat);
      trackpad.position.set(0, 0.062, 0.21);
      root.add(trackpad);

      // Hinge barrel
      const hinge = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.64, 12), goldMat);
      hinge.rotation.z = Math.PI / 2;
      hinge.position.set(0, 0.075, -0.24);
      root.add(hinge);

      // Hinged display lid group angled open ~106°
      const lidPivot = new THREE.Group();
      lidPivot.position.set(0, 0.075, -0.24);
      lidPivot.rotation.x = -0.28;

      const lidBack = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.56, 0.032), aluMat);
      lidBack.position.set(0, 0.28, 0);
      lidPivot.add(lidBack);

      const lidBezel = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.52, 0.02), matteRubberMat);
      lidBezel.position.set(0, 0.28, 0.012);
      lidPivot.add(lidBezel);

      const screenTex = createScreenTexture(accentHex, "laptop");
      const display = new THREE.Mesh(
        new THREE.PlaneGeometry(0.76, 0.46),
        new THREE.MeshStandardMaterial({
          map: screenTex,
          emissive: new THREE.Color(accentHex),
          emissiveIntensity: 0.35,
          roughness: 0.1,
        }),
      );
      display.position.set(0, 0.28, 0.024);
      lidPivot.add(display);

      root.add(lidPivot);
      break;
    }

    case "relogio": {
      // Display pedestal foot
      const standBase = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.06, 20), darkMetalMat);
      standBase.position.set(0, 0.03, 0);
      root.add(standBase);

      // Curved watch band loop (upright oval strap)
      const strap = new THREE.Mesh(
        new THREE.TorusGeometry(0.28, 0.055, 10, 24),
        new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.78, metalness: 0.12 }),
      );
      strap.scale.set(0.62, 1.05, 1.3);
      strap.rotation.y = Math.PI / 2;
      strap.position.set(0, 0.36, -0.05);
      root.add(strap);

      // Gold metallic watch case & sculpted bezel
      const caseMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.25, 0.12, 24), goldMat);
      caseMesh.rotation.x = Math.PI / 2;
      caseMesh.position.set(0, 0.44, 0.14);
      root.add(caseMesh);

      const bezel = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.032, 10, 24), goldMat);
      bezel.position.set(0, 0.44, 0.2);
      root.add(bezel);

      // Crisp analog/smartwatch dial face
      const watchTex = createScreenTexture("#F3C969", "watch");
      const dial = new THREE.Mesh(
        new THREE.CircleGeometry(0.22, 24),
        new THREE.MeshStandardMaterial({
          map: watchTex,
          emissive: 0x10e88a,
          emissiveIntensity: 0.16,
          roughness: 0.12,
        }),
      );
      dial.position.set(0, 0.44, 0.208);
      root.add(dial);

      // Side winding crown + chrono pusher
      const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.08, 12), goldMat);
      crown.rotation.z = Math.PI / 2;
      crown.position.set(0.28, 0.44, 0.14);
      root.add(crown);

      const pusher = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.06, 10), accentGlowMat);
      pusher.rotation.z = Math.PI / 2;
      pusher.position.set(0.26, 0.56, 0.14);
      root.add(pusher);
      break;
    }

    case "tenis": {
      // Iconic sneaker midsole profile
      const soleShape = new THREE.Shape();
      soleShape.moveTo(-0.5, 0);
      soleShape.lineTo(0.48, 0);
      soleShape.quadraticCurveTo(0.62, 0.02, 0.62, 0.14);
      soleShape.lineTo(0.32, 0.16);
      soleShape.lineTo(-0.48, 0.18);
      soleShape.quadraticCurveTo(-0.56, 0.12, -0.5, 0);

      const soleGeo = new THREE.ExtrudeGeometry(soleShape, {
        depth: 0.34,
        bevelEnabled: true,
        bevelSize: 0.025,
        bevelThickness: 0.025,
        bevelSegments: 2,
      });
      soleGeo.translate(0, 0.02, -0.17);
      const sole = new THREE.Mesh(
        soleGeo,
        new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.65, metalness: 0.05 }),
      );
      root.add(sole);

      // Contoured sneaker upper (sport orange/crimson accent)
      const upperShape = new THREE.Shape();
      upperShape.moveTo(-0.46, 0.15);
      upperShape.lineTo(0.52, 0.13);
      upperShape.quadraticCurveTo(0.58, 0.25, 0.38, 0.3);
      upperShape.lineTo(0.08, 0.44);
      upperShape.lineTo(-0.08, 0.54);
      upperShape.lineTo(-0.42, 0.5);
      upperShape.quadraticCurveTo(-0.52, 0.35, -0.46, 0.15);

      const upperGeo = new THREE.ExtrudeGeometry(upperShape, {
        depth: 0.3,
        bevelEnabled: true,
        bevelSize: 0.03,
        bevelThickness: 0.03,
        bevelSegments: 2,
      });
      upperGeo.translate(0, 0, -0.15);
      const upper = new THREE.Mesh(
        upperGeo,
        new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.58, metalness: 0.1 }),
      );
      root.add(upper);

      // Padded ankle collar + tongue
      const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.17, 0.16, 16), matteRubberMat);
      collar.position.set(-0.24, 0.52, 0);
      root.add(collar);

      const tongue = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.22, 0.22), goldMat);
      tongue.rotation.z = -0.45;
      tongue.position.set(0.02, 0.48, 0);
      root.add(tongue);

      // 4 crisp shoelaces across vamp
      const laceMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85 });
      for (let i = 0; i < 4; i++) {
        const lace = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.025, 0.28), laceMat);
        lace.position.set(0.08 + i * 0.09, 0.41 - i * 0.045, 0);
        root.add(lace);
      }

      // Gold accent side stripes
      for (const sz of [-0.185, 0.185]) {
        const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.06, 0.02), goldMat);
        stripe.rotation.z = -0.18;
        stripe.position.set(-0.04, 0.28, sz);
        root.add(stripe);
      }
      break;
    }

    case "sofa": {
      const fabricMat = new THREE.MeshStandardMaterial({
        color: 0x3b2f63,
        roughness: 0.88,
        metalness: 0.04,
      });
      const cushionMat = new THREE.MeshStandardMaterial({
        color: 0x4c3d7d,
        roughness: 0.82,
        metalness: 0.05,
      });

      // 4 tapered golden wood legs flush at y = 0
      const legGeo = new THREE.CylinderGeometry(0.028, 0.02, 0.14, 10);
      const legCoords: Array<[number, number]> = [
        [-0.5, 0.22],
        [0.5, 0.22],
        [-0.5, -0.22],
        [0.5, -0.22],
      ];
      for (const [lx, lz] of legCoords) {
        const leg = new THREE.Mesh(legGeo, goldMat);
        leg.position.set(lx, 0.07, lz);
        root.add(leg);
      }

      // Base deck frame
      const baseDeck = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.12, 0.56), fabricMat);
      baseDeck.position.set(0, 0.19, 0);
      root.add(baseDeck);

      // 3 plump seat cushions
      for (const cx of [-0.31, 0, 0.31]) {
        const seat = new THREE.Mesh(new THREE.BoxGeometry(0.29, 0.13, 0.44), cushionMat);
        seat.position.set(cx, 0.31, 0.04);
        root.add(seat);
      }

      // Reclined backrest frame + 3 cushions
      const backFrame = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.42, 0.14), fabricMat);
      backFrame.rotation.x = -0.14;
      backFrame.position.set(0, 0.48, -0.22);
      root.add(backFrame);

      // Left and right rounded armrests
      for (const ax of [-0.54, 0.54]) {
        const arm = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.34, 0.58), fabricMat);
        arm.position.set(ax, 0.38, 0);
        root.add(arm);
        const armTop = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.58, 12), cushionMat);
        armTop.rotation.x = Math.PI / 2;
        armTop.position.set(ax, 0.54, 0);
        root.add(armTop);
      }

      // 2 decorative golden & emerald throw pillows
      const p1 = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.08), goldMat);
      p1.rotation.set(-0.2, 0.35, 0.15);
      p1.position.set(-0.36, 0.45, -0.05);
      root.add(p1);

      const p2 = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.08), accentGlowMat);
      p2.rotation.set(-0.2, -0.35, -0.15);
      p2.position.set(0.36, 0.45, -0.05);
      root.add(p2);
      break;
    }

    case "console": {
      const shellWhiteMat = new THREE.MeshStandardMaterial({
        color: 0xe2e8f0,
        roughness: 0.32,
        metalness: 0.12,
      });
      const glossyCoreMat = new THREE.MeshPhysicalMaterial({
        color: 0x0b111c,
        roughness: 0.12,
        metalness: 0.55,
        clearcoat: 0.9,
      });

      // Console circular stand
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.26, 0.045, 20), darkMetalMat);
      base.position.set(0, 0.022, -0.08);
      root.add(base);

      // Glossy dark center monolith
      const core = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.8, 0.34), glossyCoreMat);
      core.position.set(0, 0.44, -0.08);
      root.add(core);

      // Dual iconic curved white side wings
      for (const side of [-1, 1]) {
        const wing = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.86, 0.38), shellWhiteMat);
        wing.position.set(side * 0.11, 0.46, -0.08);
        wing.rotation.z = side * -0.06;
        root.add(wing);

        // Glowing emerald LED vent strip
        const strip = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.64, 0.025), accentGlowMat);
        strip.position.set(side * 0.082, 0.48, 0.095);
        root.add(strip);
      }

      // Miniature 3D Gamepad resting in front of the console
      const padGroup = new THREE.Group();
      padGroup.position.set(0, 0.08, 0.32);
      padGroup.rotation.x = -0.32;

      const padCenter = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.08, 0.18), shellWhiteMat);
      padGroup.add(padCenter);

      for (const gx of [-0.17, 0.17]) {
        const grip = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.12, 4, 8), shellWhiteMat);
        grip.rotation.set(Math.PI / 2 - 0.25, 0, gx < 0 ? 0.32 : -0.32);
        grip.position.set(gx, -0.02, 0.07);
        padGroup.add(grip);

        const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.025, 0.045, 10), matteRubberMat);
        stick.position.set(gx * 0.45, 0.055, 0.02);
        padGroup.add(stick);
      }

      const btn = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 8), accentGlowMat);
      btn.position.set(0.11, 0.05, -0.03);
      padGroup.add(btn);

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

  // 3. Street Lamp Posts with warm golden lantern bulbs & road glow halos
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.78, roughness: 0.32 });
  const bulbMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    emissive: 0xf59e0b,
    emissiveIntensity: 1.4,
    roughness: 0.15,
  });
  const poolMat = new THREE.MeshBasicMaterial({
    color: 0xf3c969,
    transparent: true,
    opacity: 0.16,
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

  // 4. Soft Translucent 3D Clouds drifting gently above the outer rim
  const cloudMat = new THREE.MeshStandardMaterial({
    color: 0xdbeafe,
    emissive: 0x1e3a5f,
    emissiveIntensity: 0.2,
    roughness: 0.95,
    metalness: 0,
    transparent: true,
    opacity: 0.34,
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

  // Architectural mini deal-store pavilion (3 parts: main glass core, roof canopy, glowing trim)
  const height = listing.isOpportunity ? 0.72 : 0.56;
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, height, 0.32),
    new THREE.MeshStandardMaterial({
      color: 0x111c2b,
      emissive: colorInt,
      emissiveIntensity: isLocked ? 0.42 : 0.18,
      metalness: 0.62,
      roughness: 0.24,
    }),
  );
  body.position.y = 0.05 + height / 2;
  group.add(body);

  const roof = new THREE.Mesh(
    new THREE.BoxGeometry(0.38, 0.06, 0.38),
    new THREE.MeshStandardMaterial({
      color: colorInt,
      emissive: colorInt,
      emissiveIntensity: 0.5,
      metalness: 0.5,
      roughness: 0.25,
    }),
  );
  roof.position.y = 0.05 + height + 0.03;
  group.add(roof);

  // Vertical radar beacon spire
  const beaconBeam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.018, 0.032, 0.55, 8),
    new THREE.MeshBasicMaterial({
      color: colorInt,
      transparent: true,
      opacity: isLocked ? 0.75 : 0.35,
      depthWrite: false,
    }),
  );
  beaconBeam.position.y = 0.05 + height + 0.34;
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
