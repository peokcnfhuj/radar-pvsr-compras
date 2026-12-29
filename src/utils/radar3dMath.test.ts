import test from "node:test";
import assert from "node:assert/strict";
import {
  computeResponsiveCameraPose,
  DISK_CATEGORY_SLOTS,
  getDeviceQualityProfile,
  isBeamPassingTarget,
  polarToDiskXZ,
} from "./radar3dMath.ts";

test("DISK_CATEGORY_SLOTS defines all 8 requested real-world 3D categories evenly spaced", () => {
  assert.equal(DISK_CATEGORY_SLOTS.length, 8);
  const ids = DISK_CATEGORY_SLOTS.map((s) => s.id);
  assert.deepEqual(ids, [
    "celular",
    "carro",
    "moto",
    "notebook",
    "relogio",
    "tenis",
    "sofa",
    "console",
  ]);
});

test("polarToDiskXZ places North at -Z, East at +X, and clamps safely inside disk rim", () => {
  const north = polarToDiskXZ(0, 50, 4);
  assert.equal(north.x, 0);
  assert.equal(north.z, -2);

  const east = polarToDiskXZ(90, 50, 4);
  assert.equal(east.x, 2);
  assert.ok(Math.abs(east.z) < 0.001);

  const extreme = polarToDiskXZ(45, 140, 4.2);
  const dist = Math.hypot(extreme.x, extreme.z);
  assert.ok(dist <= 4.2 * 0.83);
});

test("computeResponsiveCameraPose pulls camera back on narrow mobile so full disk fits without cropping", () => {
  const desktop = computeResponsiveCameraPose(1200, 520);
  const mobile = computeResponsiveCameraPose(360, 340);

  const desktopDist = Math.hypot(desktop.position[1], desktop.position[2]);
  const mobileDist = Math.hypot(mobile.position[1], mobile.position[2]);

  assert.ok(mobileDist > desktopDist * 0.9);
  assert.ok(mobile.position[2] > 0);
  assert.ok(mobile.position[1] > 4);
});

test("isBeamPassingTarget handles 0/360 degree wrap-around accurately", () => {
  assert.equal(isBeamPassingTarget(355, 5, 15), true);
  assert.equal(isBeamPassingTarget(2, 352, 15), true);
  assert.equal(isBeamPassingTarget(90, 270, 15), false);
});

test("getDeviceQualityProfile caps software WebGL and mobile pixelRatio cleanly", () => {
  const sw = getDeviceQualityProfile({
    isSoftwareGl: true,
    devicePixelRatio: 2,
    viewportWidth: 1440,
  });
  assert.equal(sw.pixelRatioCap, 1);
  assert.equal(sw.enableShadows, false);
  assert.equal(sw.enableAntialias, false);

  const mobile = getDeviceQualityProfile({
    isSoftwareGl: false,
    devicePixelRatio: 3,
    hardwareConcurrency: 4,
    viewportWidth: 390,
  });
  assert.equal(mobile.pixelRatioCap, 1.5);
  assert.equal(mobile.enableShadows, false);
});
