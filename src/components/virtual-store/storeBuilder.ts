import * as THREE from 'three';
import {
  createAisleSignTexture,
  createDoorBadgeTexture,
  createFacadeSignTexture,
  createFloorTileTexture,
  createPavingTexture,
} from './storeTextures';

export interface VirtualStoreSceneHandle {
  doorLeft: THREE.Group;
  doorRight: THREE.Group;
  fans: THREE.Group[];
  dispose: () => void;
}

const PRODUCT_PALETTE = [
  0x32105f, // royal purple
  0xd8c3f5, // soft lavender
  0x7138b8, // luxury violet
  0xd97706, // saffron
  0xf8f6fc, // pearl white pack
  0xb91c1c, // spice crimson
  0x4f46e5, // indigo
  0xeab308, // turmeric yellow
  0x6d28d9, // berry pack
  0xffffff, // crisp white box
];

export function buildVirtualStoreScene(
  scene: THREE.Scene,
  options: { isSoftwareGl: boolean; maxAnisotropy: number }
): VirtualStoreSceneHandle {
  const { isSoftwareGl, maxAnisotropy } = options;
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };
  const trackTex = <T extends THREE.Texture>(t: T): T => {
    textures.push(t);
    return t;
  };

  // Warm daytime sky backdrop + matching horizon fog (never a floating box in void)
  scene.background = new THREE.Color(0xe6edf0);
  scene.fog = new THREE.Fog(0xe6edf0, 20, 62);

  // Lighting rig (warm key + cool hemisphere fill + crisp interior ceiling fill)
  const hemi = new THREE.HemisphereLight(0xf3f8ff, 0xcbc2b0, 0.95);
  scene.add(hemi);

  const sunKey = new THREE.DirectionalLight(0xfff3dc, 1.85);
  sunKey.position.set(10, 14, 15);
  sunKey.castShadow = !isSoftwareGl;
  if (!isSoftwareGl) {
    sunKey.shadow.mapSize.set(1024, 1024);
    sunKey.shadow.camera.left = -14;
    sunKey.shadow.camera.right = 14;
    sunKey.shadow.camera.top = 12;
    sunKey.shadow.camera.bottom = -12;
    sunKey.shadow.camera.near = 2;
    sunKey.shadow.camera.far = 42;
    sunKey.shadow.bias = -0.0005;
    sunKey.shadow.normalBias = 0.02;
  }
  scene.add(sunKey);

  const interiorLight1 = new THREE.PointLight(0xfffaf0, 12, 16, 1.4);
  interiorLight1.position.set(0, 3.6, -4.5);
  scene.add(interiorLight1);

  const interiorLight2 = new THREE.PointLight(0xf8fcff, 12, 16, 1.4);
  interiorLight2.position.set(0, 3.6, -10.5);
  scene.add(interiorLight2);

  const facadeGlow = new THREE.PointLight(0xffe7b8, 5.5, 10, 1.6);
  facadeGlow.position.set(0, 3.65, 1.8);
  scene.add(facadeGlow);

  // Shared PBR Materials (varied roughness/metalness between adjacent parts)
  const matEmerald = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x32105f, roughness: 0.42, metalness: 0.14 })
  );
  const matEmeraldDark = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x1d0b38, roughness: 0.52, metalness: 0.18 })
  );
  const matGold = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xd8c3f5, roughness: 0.24, metalness: 0.72 })
  );
  const matIvoryWall = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xf8f6fc, roughness: 0.82, metalness: 0.02 })
  );
  const matInteriorWall = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xfaf9fd, roughness: 0.72, metalness: 0.02 })
  );
  const matCeiling = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xf4f1fa, roughness: 0.86, metalness: 0.0 })
  );
  const matShelfWhite = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xf5f2fa, roughness: 0.45, metalness: 0.18 })
  );
  // Luxury violet metal shelf edge-trim
  const matShelfBlue = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x7138b8, roughness: 0.36, metalness: 0.42 })
  );
  const matRoad = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x454a4d, roughness: 0.92, metalness: 0.0 })
  );
  const matCurb = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xbfb8aa, roughness: 0.88, metalness: 0.0 })
  );
  const matFanBrown = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x463022, roughness: 0.48, metalness: 0.35 })
  );
  const matLedPanel = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xfffdf6,
      emissiveIntensity: 1.5,
      roughness: 0.2,
    })
  );

  // Textured materials
  const tileTex = trackTex(createFloorTileTexture(maxAnisotropy));
  const matFloorTile = trackMat(
    new THREE.MeshStandardMaterial({ map: tileTex, roughness: 0.2, metalness: 0.08 })
  );
  const pavingTex = trackTex(createPavingTexture(maxAnisotropy));
  const matPaving = trackMat(
    new THREE.MeshStandardMaterial({ map: pavingTex, roughness: 0.86, metalness: 0.02 })
  );
  const signTex = trackTex(createFacadeSignTexture(maxAnisotropy));
  const matFacadeSign = trackMat(
    new THREE.MeshStandardMaterial({
      map: signTex,
      emissive: 0x32105f,
      emissiveMap: signTex,
      emissiveIntensity: 0.35,
      roughness: 0.32,
      metalness: 0.15,
    })
  );
  const doorBadgeTex = trackTex(createDoorBadgeTexture(maxAnisotropy));
  const matDoorBadge = trackMat(
    new THREE.MeshBasicMaterial({ map: doorBadgeTex, transparent: true, depthWrite: false })
  );

  // Optical glass material for sliding entrance & storefront bay
  const matGlass = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xeee7f8,
      transparent: true,
      opacity: isSoftwareGl ? 0.34 : 0.28,
      roughness: 0.08,
      metalness: 0.08,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
      depthWrite: false,
    })
  );

  // === 1. OUTDOOR GROUND, SIDEWALK & ROAD ===
  const outerGround = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(140, 120)), matRoad);
  outerGround.rotation.x = -Math.PI / 2;
  outerGround.position.set(0, -0.14, 6);
  outerGround.receiveShadow = true;
  scene.add(outerGround);

  // Sidewalk apron flush in front of store
  const sidewalk = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(28, 0.14, 6.2)), matPaving);
  sidewalk.position.set(0, -0.07, 3.1);
  sidewalk.receiveShadow = true;
  scene.add(sidewalk);

  const curb = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(28, 0.15, 0.22)), matCurb);
  curb.position.set(0, -0.065, 6.25);
  scene.add(curb);

  // Entry welcome mat (offset on Y to avoid Z-fighting)
  const matDoormat = trackMat(new THREE.MeshStandardMaterial({ color: 0x32105f, roughness: 0.94 }));
  const welcomeMat = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.2, 0.025, 1.35)), matDoormat);
  welcomeMat.position.set(0, 0.012, 0.72);
  scene.add(welcomeMat);

  // Flanking planters with InstancedMesh shrubs
  const planterCoords = [-5.8, -4.1, 4.1, 5.8];
  const planterGeo = trackGeo(new THREE.BoxGeometry(1.15, 0.62, 0.78));
  const soilGeo = trackGeo(new THREE.BoxGeometry(1.0, 0.06, 0.64));
  const matSoil = trackMat(new THREE.MeshStandardMaterial({ color: 0x3b2d22, roughness: 0.96 }));
  const goldTrimGeo = trackGeo(new THREE.BoxGeometry(1.19, 0.05, 0.82));

  planterCoords.forEach((px) => {
    const pGroup = new THREE.Group();
    const body = new THREE.Mesh(planterGeo, matEmeraldDark);
    body.position.y = 0.31;
    body.castShadow = !isSoftwareGl;
    body.receiveShadow = true;
    pGroup.add(body);

    const trim = new THREE.Mesh(goldTrimGeo, matGold);
    trim.position.y = 0.6;
    pGroup.add(trim);

    const soil = new THREE.Mesh(soilGeo, matSoil);
    soil.position.y = 0.6;
    pGroup.add(soil);

    pGroup.position.set(px, 0, 1.45);
    scene.add(pGroup);
  });

  // Instanced foliage spheres across planters
  const leafGeo = trackGeo(new THREE.IcosahedronGeometry(0.24, 1));
  const matLeaf = trackMat(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.78 }));
  const foliageCount = planterCoords.length * 10;
  const foliageMesh = new THREE.InstancedMesh(leafGeo, matLeaf, foliageCount);
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  let fIdx = 0;
  planterCoords.forEach((px, pI) => {
    for (let i = 0; i < 10; i++) {
      const rx = ((i * 0.37) % 1 - 0.5) * 0.78;
      const rz = ((i * 0.61) % 1 - 0.5) * 0.42;
      const ry = 0.72 + ((i * 0.23) % 0.26);
      const s = 0.78 + ((i + pI) % 4) * 0.14;
      dummy.position.set(px + rx, ry, 1.45 + rz);
      dummy.scale.set(s, s * 0.9, s);
      dummy.rotation.set(i * 0.4, i * 0.9, 0);
      dummy.updateMatrix();
      foliageMesh.setMatrixAt(fIdx, dummy.matrix);
      color.setHex(i % 3 === 0 ? 0x165b3d : i % 3 === 1 ? 0x0f4931 : 0x24734d);
      foliageMesh.setColorAt(fIdx, color);
      fIdx += 1;
    }
  });
  foliageMesh.instanceMatrix.needsUpdate = true;
  if (foliageMesh.instanceColor) foliageMesh.instanceColor.needsUpdate = true;
  foliageMesh.computeBoundingSphere();
  scene.add(foliageMesh);

  // Subtle brass bollard path lights
  [-3.2, 3.2].forEach((bx) => {
    const post = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.055, 0.065, 0.72, 12)), matEmerald);
    post.position.set(bx, 0.36, 4.4);
    scene.add(post);
    const bulb = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.052, 0.052, 0.1, 12)), matLedPanel);
    bulb.position.set(bx, 0.76, 4.4);
    scene.add(bulb);
    const cap = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.068, 0.068, 0.035, 12)), matGold);
    cap.position.set(bx, 0.82, 4.4);
    scene.add(cap);
  });

  // === 2. BUILDING SHELL & EXTERIOR FACADE ===
  // Main interior floor (bright glossy tile)
  const storeFloor = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(12.2, 0.12, 16.0)), matFloorTile);
  storeFloor.position.set(0, -0.05, -8.0);
  storeFloor.receiveShadow = true;
  scene.add(storeFloor);

  // Interior walls (left, right, back) & ceiling
  const leftWall = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.32, 4.4, 16.2)), matInteriorWall);
  leftWall.position.set(-6.1, 2.2, -8.0);
  scene.add(leftWall);

  const rightWall = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.32, 4.4, 16.2)), matInteriorWall);
  rightWall.position.set(6.1, 2.2, -8.0);
  scene.add(rightWall);

  const backWall = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(12.5, 4.4, 0.32)), matInteriorWall);
  backWall.position.set(0, 2.2, -16.0);
  scene.add(backWall);

  const ceiling = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(12.5, 0.25, 16.2)), matCeiling);
  ceiling.position.set(0, 4.35, -8.0);
  scene.add(ceiling);

  // Exterior side cladding pillars flanking storefront
  const frontLeftPier = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.6, 5.2, 0.5)), matIvoryWall);
  frontLeftPier.position.set(-5.05, 2.6, 0);
  frontLeftPier.castShadow = !isSoftwareGl;
  scene.add(frontLeftPier);

  const frontRightPier = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.6, 5.2, 0.5)), matIvoryWall);
  frontRightPier.position.set(5.05, 2.6, 0);
  frontRightPier.castShadow = !isSoftwareGl;
  scene.add(frontRightPier);

  // Emerald architectural pilasters framing the glass bay
  [-3.68, 3.68].forEach((px) => {
    const pilaster = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.26, 4.5, 0.58)), matEmerald);
    pilaster.position.set(px, 2.25, 0.04);
    scene.add(pilaster);
    const edgeGold = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.05, 4.5, 0.62)), matGold);
    edgeGold.position.set(px > 0 ? px - 0.13 : px + 0.13, 2.25, 0.05);
    scene.add(edgeGold);
  });

  // Neighboring neutral building wings so scene fills wide screens gracefully
  const leftWing = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(8.5, 4.8, 12)), matIvoryWall);
  leftWing.position.set(-10.5, 2.4, -6.0);
  scene.add(leftWing);

  const rightWing = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(8.5, 4.8, 12)), matIvoryWall);
  rightWing.position.set(10.5, 2.4, -6.0);
  scene.add(rightWing);

  // Upper facade fascia & illuminated AASIM SUPER MARKET sign
  const fascia = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(13.0, 2.0, 0.9)), matEmerald);
  fascia.position.set(0, 4.5, 0.25);
  fascia.castShadow = !isSoftwareGl;
  scene.add(fascia);

  const fasciaTopTrim = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(13.14, 0.1, 1.0)), matGold);
  fasciaTopTrim.position.set(0, 5.52, 0.25);
  scene.add(fasciaTopTrim);

  const signBoard = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(8.4, 2.1)), matFacadeSign);
  signBoard.position.set(0, 4.52, 0.72);
  scene.add(signBoard);

  // Projecting emerald & gold entrance canopy
  const canopy = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(8.4, 0.22, 1.85)), matEmeraldDark);
  canopy.position.set(0, 3.42, 0.92);
  canopy.castShadow = !isSoftwareGl;
  scene.add(canopy);

  const canopyGoldLip = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(8.46, 0.06, 1.9)), matGold);
  canopyGoldLip.position.set(0, 3.31, 0.93);
  scene.add(canopyGoldLip);

  // Side display glazing panels (left/right of sliding doors)
  [-2.52, 2.52].forEach((wx) => {
    const windowGlass = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.1, 3.05, 0.04)), matGlass);
    windowGlass.position.set(wx, 1.56, 0.02);
    windowGlass.renderOrder = 2;
    scene.add(windowGlass);

    const lowBar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.16, 0.18, 0.14)), matEmerald);
    lowBar.position.set(wx, 0.09, 0.02);
    scene.add(lowBar);

    const topBar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.16, 0.14, 0.14)), matEmerald);
    topBar.position.set(wx, 3.16, 0.02);
    scene.add(topBar);
  });

  // Door frame lintel & side mullions
  const doorHeader = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.04, 0.22, 0.22)), matEmerald);
  doorHeader.position.set(0, 3.18, 0.03);
  scene.add(doorHeader);
  const doorHeaderGold = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.08, 0.05, 0.26)), matGold);
  doorHeaderGold.position.set(0, 3.07, 0.03);
  scene.add(doorHeaderGold);

  // === 3. ANIMATED DUAL SLIDING GLASS DOORS ===
  const createDoorLeaf = (side: -1 | 1): THREE.Group => {
    const group = new THREE.Group();
    const w = 1.44;
    const h = 3.02;

    const glass = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, h, 0.045)), matGlass);
    glass.position.y = h / 2 + 0.02;
    glass.renderOrder = 3;
    group.add(glass);

    // Gold perimeter stiles & rails
    const stiles = [
      { x: -w / 2 + 0.03, y: h / 2 + 0.02, gw: 0.06, gh: h },
      { x: w / 2 - 0.03, y: h / 2 + 0.02, gw: 0.06, gh: h },
      { x: 0, y: 0.08, gw: w, gh: 0.12 },
      { x: 0, y: h - 0.02, gw: w, gh: 0.09 },
    ];
    stiles.forEach((s) => {
      const m = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(s.gw, s.gh, 0.07)), matGold);
      m.position.set(s.x, s.y, 0);
      group.add(m);
    });

    // Vertical handle bar
    const handle = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.02, 0.02, 0.72, 10)), matGold);
    handle.position.set(side === -1 ? w / 2 - 0.16 : -w / 2 + 0.16, 1.18, 0.09);
    group.add(handle);

    // Decal badge on each door
    const badge = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(0.54, 0.54)), matDoorBadge);
    badge.position.set(0, 1.68, 0.04);
    badge.renderOrder = 4;
    group.add(badge);

    group.position.set(side * (w / 2), 0, 0.05);
    return group;
  };

  const doorLeft = createDoorLeaf(-1);
  const doorRight = createDoorLeaf(1);
  scene.add(doorLeft, doorRight);

  // === 4. CEILING LED PANELS & SPINNING FANS (inspired by real store video) ===
  const ledGeo = trackGeo(new THREE.BoxGeometry(1.1, 0.04, 0.45));
  [-3.2, 0, 3.2].forEach((lx) => {
    [-3.5, -7.8, -12.2].forEach((lz) => {
      const led = new THREE.Mesh(ledGeo, matLedPanel);
      led.position.set(lx, 4.21, lz);
      scene.add(led);
    });
  });

  const fans: THREE.Group[] = [];
  const createCeilingFan = (fx: number, fz: number) => {
    const fanGroup = new THREE.Group();
    const rod = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.025, 0.025, 0.55, 8)), matFanBrown);
    rod.position.y = 3.95;
    fanGroup.add(rod);

    const bladesPivot = new THREE.Group();
    bladesPivot.position.y = 3.68;

    const hub = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.16, 0.14, 0.09, 14)), matFanBrown);
    bladesPivot.add(hub);

    const bladeGeo = trackGeo(new THREE.BoxGeometry(0.86, 0.02, 0.14));
    for (let i = 0; i < 3; i++) {
      const b = new THREE.Mesh(bladeGeo, matFanBrown);
      const angle = (i * Math.PI * 2) / 3;
      b.position.set(Math.cos(angle) * 0.48, 0, Math.sin(angle) * 0.48);
      b.rotation.y = -angle;
      bladesPivot.add(b);
    }

    fanGroup.add(bladesPivot);
    fanGroup.position.set(fx, 0, fz);
    scene.add(fanGroup);
    fans.push(bladesPivot);
  };
  createCeilingFan(0, -5.2);
  createCeilingFan(0, -11.0);

  // === 5. SHELVING RACKS & INSTANCED PRODUCTS ===
  const shelfTransforms: Array<{ x: number; y: number; z: number; rotY: number; sx: number; sy: number; sz: number; color: number }> = [];

  const addShelvingUnit = (
    x: number,
    z: number,
    length: number,
    rotY: number,
    facingSign: 1 | -1
  ) => {
    const group = new THREE.Group();
    const depth = 0.72;
    const height = 2.15;

    // Back panel
    const back = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(length, height, 0.06)), matShelfWhite);
    back.position.set(0, height / 2, -facingSign * (depth / 2));
    group.add(back);

    // Side uprights
    [-length / 2, length / 2].forEach((ux) => {
      const upright = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.06, height, depth)), matShelfWhite);
      upright.position.set(ux, height / 2, 0);
      group.add(upright);
    });

    // 5 shelf tiers with signature royal-blue front edge-trim
    const tiers = [0.22, 0.65, 1.08, 1.51, 1.94];
    tiers.forEach((ty, tierIdx) => {
      const deck = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(length, 0.04, depth)), matShelfWhite);
      deck.position.set(0, ty, 0);
      group.add(deck);

      const trim = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(length + 0.02, 0.065, 0.03)), matShelfBlue);
      trim.position.set(0, ty + 0.005, facingSign * (depth / 2));
      group.add(trim);

      // Compute world positions for instanced grocery cartons
      const itemsPerShelf = Math.max(4, Math.floor(length * 2.2));
      for (let i = 0; i < itemsPerShelf; i++) {
        const localX = -length / 2 + 0.25 + ((length - 0.5) * i) / Math.max(1, itemsPerShelf - 1);
        const hItem = 0.2 + ((i * 7 + tierIdx * 3) % 4) * 0.045;
        const wItem = 0.16 + ((i + tierIdx) % 3) * 0.04;
        const dItem = 0.18 + ((i * 2 + tierIdx) % 3) * 0.04;
        const localZ = facingSign * 0.12;

        const worldX = x + localX * Math.cos(rotY) + localZ * Math.sin(rotY);
        const worldZ = z - localX * Math.sin(rotY) + localZ * Math.cos(rotY);

        shelfTransforms.push({
          x: worldX,
          y: ty + 0.02 + hItem / 2,
          z: worldZ,
          rotY,
          sx: wItem,
          sy: hItem,
          sz: dItem,
          color: PRODUCT_PALETTE[(i + tierIdx * 3 + Math.round(Math.abs(x + z))) % PRODUCT_PALETTE.length],
        });
      }
    });

    group.position.set(x, 0, z);
    group.rotation.y = rotY;
    scene.add(group);
  };

  // Left wall shelving runs (Fresh Produce & Dairy/Bakery)
  addShelvingUnit(-5.55, -5.2, 4.1, Math.PI / 2, 1);
  addShelvingUnit(-5.55, -9.8, 4.1, Math.PI / 2, 1);

  // Right wall shelving runs (Pantry/Spices & Beverages/Coffee)
  addShelvingUnit(5.55, -5.2, 4.1, -Math.PI / 2, 1);
  addShelvingUnit(5.55, -9.8, 4.1, -Math.PI / 2, 1);

  // Back wall shelving runs (Dry Fruits & Daily Essentials)
  addShelvingUnit(-2.6, -15.35, 4.4, 0, 1);
  addShelvingUnit(2.6, -15.35, 4.4, 0, 1);

  // Center low-profile promotional gondola aisle islands (low height keeps sightlines open!)
  addShelvingUnit(-2.0, -7.8, 3.6, Math.PI / 2, -1);
  addShelvingUnit(2.0, -7.8, 3.6, -Math.PI / 2, -1);

  // Single InstancedMesh for ALL shelf items (super fast on Android mobile GPUs!)
  const prodGeo = trackGeo(new THREE.BoxGeometry(1, 1, 1));
  const prodMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.42, metalness: 0.05 }));
  const prodInstanced = new THREE.InstancedMesh(prodGeo, prodMat, shelfTransforms.length);
  shelfTransforms.forEach((item, idx) => {
    dummy.position.set(item.x, item.y, item.z);
    dummy.rotation.set(0, item.rotY, 0);
    dummy.scale.set(item.sx, item.sy, item.sz);
    dummy.updateMatrix();
    prodInstanced.setMatrixAt(idx, dummy.matrix);
    color.setHex(item.color);
    prodInstanced.setColorAt(idx, color);
  });
  prodInstanced.instanceMatrix.needsUpdate = true;
  if (prodInstanced.instanceColor) prodInstanced.instanceColor.needsUpdate = true;
  prodInstanced.computeBoundingSphere();
  scene.add(prodInstanced);

  // Checkout / concierge desk near front-right interior
  const counterGroup = new THREE.Group();
  const deskBody = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.1, 0.96, 0.85)), matEmerald);
  deskBody.position.y = 0.48;
  counterGroup.add(deskBody);
  const deskTop = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.2, 0.07, 0.95)), matIvoryWall);
  deskTop.position.y = 0.99;
  counterGroup.add(deskTop);
  const deskTrim = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.16, 0.05, 0.04)), matGold);
  deskTrim.position.set(0, 0.91, 0.44);
  counterGroup.add(deskTrim);
  const posStand = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.12, 0.25, 0.12)), matFanBrown);
  posStand.position.set(0.45, 1.15, 0.0);
  counterGroup.add(posStand);
  const posScreen = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.42, 0.28, 0.04)), matEmeraldDark);
  posScreen.position.set(0.45, 1.32, 0.02);
  posScreen.rotation.x = -0.15;
  counterGroup.add(posScreen);
  counterGroup.position.set(3.4, 0, -1.9);
  counterGroup.rotation.y = -0.35;
  scene.add(counterGroup);

  // === 6. SUSPENDED OVERHEAD AISLE SIGNAGE ===
  const aisleSigns: Array<{ title: string; ta: string; x: number; y: number; z: number; rotY: number }> = [
    { title: 'Fresh Produce', ta: 'புதிய காய்கறி', x: -4.85, y: 2.85, z: -5.2, rotY: Math.PI / 2 },
    { title: 'Pantry & Spices', ta: 'மளிகை & மசாலா', x: 4.85, y: 2.85, z: -5.2, rotY: -Math.PI / 2 },
    { title: 'Dairy & Bakery', ta: 'பால் & பேக்கரி', x: -4.85, y: 2.85, z: -9.8, rotY: Math.PI / 2 },
    { title: 'Beverages & Coffee', ta: 'காபி & பானங்கள்', x: 4.85, y: 2.85, z: -9.8, rotY: -Math.PI / 2 },
    { title: 'Dry Fruits & Nuts', ta: 'உலர் பழங்கள்', x: -2.6, y: 2.85, z: -14.7, rotY: 0 },
    { title: 'Daily Essentials', ta: 'அன்றாட தேவைகள்', x: 2.6, y: 2.85, z: -14.7, rotY: 0 },
  ];

  const signPlateGeo = trackGeo(new THREE.BoxGeometry(2.1, 0.65, 0.05));
  const rodGeo = trackGeo(new THREE.CylinderGeometry(0.015, 0.015, 1.15, 6));
  aisleSigns.forEach((s) => {
    const tex = trackTex(createAisleSignTexture(s.title, s.ta, maxAnisotropy));
    const faceMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: tex,
        emissive: 0x32105f,
        emissiveMap: tex,
        emissiveIntensity: 0.25,
        roughness: 0.4,
      })
    );
    const signGroup = new THREE.Group();
    const plate = new THREE.Mesh(signPlateGeo, [
      matGold,
      matGold,
      matGold,
      matGold,
      faceMat,
      faceMat,
    ]);
    signGroup.add(plate);
    [-0.75, 0.75].forEach((rx) => {
      const rod = new THREE.Mesh(rodGeo, matGold);
      rod.position.set(rx, 0.9, 0);
      signGroup.add(rod);
    });
    signGroup.position.set(s.x, s.y, s.z);
    signGroup.rotation.y = s.rotY;
    scene.add(signGroup);
  });

  const dispose = () => {
    geometries.forEach((g) => g.dispose());
    materials.forEach((m) => m.dispose());
    textures.forEach((t) => t.dispose());
  };

  return { doorLeft, doorRight, fans, dispose };
}
