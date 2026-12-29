import type { CategoryId } from "../types/radar";

export type DiskSculptureId =
  | "celular"
  | "carro"
  | "moto"
  | "notebook"
  | "relogio"
  | "tenis"
  | "sofa"
  | "console";

export interface DiskCategorySlot {
  id: DiskSculptureId;
  plaqueLabel: string;
  category: CategoryId;
  defaultQuery: string;
  angleDeg: number;
  accentHex: string;
}

export const DISK_CATEGORY_SLOTS: readonly DiskCategorySlot[] = [
  {
    id: "celular",
    plaqueLabel: "Celular",
    category: "Celulares",
    defaultQuery: "iPhone 13 128GB",
    angleDeg: 0,
    accentHex: "#10E88A",
  },
  {
    id: "carro",
    plaqueLabel: "Carro",
    category: "Veículos",
    defaultQuery: "Honda Civic 2018",
    angleDeg: 45,
    accentHex: "#F3C969",
  },
  {
    id: "moto",
    plaqueLabel: "Moto",
    category: "Veículos",
    defaultQuery: "Honda CB 300F Twister",
    angleDeg: 90,
    accentHex: "#38BDF8",
  },
  {
    id: "notebook",
    plaqueLabel: "Notebook",
    category: "Eletrônicos",
    defaultQuery: "Notebook Gamer RTX 3050",
    angleDeg: 135,
    accentHex: "#10E88A",
  },
  {
    id: "relogio",
    plaqueLabel: "Relógio",
    category: "Eletrônicos",
    defaultQuery: "Apple Watch Series 8",
    angleDeg: 180,
    accentHex: "#F3C969",
  },
  {
    id: "tenis",
    plaqueLabel: "Tênis",
    category: "Moda",
    defaultQuery: "Tênis Nike Air Jordan",
    angleDeg: 225,
    accentHex: "#FB923C",
  },
  {
    id: "sofa",
    plaqueLabel: "Sofá / Móvel",
    category: "Móveis",
    defaultQuery: "Sofá retrátil 3 lugares",
    angleDeg: 270,
    accentHex: "#A78BFA",
  },
  {
    id: "console",
    plaqueLabel: "Videogame",
    category: "Games",
    defaultQuery: "PlayStation 5 Slim",
    angleDeg: 315,
    accentHex: "#34D399",
  },
];

/**
 * Converts radar polar coordinates (0° = North / -Z, 90° = East / +X)
 * into 3D (x, z) coordinates safely clamped inside the circular disk rim.
 */
export function polarToDiskXZ(
  angleDeg: number,
  radiusPct: number,
  maxDiskRadius = 4.2,
): { x: number; z: number } {
  const clampedPct = Math.max(12, Math.min(82, radiusPct));
  const r = (clampedPct / 100) * maxDiskRadius;
  const rad = (angleDeg * Math.PI) / 180;
  return {
    x: Number((Math.sin(rad) * r).toFixed(4)),
    z: Number((-Math.cos(rad) * r).toFixed(4)),
  };
}

export interface CameraFramingPose {
  fov: number;
  position: [number, number, number];
  target: [number, number, number];
  minDistance: number;
  maxDistance: number;
}

/**
 * Calculates perspective camera distance & elevation so the full 3D disk
 * (radius ~5.35 including golden rim + clouds + plaques) stays 100% visible
 * without horizontal or vertical clipping on small mobile, tablet, and desktop.
 */
export function computeResponsiveCameraPose(
  width: number,
  height: number,
  boundingRadius = 6.15,
): CameraFramingPose {
  const safeW = Math.max(240, width);
  const safeH = Math.max(220, height);
  const aspect = safeW / safeH;

  const isNarrow = safeW < 520;
  const fov = isNarrow ? 42 : 36;
  const vFovRad = (fov * Math.PI) / 180;
  const hFovRad = 2 * Math.atan(Math.tan(vFovRad / 2) * aspect);

  const distVertical = boundingRadius / Math.sin(vFovRad / 2);
  const distHorizontal = boundingRadius / Math.sin(hFovRad / 2);
  const baseDistance = Math.max(distVertical * 0.74, distHorizontal * 0.89, 11.8);
  const distance = Math.min(25, Number(baseDistance.toFixed(2)));

  // Elevated ~37° perspective angle to showcase both the city map texture and upright 3D models
  const pitchRad = (37 * Math.PI) / 180;
  const y = Number((Math.sin(pitchRad) * distance).toFixed(2));
  const z = Number((Math.cos(pitchRad) * distance).toFixed(2));

  return {
    fov,
    position: [0, y, z],
    target: [0, 0.35, 0],
    minDistance: Math.max(7.5, Number((distance * 0.62).toFixed(2))),
    maxDistance: Number((distance * 1.45).toFixed(2)),
  };
}

/**
 * Checks whether a rotating radar beam (0..360 deg) is currently sweeping across
 * a target's azimuth angle, handling 0/360 wrap-around accurately.
 */
export function isBeamPassingTarget(
  beamAngleDeg: number,
  targetAngleDeg: number,
  toleranceDeg = 18,
): boolean {
  const normBeam = ((beamAngleDeg % 360) + 360) % 360;
  const normTarget = ((targetAngleDeg % 360) + 360) % 360;
  let diff = Math.abs(normBeam - normTarget);
  if (diff > 180) diff = 360 - diff;
  return diff <= toleranceDeg;
}

export interface DeviceQualityProfile {
  tier: "high" | "balanced" | "lite";
  pixelRatioCap: number;
  enableShadows: boolean;
  shadowMapSize: number;
  enableAntialias: boolean;
  treeCount: number;
  cloudCount: number;
  lampCount: number;
  textureSize: number;
}

/**
 * Selects lightweight mobile/low-end quality scaling while keeping identical
 * core 3D disk layout, 8 hero models, and listing markers.
 */
export function getDeviceQualityProfile(params: {
  isSoftwareGl: boolean;
  devicePixelRatio: number;
  hardwareConcurrency?: number;
  deviceMemory?: number;
  viewportWidth: number;
}): DeviceQualityProfile {
  const cores = params.hardwareConcurrency ?? 4;
  const mem = params.deviceMemory ?? 4;
  const isWeakDevice = cores <= 4 || mem <= 2;
  const isSmallScreen = params.viewportWidth < 640;

  if (params.isSoftwareGl) {
    return {
      tier: "lite",
      pixelRatioCap: 1,
      enableShadows: false,
      shadowMapSize: 512,
      enableAntialias: false,
      treeCount: 18,
      cloudCount: 4,
      lampCount: 8,
      textureSize: 512,
    };
  }

  if (isWeakDevice || isSmallScreen) {
    return {
      tier: "balanced",
      pixelRatioCap: Math.min(params.devicePixelRatio || 1, 1.5),
      enableShadows: !isWeakDevice,
      shadowMapSize: 1024,
      enableAntialias: true,
      treeCount: 20,
      cloudCount: 5,
      lampCount: 8,
      textureSize: 1024,
    };
  }

  return {
    tier: "high",
    pixelRatioCap: Math.min(params.devicePixelRatio || 1, 2),
    enableShadows: true,
    shadowMapSize: 1024,
    enableAntialias: true,
    treeCount: 28,
    cloudCount: 6,
    lampCount: 10,
    textureSize: 1024,
  };
}
