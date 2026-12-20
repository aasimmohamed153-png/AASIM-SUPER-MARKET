import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

type FocusView = 'table' | 'jar' | 'bowl';

const _targetPos = new THREE.Vector3();
const _targetLook = new THREE.Vector3();

function createLabelTexture(
  renderer: THREE.WebGLRenderer,
  bgHex: string,
  title: string,
  subtitle: string,
  accentHex: string
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 5;
  ctx.strokeRect(20, 20, canvas.width - 40, canvas.height - 40);

  ctx.fillStyle = accentHex;
  ctx.font = '600 18px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('AASIM SUPER MARKET', 256, 74);

  ctx.fillStyle = bgHex === '#FAF8F3' ? '#063729' : '#FAF8F3';
  ctx.font = '700 40px sans-serif';
  ctx.fillText(title, 256, 138);

  ctx.fillStyle = bgHex === '#FAF8F3' ? '#4B524F' : '#D9CFB7';
  ctx.font = '500 21px sans-serif';
  ctx.fillText(subtitle, 256, 186);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  tex.needsUpdate = true;
  return tex;
}

export function HeroShowcase3D() {
  const mountRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<FocusView>('table');
  const [view, setView] = useState<FocusView>('table');
  const [webglReady, setWebglReady] = useState(true);

  const handleSelectView = (next: FocusView) => {
    setView(next);
    viewRef.current = next;
  };

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = (() => {
      try {
        const probe = document.createElement('canvas').getContext('webgl2');
        if (!probe) return true;
        const ext = probe.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
        const gpu = String(probe.getParameter(param));
        probe.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglReady(false);
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(container.clientWidth || 560, container.clientHeight || 460);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#063729');
    scene.fog = new THREE.Fog('#063729', 9, 20);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(
      34,
      (container.clientWidth || 560) / (container.clientHeight || 460),
      0.1,
      50
    );
    camera.position.set(0.2, 2.35, 6.4);
    const currentLook = new THREE.Vector3(0, 0.72, 0);

    // Warm key + cool hemisphere + subtle gold rim light
    const keyLight = new THREE.DirectionalLight('#FFF3DC', 2.8);
    keyLight.position.set(4.5, 6.5, 4.5);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 16;
    const d = 3.5;
    keyLight.shadow.camera.left = -d;
    keyLight.shadow.camera.right = d;
    keyLight.shadow.camera.top = d;
    keyLight.shadow.camera.bottom = -d;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const hemiLight = new THREE.HemisphereLight('#DCEEE7', '#1C2E26', 0.95);
    scene.add(hemiLight);

    const rimLight = new THREE.DirectionalLight('#D9B979', 1.35);
    rimLight.position.set(-4.5, 3.0, -3.5);
    scene.add(rimLight);

    // Materials
    const brassMat = new THREE.MeshPhysicalMaterial({
      color: '#C6A25E',
      metalness: 0.92,
      roughness: 0.24,
      anisotropy: 0.6,
    });
    const stoneMat = new THREE.MeshStandardMaterial({
      color: '#DED6C6',
      roughness: 0.78,
      metalness: 0.04,
    });
    const ceramicEmeraldMat = new THREE.MeshPhysicalMaterial({
      color: '#0C4F3A',
      roughness: 0.34,
      metalness: 0.06,
      clearcoat: 0.65,
      clearcoatRoughness: 0.25,
    });
    const corkMat = new THREE.MeshStandardMaterial({
      color: '#B18A5D',
      roughness: 0.94,
      metalness: 0.0,
    });
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: '#FFFFFF',
      roughness: 0.08,
      metalness: 0.05,
      transmission: isSoftwareGl ? 0 : 0.85,
      transparent: true,
      opacity: isSoftwareGl ? 0.36 : 1,
      ior: 1.5,
      thickness: 0.5,
      depthWrite: false,
    });
    const amberGlassMat = new THREE.MeshPhysicalMaterial({
      color: '#5A3A15',
      roughness: 0.14,
      metalness: 0.12,
      clearcoat: 0.95,
      clearcoatRoughness: 0.12,
    });
    const mangoMat = new THREE.MeshPhysicalMaterial({
      color: '#D9862B',
      roughness: 0.42,
      metalness: 0.0,
      clearcoat: 0.2,
    });
    const figMat = new THREE.MeshStandardMaterial({
      color: '#46263A',
      roughness: 0.62,
      metalness: 0.0,
    });
    const saffronMat = new THREE.MeshStandardMaterial({
      color: '#A52019',
      roughness: 0.88,
      metalness: 0.0,
    });

    const disposableGeos: THREE.BufferGeometry[] = [];
    const disposableMats: THREE.Material[] = [
      brassMat,
      stoneMat,
      ceramicEmeraldMat,
      corkMat,
      glassMat,
      amberGlassMat,
      mangoMat,
      figMat,
      saffronMat,
    ];
    const disposableTex: THREE.Texture[] = [];

    const heroGroup = new THREE.Group();
    scene.add(heroGroup);

    // 1. Stone & Brushed Brass Pedestal
    const plinthGeo = new THREE.CylinderGeometry(2.35, 2.42, 0.24, 64);
    const plinth = new THREE.Mesh(plinthGeo, stoneMat);
    plinth.position.y = -0.12;
    plinth.receiveShadow = true;
    heroGroup.add(plinth);
    disposableGeos.push(plinthGeo);

    const trimRingGeo = new THREE.TorusGeometry(2.38, 0.025, 16, 96);
    const trimRing = new THREE.Mesh(trimRingGeo, brassMat);
    trimRing.rotation.x = Math.PI / 2;
    trimRing.position.y = -0.02;
    heroGroup.add(trimRing);
    disposableGeos.push(trimRingGeo);

    const outerHaloGeo = new THREE.TorusGeometry(2.68, 0.012, 12, 96);
    const outerHalo = new THREE.Mesh(outerHaloGeo, brassMat);
    outerHalo.rotation.x = Math.PI / 2;
    outerHalo.position.y = -0.18;
    heroGroup.add(outerHalo);
    disposableGeos.push(outerHaloGeo);

    // Soft contact shadow canvas plane on top of plinth
    const shadowCanvas = document.createElement('canvas');
    shadowCanvas.width = 256;
    shadowCanvas.height = 256;
    const sCtx = shadowCanvas.getContext('2d')!;
    const grad = sCtx.createRadialGradient(128, 128, 18, 128, 128, 120);
    grad.addColorStop(0, 'rgba(6, 20, 15, 0.5)');
    grad.addColorStop(1, 'rgba(6, 20, 15, 0)');
    sCtx.fillStyle = grad;
    sCtx.fillRect(0, 0, 256, 256);
    const shadowTex = new THREE.CanvasTexture(shadowCanvas);
    disposableTex.push(shadowTex);
    const shadowMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.72,
    });
    disposableMats.push(shadowMat);
    const shadowPlaneGeo = new THREE.PlaneGeometry(4.4, 4.4);
    const shadowPlane = new THREE.Mesh(shadowPlaneGeo, shadowMat);
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.y = 0.004;
    heroGroup.add(shadowPlane);
    disposableGeos.push(shadowPlaneGeo);

    // 2. Kashmiri Saffron Apothecary Jar (Left Center)
    const jarGroup = new THREE.Group();
    jarGroup.position.set(-0.98, 0, 0.35);
    heroGroup.add(jarGroup);

    const jarProfile = [
      new THREE.Vector2(0, 0),
      new THREE.Vector2(0.46, 0),
      new THREE.Vector2(0.5, 0.08),
      new THREE.Vector2(0.5, 0.92),
      new THREE.Vector2(0.37, 1.08),
      new THREE.Vector2(0.35, 1.24),
    ];
    const jarBodyGeo = new THREE.LatheGeometry(jarProfile, 40);
    const jarBody = new THREE.Mesh(jarBodyGeo, glassMat);
    jarBody.renderOrder = 2;
    jarBody.castShadow = !isSoftwareGl;
    jarGroup.add(jarBody);
    disposableGeos.push(jarBodyGeo);

    // Saffron inner cluster
    const saffronCoreGeo = new THREE.CylinderGeometry(0.38, 0.42, 0.48, 20);
    const saffronCore = new THREE.Mesh(saffronCoreGeo, saffronMat);
    saffronCore.position.y = 0.27;
    jarGroup.add(saffronCore);
    disposableGeos.push(saffronCoreGeo);

    // Cork stopper & brass collar
    const collarGeo = new THREE.TorusGeometry(0.36, 0.024, 12, 48);
    const collar = new THREE.Mesh(collarGeo, brassMat);
    collar.rotation.x = Math.PI / 2;
    collar.position.y = 1.24;
    jarGroup.add(collar);
    disposableGeos.push(collarGeo);

    const corkGeo = new THREE.CylinderGeometry(0.34, 0.31, 0.28, 32);
    const cork = new THREE.Mesh(corkGeo, corkMat);
    cork.position.y = 1.36;
    cork.castShadow = !isSoftwareGl;
    jarGroup.add(cork);
    disposableGeos.push(corkGeo);

    // Procedural Saffron label
    const saffronLabelTex = createLabelTexture(
      renderer,
      '#FAF8F3',
      'SAFFRON',
      'Kashmiri Mongra · 5g',
      '#B58F4B'
    );
    disposableTex.push(saffronLabelTex);
    const saffronLabelMat = new THREE.MeshStandardMaterial({
      map: saffronLabelTex,
      roughness: 0.72,
      metalness: 0.02,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    });
    disposableMats.push(saffronLabelMat);
    const saffronLabelGeo = new THREE.CylinderGeometry(0.506, 0.506, 0.44, 32, 1, true, -0.75, 1.5);
    const saffronLabel = new THREE.Mesh(saffronLabelGeo, saffronLabelMat);
    saffronLabel.position.y = 0.54;
    jarGroup.add(saffronLabel);
    disposableGeos.push(saffronLabelGeo);

    // 3. Emerald Ceramic Bowl with Alphonso Mangoes & Figs (Center Right)
    const bowlGroup = new THREE.Group();
    bowlGroup.position.set(0.36, 0, 0.55);
    heroGroup.add(bowlGroup);

    const bowlProfile = [
      new THREE.Vector2(0, 0.02),
      new THREE.Vector2(0.42, 0.02),
      new THREE.Vector2(0.76, 0.28),
      new THREE.Vector2(0.86, 0.58),
      new THREE.Vector2(0.8, 0.6),
      new THREE.Vector2(0.68, 0.28),
      new THREE.Vector2(0.38, 0.1),
      new THREE.Vector2(0, 0.1),
    ];
    const bowlGeo = new THREE.LatheGeometry(bowlProfile, 48);
    const bowlMesh = new THREE.Mesh(bowlGeo, ceramicEmeraldMat);
    bowlMesh.castShadow = !isSoftwareGl;
    bowlMesh.receiveShadow = true;
    bowlGroup.add(bowlMesh);
    disposableGeos.push(bowlGeo);

    const bowlRimGeo = new THREE.TorusGeometry(0.83, 0.016, 12, 64);
    const bowlRim = new THREE.Mesh(bowlRimGeo, brassMat);
    bowlRim.rotation.x = Math.PI / 2;
    bowlRim.position.y = 0.59;
    bowlGroup.add(bowlRim);
    disposableGeos.push(bowlRimGeo);

    const mangoGeo = new THREE.SphereGeometry(0.28, 28, 24);
    disposableGeos.push(mangoGeo);
    const m1 = new THREE.Mesh(mangoGeo, mangoMat);
    m1.scale.set(1.22, 0.96, 0.98);
    m1.position.set(-0.22, 0.55, 0.05);
    m1.rotation.set(0.2, 0.5, -0.3);
    m1.castShadow = !isSoftwareGl;
    bowlGroup.add(m1);

    const m2 = new THREE.Mesh(mangoGeo, mangoMat);
    m2.scale.set(1.16, 0.94, 0.95);
    m2.position.set(0.26, 0.58, -0.1);
    m2.rotation.set(-0.25, -0.6, 0.35);
    m2.castShadow = !isSoftwareGl;
    bowlGroup.add(m2);

    const figGeo = new THREE.SphereGeometry(0.18, 24, 20);
    disposableGeos.push(figGeo);
    const f1 = new THREE.Mesh(figGeo, figMat);
    f1.scale.set(0.95, 1.18, 0.95);
    f1.position.set(0.16, 0.54, 0.34);
    bowlGroup.add(f1);

    const f2 = new THREE.Mesh(figGeo, figMat);
    f2.scale.set(0.92, 1.12, 0.92);
    f2.position.set(-0.18, 0.62, -0.34);
    bowlGroup.add(f2);

    // 4. Cold-Pressed Olive Oil Carafe (Rear Right)
    const oilGroup = new THREE.Group();
    oilGroup.position.set(1.02, 0, -0.68);
    heroGroup.add(oilGroup);

    const bottleProfile = [
      new THREE.Vector2(0, 0),
      new THREE.Vector2(0.36, 0),
      new THREE.Vector2(0.4, 0.08),
      new THREE.Vector2(0.4, 1.25),
      new THREE.Vector2(0.16, 1.6),
      new THREE.Vector2(0.15, 2.02),
      new THREE.Vector2(0.17, 2.08),
    ];
    const bottleGeo = new THREE.LatheGeometry(bottleProfile, 40);
    const bottleMesh = new THREE.Mesh(bottleGeo, amberGlassMat);
    bottleMesh.castShadow = !isSoftwareGl;
    oilGroup.add(bottleMesh);
    disposableGeos.push(bottleGeo);

    const capGeo = new THREE.CylinderGeometry(0.165, 0.155, 0.2, 24);
    const cap = new THREE.Mesh(capGeo, brassMat);
    cap.position.y = 2.18;
    oilGroup.add(cap);
    disposableGeos.push(capGeo);

    const oilLabelTex = createLabelTexture(
      renderer,
      '#0B3F2E',
      'GOLDEN HOUR',
      'Cold-Pressed EVOO · 500ml',
      '#C6A25E'
    );
    disposableTex.push(oilLabelTex);
    const oilLabelMat = new THREE.MeshStandardMaterial({
      map: oilLabelTex,
      roughness: 0.65,
      metalness: 0.08,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    });
    disposableMats.push(oilLabelMat);
    const oilLabelGeo = new THREE.CylinderGeometry(0.405, 0.405, 0.58, 32, 1, true, -0.78, 1.56);
    const oilLabel = new THREE.Mesh(oilLabelGeo, oilLabelMat);
    oilLabel.position.y = 0.72;
    oilGroup.add(oilLabel);
    disposableGeos.push(oilLabelGeo);

    // 5. Brushed Brass Balance Weights (Front Left Accent)
    const w1Geo = new THREE.CylinderGeometry(0.16, 0.18, 0.34, 24);
    const w1 = new THREE.Mesh(w1Geo, brassMat);
    w1.position.set(-0.62, 0.17, 1.25);
    w1.castShadow = !isSoftwareGl;
    heroGroup.add(w1);
    disposableGeos.push(w1Geo);

    const w2Geo = new THREE.CylinderGeometry(0.1, 0.12, 0.22, 24);
    const w2 = new THREE.Mesh(w2Geo, brassMat);
    w2.position.set(-0.3, 0.11, 1.38);
    heroGroup.add(w2);
    disposableGeos.push(w2Geo);

    // Interactive orbit drag state
    let isDragging = false;
    let prevX = 0;
    let targetRotY = -0.2;
    let currentRotY = -0.2;

    const onPointerDown = (e: PointerEvent) => {
      isDragging = true;
      prevX = e.clientX;
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!isDragging) return;
      const dx = e.clientX - prevX;
      prevX = e.clientX;
      targetRotY += dx * 0.008;
    };
    const onPointerUp = () => {
      isDragging = false;
    };

    const el = renderer.domElement;
    el.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || 560;
      const h = container.clientHeight || 460;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    const clock = new THREE.Clock();
    let frameId = 0;
    let disposed = false;

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.ALREADY_SIGNALED;
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    };

    const tick = () => {
      if (disposed) return;
      const dt = Math.min(clock.getDelta(), 0.05);
      const elapsed = clock.getElapsedTime();

      if (!isDragging) {
        targetRotY += dt * 0.14;
      }
      currentRotY = THREE.MathUtils.damp(currentRotY, targetRotY, 6, dt);
      heroGroup.rotation.y = currentRotY;
      heroGroup.position.y = Math.sin(elapsed * 0.8) * 0.03;

      const mode = viewRef.current;
      if (mode === 'jar') {
        _targetPos.set(-0.9, 1.45, 3.8);
        _targetLook.set(-0.45, 0.72, 0.1);
      } else if (mode === 'bowl') {
        _targetPos.set(0.7, 1.65, 3.85);
        _targetLook.set(0.2, 0.45, 0.25);
      } else {
        _targetPos.set(0.2, 2.35, 6.4);
        _targetLook.set(0, 0.72, 0);
      }

      camera.position.lerp(_targetPos, 1 - Math.exp(-5 * dt));
      currentLook.lerp(_targetLook, 1 - Math.exp(-5 * dt));
      camera.lookAt(currentLook);

      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      el.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('resize', onResize);
      disposableGeos.forEach((g) => g.dispose());
      disposableMats.forEach((m) => m.dispose());
      disposableTex.forEach((t) => t.dispose());
      envTarget.dispose();
      renderer.dispose();
    };
  }, []);

  if (!webglReady) {
    return (
      <div className="relative h-full min-h-[380px] rounded-2xl overflow-hidden bg-[#063729]">
        <img
          src="/src/assets/images/hero_luxury_grocery_1797756726121.jpg"
          alt="Aasim Super Market curated provisions"
          className="w-full h-full object-cover"
          referrerPolicy="no-referrer"
        />
      </div>
    );
  }

  return (
    <div className="relative w-full h-full min-h-[390px] lg:min-h-[470px] rounded-2xl overflow-hidden bg-[#063729] select-none">
      <div ref={mountRef} className="w-full h-full cursor-grab active:cursor-grabbing" />
      {/* Single subtle bottom control strip (no backdrop-blur over WebGL) */}
      <div className="absolute bottom-4 left-4 right-4 flex items-center justify-between gap-2 bg-[#06281E]/90 border border-[#C6A25E]/30 rounded-lg px-3 py-2">
        <span className="text-[11px] font-medium text-[#E8DFC8] truncate">
          Drag to rotate studio display
        </span>
        <div className="flex items-center gap-1 shrink-0">
          {(
            [
              { id: 'table', label: 'Full Table' },
              { id: 'jar', label: 'Saffron' },
              { id: 'bowl', label: 'Harvest' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelectView(item.id)}
              className={`px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                view === item.id
                  ? 'bg-[#C6A25E] text-[#06281E]'
                  : 'text-[#E8DFC8] hover:bg-white/10'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
