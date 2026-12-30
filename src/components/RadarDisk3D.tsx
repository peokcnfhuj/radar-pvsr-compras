import React, { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { Crosshair, Hand, Pause, Play, RotateCcw } from "lucide-react";
import type { CategoryId, DataFeedMode, EnrichedListing } from "../types/radar";
import {
  computeResponsiveCameraPose,
  DISK_CATEGORY_SLOTS,
  getDeviceQualityProfile,
  isBeamPassingTarget,
  polarToDiskXZ,
  type DiskCategorySlot,
  type DiskSculptureId,
} from "../utils/radar3dMath";
import {
  buildCategorySculpture3D,
  buildCityScenery3D,
  buildListingStructure3D,
  createCityMapDiskTexture,
  createContactShadowTexture,
  createPlaqueSprite,
} from "../three/radar3dBuilders";
import { formatBRL } from "../utils/radarEngine";

interface RadarDisk3DProps {
  selectedCategory: CategoryId;
  activeSculptureId: DiskSculptureId;
  onSelectCategorySlot: (slot: DiskCategorySlot) => void;
  isSpinning: boolean;
  onToggleSpin: () => void;
  onPauseSpin: () => void;
  isScanning: boolean;
  feedMode: DataFeedMode;
  discoveredListings: EnrichedListing[];
  lockedListingId: string | null;
  onSelectListingPin: (listing: EnrichedListing) => void;
  city: string;
}

function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement("canvas");
    const gl = canvas.getContext("webgl2") || canvas.getContext("webgl");
    if (!gl) return true;
    const ext = gl.getExtension("WEBGL_debug_renderer_info");
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || "");
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function disposeObjectTree(root: THREE.Object3D): void {
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh || obj instanceof THREE.Sprite) {
      obj.geometry?.dispose();
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of mats) {
        if (!m) continue;
        const std = m as THREE.MeshStandardMaterial;
        if (std.map) std.map.dispose();
        if (std.emissiveMap) std.emissiveMap.dispose();
        if (std.alphaMap) std.alphaMap.dispose();
        m.dispose();
      }
    }
  });
}

export const RadarDisk3D: React.FC<RadarDisk3DProps> = ({
  activeSculptureId,
  onSelectCategorySlot,
  isSpinning,
  onToggleSpin,
  onPauseSpin,
  isScanning,
  feedMode,
  discoveredListings,
  lockedListingId,
  onSelectListingPin,
  city,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const [webglError, setWebglError] = useState<string | null>(null);
  const [hoveredLabel, setHoveredLabel] = useState<string | null>(null);

  // Mutable refs so React state updates never tear down the WebGLRenderer
  const isSpinningRef = useRef(isSpinning);
  const isScanningRef = useRef(isScanning);
  const activeSculptureRef = useRef(activeSculptureId);
  const lockedListingIdRef = useRef(lockedListingId);
  const discoveredListingsRef = useRef<EnrichedListing[]>(discoveredListings);
  const onSelectCategorySlotRef = useRef(onSelectCategorySlot);
  const onSelectListingPinRef = useRef(onSelectListingPin);
  const onPauseSpinRef = useRef(onPauseSpin);

  useEffect(() => {
    isSpinningRef.current = isSpinning;
  }, [isSpinning]);
  useEffect(() => {
    isScanningRef.current = isScanning;
  }, [isScanning]);
  useEffect(() => {
    activeSculptureRef.current = activeSculptureId;
  }, [activeSculptureId]);
  useEffect(() => {
    lockedListingIdRef.current = lockedListingId;
  }, [lockedListingId]);
  useEffect(() => {
    discoveredListingsRef.current = discoveredListings;
  }, [discoveredListings]);
  useEffect(() => {
    onSelectCategorySlotRef.current = onSelectCategorySlot;
  }, [onSelectCategorySlot]);
  useEffect(() => {
    onSelectListingPinRef.current = onSelectListingPin;
  }, [onSelectListingPin]);
  useEffect(() => {
    onPauseSpinRef.current = onPauseSpin;
  }, [onPauseSpin]);

  // Trigger ref for rebuilding dynamic 3D listing structures and category plaque highlights
  const syncSceneDynamicRef = useRef<(() => void) | null>(null);
  const resetCameraViewRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    syncSceneDynamicRef.current?.();
  }, [discoveredListings, lockedListingId, activeSculptureId]);

  useEffect(() => {
    const mountEl = canvasMountRef.current;
    const containerEl = containerRef.current;
    if (!mountEl || !containerEl) return;

    const isSoftwareGl = detectSoftwareWebGL();
    const nav = navigator as Navigator & { deviceMemory?: number };
    const initRect = mountEl.getBoundingClientRect();
    const initW = Math.max(240, Math.floor(initRect.width || 640));
    const initH = Math.max(240, Math.floor(initRect.height || 400));

    const quality = getDeviceQualityProfile({
      isSoftwareGl,
      devicePixelRatio: window.devicePixelRatio || 1,
      hardwareConcurrency: navigator.hardwareConcurrency,
      deviceMemory: nav.deviceMemory,
      viewportWidth: window.innerWidth,
    });

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: quality.enableAntialias,
        alpha: true,
        powerPreference: "high-performance",
        preserveDrawingBuffer: isSoftwareGl,
      });
    } catch {
      setWebglError("WebGL indisponível neste navegador — use a barra de categorias abaixo.");
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.94;
    renderer.setPixelRatio(quality.pixelRatioCap);
    renderer.setSize(initW, initH, false);
    renderer.shadowMap.enabled = quality.enableShadows;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.display = "block";
    renderer.domElement.style.width = "100%";
    renderer.domElement.style.height = "100%";
    renderer.domElement.style.touchAction = "none";

    mountEl.innerHTML = "";
    mountEl.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x05080f, 0.02);

    // Calibrated studio environment map (controlled intensity avoids harsh white specular blowouts)
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTarget = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    scene.environmentIntensity = 0.44;
    pmremGenerator.dispose();

    const initPose = computeResponsiveCameraPose(initW, initH);
    const camera = new THREE.PerspectiveCamera(initPose.fov, initW / initH, 0.1, 120);
    camera.position.set(...initPose.position);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(...initPose.target);
    controls.enablePan = false;
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.07;
    controls.minPolarAngle = 0.34;
    controls.maxPolarAngle = 1.24;
    controls.minDistance = initPose.minDistance;
    controls.maxDistance = initPose.maxDistance;
    controls.update();

    // Dragging pauses auto-spin cleanly
    const onControlsStart = () => {
      if (isSpinningRef.current) {
        onPauseSpinRef.current();
      }
    };
    controls.addEventListener("start", onControlsStart);

    // Balanced 3-point warm/cool studio lighting rig (grounded reflections, zero white glare)
    const hemiLight = new THREE.HemisphereLight(0x7ca6cc, 0x091118, 0.6);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfbe8c2, 1.32);
    keyLight.position.set(7.5, 11.5, 6.5);
    keyLight.castShadow = quality.enableShadows;
    if (quality.enableShadows) {
      keyLight.shadow.mapSize.set(quality.shadowMapSize, quality.shadowMapSize);
      keyLight.shadow.camera.left = -7;
      keyLight.shadow.camera.right = 7;
      keyLight.shadow.camera.top = 7;
      keyLight.shadow.camera.bottom = -7;
      keyLight.shadow.camera.near = 2;
      keyLight.shadow.camera.far = 26;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
    }
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x10e88a, 0.68);
    rimLight.position.set(-7, 5, -6);
    scene.add(rimLight);

    const centerGlow = new THREE.PointLight(0x10e88a, 0.88, 10, 1.8);
    centerGlow.position.set(0, 1.4, 0);
    scene.add(centerGlow);

    // Main rotating turntable group (contains disk, golden rim, scenery, 8 sculptures, and 3D listing structures)
    const turntableGroup = new THREE.Group();
    scene.add(turntableGroup);

    const DISK_RADIUS = 5.05;
    const maxAniso = renderer.capabilities.getMaxAnisotropy();

    // 1. Thick sculpted 3D circular base disk with city/map texture on top
    const cityMapTexture = createCityMapDiskTexture(quality.textureSize, maxAniso);
    const sideDarkMat = new THREE.MeshStandardMaterial({
      color: 0x0b131e,
      metalness: 0.72,
      roughness: 0.34,
    });
    const topMapMat = new THREE.MeshStandardMaterial({
      map: cityMapTexture,
      metalness: 0.14,
      roughness: 0.68,
    });
    const bottomDarkMat = new THREE.MeshStandardMaterial({
      color: 0x05080f,
      metalness: 0.4,
      roughness: 0.7,
    });
    const diskMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(DISK_RADIUS, DISK_RADIUS * 1.025, 0.38, 64),
      [sideDarkMat, topMapMat, bottomDarkMat],
    );
    diskMesh.position.y = -0.19;
    diskMesh.receiveShadow = true;
    turntableGroup.add(diskMesh);

    // 2. Sculpted satin brushed-gold rim around the disk
    const goldRimMat = new THREE.MeshStandardMaterial({
      color: 0xc89f38,
      metalness: 0.84,
      roughness: 0.3,
    });
    const goldRim = new THREE.Mesh(
      new THREE.TorusGeometry(DISK_RADIUS + 0.06, 0.12, 16, 72),
      goldRimMat,
    );
    goldRim.rotation.x = Math.PI / 2;
    goldRim.position.y = 0.02;
    goldRim.castShadow = true;
    turntableGroup.add(goldRim);

    // Subtle glowing emerald inner ring accent along the disk edge
    const innerGlowRing = new THREE.Mesh(
      new THREE.TorusGeometry(DISK_RADIUS - 0.14, 0.028, 8, 64),
      new THREE.MeshBasicMaterial({
        color: 0x10e88a,
        transparent: true,
        opacity: 0.62,
      }),
    );
    innerGlowRing.rotation.x = Math.PI / 2;
    innerGlowRing.position.y = 0.02;
    turntableGroup.add(innerGlowRing);

    // Under-disk ambient emerald glow halo
    const underHalo = new THREE.Mesh(
      new THREE.CircleGeometry(DISK_RADIUS * 1.12, 48),
      new THREE.MeshBasicMaterial({
        color: 0x10e88a,
        transparent: true,
        opacity: 0.09,
        depthWrite: false,
      }),
    );
    underHalo.rotation.x = -Math.PI / 2;
    underHalo.position.y = -0.42;
    turntableGroup.add(underHalo);

    // 3. Sweeping 3D Radar Beam Sector + Expanding Sonar Echo Ring over the city map
    const sweepGroup = new THREE.Group();
    sweepGroup.position.y = 0.032;
    turntableGroup.add(sweepGroup);

    const sweepSectorMat = new THREE.MeshBasicMaterial({
      color: 0x10e88a,
      transparent: true,
      opacity: 0.24,
      side: THREE.DoubleSide,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const sweepSector = new THREE.Mesh(
      new THREE.CircleGeometry(DISK_RADIUS - 0.16, 36, Math.PI / 2 - 0.68, 0.68),
      sweepSectorMat,
    );
    sweepSector.rotation.x = -Math.PI / 2;
    sweepGroup.add(sweepSector);

    // Crisp leading emerald sweep edge of the radar beam
    const leadLineMat = new THREE.MeshBasicMaterial({
      color: 0x34d399,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
    });
    const leadLine = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.015, DISK_RADIUS - 0.16), leadLineMat);
    leadLine.position.set(0, 0.01, -(DISK_RADIUS - 0.16) / 2);
    sweepGroup.add(leadLine);

    // Expanding sonar echo ring on disk
    const sonarRingMat = new THREE.MeshBasicMaterial({
      color: 0x10e88a,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.5,
      depthWrite: false,
    });
    const sonarRing = new THREE.Mesh(new THREE.RingGeometry(0.88, 0.98, 48), sonarRingMat);
    sonarRing.rotation.x = -Math.PI / 2;
    sonarRing.position.y = 0.028;
    turntableGroup.add(sonarRing);

    // 4. Urban Scenery (buildings, instanced trees, golden street lamps, drifting clouds)
    const { sceneryGroup, cloudsGroup } = buildCityScenery3D(quality);
    turntableGroup.add(sceneryGroup);
    turntableGroup.add(cloudsGroup);

    // 5. All 8 Upright Sculptural 3D Category Models around the outer ring
    const contactShadowTex = createContactShadowTexture();
    const categoryClickTargets: THREE.Object3D[] = [];
    const categoryNodes = new Map<
      DiskSculptureId,
      {
        slot: DiskCategorySlot;
        sculpture: THREE.Group;
        padRing: THREE.Mesh;
        plaque: THREE.Sprite;
        group: THREE.Group;
      }
    >();

    const CATEGORY_ORBIT_RADIUS = 4.02;

    for (const slot of DISK_CATEGORY_SLOTS) {
      const rad = (slot.angleDeg * Math.PI) / 180;
      const x = Math.sin(rad) * CATEGORY_ORBIT_RADIUS;
      const z = -Math.cos(rad) * CATEGORY_ORBIT_RADIUS;

      const slotGroup = new THREE.Group();
      slotGroup.position.set(x, 0, z);
      // Face slightly outward around the turntable
      slotGroup.rotation.y = Math.atan2(x, z);

      // Soft radial contact shadow flush on disk
      const shadowDecal = new THREE.Mesh(
        new THREE.PlaneGeometry(1.45, 1.45),
        new THREE.MeshBasicMaterial({
          map: contactShadowTex,
          transparent: true,
          opacity: 0.55,
          depthWrite: false,
        }),
      );
      shadowDecal.rotation.x = -Math.PI / 2;
      shadowDecal.position.y = 0.014;
      slotGroup.add(shadowDecal);

      // Glowing pedestal ring on disk
      const isSelected = activeSculptureRef.current === slot.id;
      const padRing = new THREE.Mesh(
        new THREE.RingGeometry(0.58, 0.68, 28),
        new THREE.MeshBasicMaterial({
          color: isSelected ? 0x10e88a : 0xd4af37,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: isSelected ? 0.92 : 0.45,
          depthWrite: false,
        }),
      );
      padRing.rotation.x = -Math.PI / 2;
      padRing.position.y = 0.022;
      slotGroup.add(padRing);

      // True multi-part 3D sculpture seated at y = 0
      const sculpture = buildCategorySculpture3D(slot.id, slot.accentHex);
      sculpture.scale.setScalar(isSelected ? 1.1 : 0.96);
      slotGroup.add(sculpture);

      // Crisp floating plaque above each 3D category object
      const plaque = createPlaqueSprite(slot.plaqueLabel, isSelected);
      plaque.position.set(0, 1.38, 0);
      slotGroup.add(plaque);

      // Invisible generous hit cylinder for reliable touch & click raycasting
      const hitMesh = new THREE.Mesh(
        new THREE.CylinderGeometry(0.75, 0.75, 1.55, 10),
        new THREE.MeshBasicMaterial({ visible: false }),
      );
      hitMesh.position.y = 0.78;
      hitMesh.userData = { kind: "category", slot };
      slotGroup.add(hitMesh);
      categoryClickTargets.push(hitMesh);

      turntableGroup.add(slotGroup);
      categoryNodes.set(slot.id, { slot, sculpture, padRing, plaque, group: slotGroup });
    }

    // 6. Dynamic Discovered Listings Group (Real listings in Real Mode, Example listings in Example Mode)
    const listingsGroup = new THREE.Group();
    turntableGroup.add(listingsGroup);

    let listingClickTargets: THREE.Object3D[] = [];
    const listingEntryMeta: Array<{
      id: string;
      angleDeg: number;
      group: THREE.Group;
      lockRing: THREE.Mesh;
      beaconBeam: THREE.Mesh;
      isLocked: boolean;
      currentScale: number;
    }> = [];

    function syncDynamicNodes() {
      // Update category active highlight & plaque sprites
      for (const [id, node] of categoryNodes.entries()) {
        const isActive = activeSculptureRef.current === id;
        const padMat = node.padRing.material as THREE.MeshBasicMaterial;
        padMat.color.setHex(isActive ? 0x10e88a : 0xd4af37);
        padMat.opacity = isActive ? 0.95 : 0.45;

        // Swap plaque sprite cleanly
        node.group.remove(node.plaque);
        disposeObjectTree(node.plaque);
        const nextPlaque = createPlaqueSprite(node.slot.plaqueLabel, isActive);
        nextPlaque.position.set(0, 1.38, 0);
        node.group.add(nextPlaque);
        node.plaque = nextPlaque;
      }

      // Rebuild discovered 3D listing structures cleanly
      while (listingsGroup.children.length > 0) {
        const child = listingsGroup.children[0];
        listingsGroup.remove(child);
        disposeObjectTree(child);
      }
      listingClickTargets = [];
      listingEntryMeta.length = 0;

      const items = discoveredListingsRef.current;
      items.forEach((listing, idx) => {
        const { x, z } = polarToDiskXZ(listing.radarAngleDeg, listing.radarRadiusPct, 3.25);
        const isLocked = lockedListingIdRef.current === listing.id;
        const built = buildListingStructure3D({
          listing,
          indexNumber: idx + 1,
          isLocked,
        });
        built.group.position.set(x, 0, z);
        built.group.scale.setScalar(0.15); // Smoothly damps up to 1.0 in render loop
        listingsGroup.add(built.group);
        listingClickTargets.push(built.hitMesh);
        listingEntryMeta.push({
          id: listing.id,
          angleDeg: listing.radarAngleDeg,
          group: built.group,
          lockRing: built.lockRing,
          beaconBeam: built.beaconBeam,
          isLocked,
          currentScale: 0.15,
        });
      });
    }

    syncSceneDynamicRef.current = syncDynamicNodes;
    syncDynamicNodes();

    // Reset camera helper
    resetCameraViewRef.current = () => {
      const rect = mountEl.getBoundingClientRect();
      const pose = computeResponsiveCameraPose(
        Math.max(300, rect.width),
        Math.max(280, rect.height),
      );
      camera.fov = pose.fov;
      camera.position.set(...pose.position);
      camera.updateProjectionMatrix();
      controls.target.set(...pose.target);
      controls.update();
    };

    // Pre-warm shaders once on GPU
    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Raycaster for crisp tap/click & hover feedback
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    let downX = 0;
    let downY = 0;
    let lastHoverTs = 0;

    function setPointerFromEvent(e: PointerEvent) {
      const rect = renderer.domElement.getBoundingClientRect();
      pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    }

    const onPointerDown = (e: PointerEvent) => {
      downX = e.clientX;
      downY = e.clientY;
    };

    const onPointerMove = (e: PointerEvent) => {
      const now = performance.now();
      if (now - lastHoverTs < 65) return;
      lastHoverTs = now;
      setPointerFromEvent(e);
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(
        [...listingClickTargets, ...categoryClickTargets],
        false,
      );
      if (hits.length > 0) {
        const data = hits[0].object.userData;
        renderer.domElement.style.cursor = "pointer";
        if (data.kind === "listing") {
          const found = discoveredListingsRef.current.find((l) => l.id === data.listingId);
          setHoveredLabel(found ? `${found.title} · ${formatBRL(found.price)}` : null);
        } else if (data.kind === "category") {
          setHoveredLabel(`Focar categoria: ${data.slot.plaqueLabel}`);
        }
      } else {
        renderer.domElement.style.cursor = "grab";
        setHoveredLabel(null);
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      const moveDist = Math.hypot(e.clientX - downX, e.clientY - downY);
      if (moveDist > 8) return; // Was a drag/orbit, not a click/tap

      setPointerFromEvent(e);
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(
        [...listingClickTargets, ...categoryClickTargets],
        false,
      );
      if (hits.length === 0) return;

      const data = hits[0].object.userData;
      if (data.kind === "listing") {
        const found = discoveredListingsRef.current.find((l) => l.id === data.listingId);
        if (found) onSelectListingPinRef.current(found);
      } else if (data.kind === "category") {
        onSelectCategorySlotRef.current(data.slot as DiskCategorySlot);
      }
    };

    renderer.domElement.addEventListener("pointerdown", onPointerDown);
    renderer.domElement.addEventListener("pointermove", onPointerMove);
    renderer.domElement.addEventListener("pointerup", onPointerUp);

    // Responsive ResizeObserver keeping full disk unclipped across mobile/tablet/desktop
    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.max(240, Math.floor(entry.contentRect.width));
        const h = Math.max(240, Math.floor(entry.contentRect.height));
        const pose = computeResponsiveCameraPose(w, h);
        camera.fov = pose.fov;
        camera.aspect = w / h;
        camera.position.set(...pose.position);
        camera.updateProjectionMatrix();
        controls.target.set(...pose.target);
        controls.minDistance = pose.minDistance;
        controls.maxDistance = pose.maxDistance;
        controls.update();
        renderer.setSize(w, h, false);
        renderer.render(scene, camera);
      }
    });
    resizeObserver.observe(mountEl);

    // Off-screen & background tab pause to save battery on phones
    let isInViewport = true;
    let isTabVisible = !document.hidden;
    let disposed = false;
    let frameId = 0;

    const intersectionObserver = new IntersectionObserver(
      (entries) => {
        const nowVisible = entries.some((entry) => entry.isIntersecting);
        isInViewport = nowVisible;
        if (nowVisible && !disposed) {
          controls.update();
          renderer.render(scene, camera);
        }
      },
      { threshold: 0.02 },
    );
    intersectionObserver.observe(containerEl);

    const onVisibilityChange = () => {
      isTabVisible = !document.hidden;
    };
    document.addEventListener("visibilitychange", onVisibilityChange);

    // Render loop with elapsed-time delta + software WebGL afterDraw pacing
    let lastTime = performance.now();
    let sweepRad = 0;
    let sonarProgress = 0;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (typeof gl.fenceSync === "function") {
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (disposed) {
            if (sync) gl.deleteSync(sync);
            return;
          }
          const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (state === gl.UNSIGNALED) {
            frameId = window.setTimeout(poll, 8);
          } else {
            if (sync) gl.deleteSync(sync);
            frameId = window.setTimeout(cb, 80);
          }
        };
        frameId = window.setTimeout(poll, 8);
      } else {
        frameId = window.setTimeout(cb, 90);
      }
    }

    function tick() {
      if (disposed) return;

      const now = performance.now();
      const dt = Math.min(0.08, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      if (isInViewport && isTabVisible) {
        // 1. Auto-spin turntable cleanly
        if (isSpinningRef.current) {
          turntableGroup.rotation.y += dt * (isScanningRef.current ? 0.34 : 0.22);
        }

        // 2. Sweep 3D radar beam over the city map disk (faster during active scan)
        const sweepSpeed = isScanningRef.current ? 2.15 : 1.05;
        sweepRad = (sweepRad + dt * sweepSpeed) % (Math.PI * 2);
        sweepGroup.rotation.y = -sweepRad;
        sweepSectorMat.opacity = isScanningRef.current ? 0.34 : 0.19;

        // 3. Expanding sonar echo wave over the city map
        sonarProgress = (sonarProgress + dt * (isScanningRef.current ? 0.72 : 0.34)) % 1;
        const sonarScale = 0.35 + sonarProgress * (DISK_RADIUS - 0.35);
        sonarRing.scale.set(sonarScale, sonarScale, 1);
        sonarRingMat.opacity = (1 - sonarProgress) * (isScanningRef.current ? 0.58 : 0.28);

        // 4. Gently drift 3D clouds above the rim
        for (const cloud of cloudsGroup.children) {
          const ud = cloud.userData as {
            baseAngle: number;
            orbitR: number;
            baseY: number;
            speed: number;
          };
          ud.baseAngle += dt * ud.speed;
          cloud.position.x = Math.cos(ud.baseAngle) * ud.orbitR;
          cloud.position.z = Math.sin(ud.baseAngle) * ud.orbitR;
          cloud.position.y = ud.baseY + Math.sin(now * 0.0012 + ud.orbitR) * 0.08;
        }

        // 5. Smoothly animate active category sculpture scale + gentle float
        for (const [id, node] of categoryNodes.entries()) {
          const isActive = activeSculptureRef.current === id;
          const targetScale = isActive ? 1.12 : 0.96;
          const cur = node.sculpture.scale.x;
          const next = THREE.MathUtils.damp(cur, targetScale, 7, dt);
          node.sculpture.scale.setScalar(next);
          node.sculpture.position.y = isActive ? 0.04 + Math.sin(now * 0.0035) * 0.035 : 0;
        }

        // 6. Animate discovered 3D listing structures (pop-in + beam-pass target lock pulse)
        const beamAngleDeg = (sweepRad * 180) / Math.PI;
        for (const entry of listingEntryMeta) {
          const targetS = entry.isLocked ? 1.16 : 1.0;
          entry.currentScale = THREE.MathUtils.damp(entry.currentScale, targetS, 7, dt);
          entry.group.scale.setScalar(entry.currentScale);

          const beamHit = isBeamPassingTarget(beamAngleDeg, entry.angleDeg, 24);
          const ringScale = entry.isLocked
            ? 1.08 + Math.sin(now * 0.008) * 0.14
            : beamHit
              ? 1.24
              : 1.0;
          entry.lockRing.scale.set(ringScale, ringScale, 1);
          const rMat = entry.lockRing.material as THREE.MeshBasicMaterial;
          rMat.opacity = entry.isLocked ? 0.95 : beamHit ? 0.88 : 0.42;

          const bMat = entry.beaconBeam.material as THREE.MeshBasicMaterial;
          bMat.opacity = entry.isLocked ? 0.8 : beamHit ? 0.68 : 0.3;
        }

        controls.update();
        renderer.render(scene, camera);
      }

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = window.requestAnimationFrame(tick);
      }
    }

    // Draw initial frame immediately and launch loop
    renderer.render(scene, camera);
    if (isSoftwareGl) {
      afterDraw(tick);
    } else {
      frameId = window.requestAnimationFrame(tick);
    }

    return () => {
      disposed = true;
      window.cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      resizeObserver.disconnect();
      intersectionObserver.disconnect();
      document.removeEventListener("visibilitychange", onVisibilityChange);
      controls.removeEventListener("start", onControlsStart);
      renderer.domElement.removeEventListener("pointerdown", onPointerDown);
      renderer.domElement.removeEventListener("pointermove", onPointerMove);
      renderer.domElement.removeEventListener("pointerup", onPointerUp);
      controls.dispose();
      disposeObjectTree(scene);
      contactShadowTex.dispose();
      cityMapTexture.dispose();
      envTarget.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === mountEl) {
        mountEl.removeChild(renderer.domElement);
      }
    };
  }, []);

  const lockedListing =
    discoveredListings.find((item) => item.id === lockedListingId) || null;

  return (
    <section
      ref={containerRef}
      aria-label="Mapa de radar 3D interativo do Radar de compras e revendas PVSR"
      className="relative overflow-hidden rounded-2xl border border-[#D4AF37]/30 bg-[#070B12] p-4 sm:p-5"
    >
      {/* Top Header Strip (never covers the 3D disk) */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium text-[#D4AF37]">
            Mapa 3D interativo · {city} ·{" "}
            {feedMode === "real"
              ? `Fluxo Real (${discoveredListings.length} anúncio${discoveredListings.length === 1 ? "" : "s"} no disco)`
              : `Modo Exemplo (${discoveredListings.length} demonstrações isoladas)`}
          </p>
          <h2 className="mt-0.5 font-display text-lg font-semibold tracking-tight text-white sm:text-2xl">
            Disco 3D — Radar de compras e revendas PVSR
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onToggleSpin}
            aria-pressed={!isSpinning}
            data-testid="toggle-3d-spin-btn"
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#D4AF37]/50 bg-[#0F1724] px-3 py-1.5 text-xs font-semibold text-[#F3C969] transition-colors hover:border-[#10E88A]/60 hover:text-[#10E88A] whitespace-nowrap shrink-0"
          >
            {isSpinning ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            {isSpinning ? "Parar giro" : "Girar"}
          </button>

          <button
            type="button"
            onClick={() => resetCameraViewRef.current?.()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/12 bg-[#0F1724] px-2.5 py-1.5 text-xs font-medium text-[#CBD5E1] transition-colors hover:border-[#10E88A]/50 hover:text-white whitespace-nowrap shrink-0"
            title="Centralizar vista 3D"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Centralizar</span>
          </button>
        </div>
      </div>

      {/* Dedicated Unobstructed 3D WebGL Viewport (full disk visible without clipping on mobile/tablet/PC) */}
      <div
        className="relative mt-3 h-[300px] w-full overflow-hidden rounded-xl border border-white/8 bg-[#05080F] sm:h-[400px] lg:h-[450px]"
        data-testid="turntable-3d-stage"
        data-spinning={isSpinning ? "true" : "false"}
      >
        <div
          ref={canvasMountRef}
          className="h-full w-full"
          aria-label="Cena 3D com disco de cidade, aro dourado, objetos das categorias e anúncios encontrados"
        />

        {webglError && (
          <div className="absolute inset-0 flex items-center justify-center p-6 text-center text-xs text-[#CBD5E1]">
            {webglError}
          </div>
        )}

        {/* Compact Bottom-Left Hint (solid surface, zero backdrop-blur over WebGL) */}
        <div className="pointer-events-none absolute bottom-2.5 left-2.5 max-w-[calc(100%-20px)] overflow-hidden rounded-lg border border-white/12 bg-[#070C14]/92 px-2.5 py-1.5 text-[11px] text-[#CBD5E1]">
          {hoveredLabel ? (
            <span className="block truncate font-semibold text-[#10E88A]">{hoveredLabel}</span>
          ) : lockedListing ? (
            <span className="flex min-w-0 items-center gap-1.5">
              <Crosshair className="h-3 w-3 shrink-0 text-[#10E88A]" />
              <span className="min-w-0 truncate">
                Alvo travado: <strong className="text-white">{lockedListing.title}</strong> ({formatBRL(lockedListing.price)})
              </span>
            </span>
          ) : (
            <span className="flex min-w-0 items-center gap-1.5">
              <Hand className="h-3 w-3 shrink-0 text-[#F3C969]" />
              <span className="min-w-0 truncate">
                Arraste para girar (pausa o giro) · Toque em um objeto 3D ou pino numerado
              </span>
            </span>
          )}
        </div>
      </div>

      {/* Bottom Dock: 8 Category Shortcuts + Numbered Listing Pins Strip */}
      <div className="mt-3 space-y-2.5 border-t border-white/8 pt-3">
        <div className="flex flex-wrap items-center justify-center gap-1.5">
          {DISK_CATEGORY_SLOTS.map((slot) => {
            const active = activeSculptureId === slot.id;
            return (
              <button
                key={slot.id}
                type="button"
                onClick={() => onSelectCategorySlot(slot)}
                aria-pressed={active}
                className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 sm:px-3 ${
                  active
                    ? "border-[#10E88A]/65 bg-[#10E88A]/14 text-[#10E88A]"
                    : "border-white/10 bg-[#0D1420] text-[#A8B3C4] hover:border-[#D4AF37]/45 hover:text-white"
                }`}
              >
                {slot.plaqueLabel}
              </button>
            );
          })}
        </div>

        {/* Clickable Numbered Pins matching the 3D buildings on the disk */}
        {discoveredListings.length > 0 && (
          <div className="flex flex-wrap items-center justify-center gap-1.5 text-[11px]">
            <span className="text-[#94A3B8]">Pinos 3D no disco:</span>
            {discoveredListings.slice(0, 10).map((item, idx) => {
              const isRisky = item.scam.level === "Crítico" || item.scam.level === "Alto";
              const isLocked = lockedListingId === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectListingPin(item)}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-2 py-1 font-medium transition-colors whitespace-nowrap shrink-0 ${
                    isLocked
                      ? "border-[#F3C969] bg-[#D4AF37]/20 text-white"
                      : "border-white/10 bg-[#0D1420] text-[#CBD5E1] hover:border-[#10E88A]/50"
                  }`}
                >
                  <span
                    className={`inline-flex h-4 w-4 items-center justify-center rounded-full font-mono text-[10px] font-bold ${
                      isRisky
                        ? "bg-red-500 text-white"
                        : item.isOpportunity
                          ? "bg-[#10E88A] text-[#04110B]"
                          : "bg-[#F3C969] text-[#06090F]"
                    }`}
                  >
                    {idx + 1}
                  </span>
                  <span className="max-w-[125px] truncate">{item.title}</span>
                  <span className="font-mono text-[#10E88A]">{formatBRL(item.price)}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
};
