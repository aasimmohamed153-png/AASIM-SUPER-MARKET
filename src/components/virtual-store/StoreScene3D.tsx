import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { buildVirtualStoreScene } from './storeBuilder';
import {
  CATEGORY_HOTSPOTS,
  ENTRY_WAYPOINT,
  EXTERIOR_VIEW,
  STORE_STOPS,
  type StoreViewPhase,
} from './storeConstants';

interface StoreScene3DProps {
  phase: StoreViewPhase;
  activeStopId: string;
  resetSignal: number;
  language: 'en' | 'ta';
  onEntered: () => void;
  onSelectCategory: (categoryId: string) => void;
  onWebGLUnavailable: () => void;
}

// Pre-allocated math helpers outside render loop to avoid GC spikes
const _proj = new THREE.Vector3();
const _camForward = new THREE.Vector3();
const _toHotspot = new THREE.Vector3();
const _targetPos = new THREE.Vector3();
const _targetLook = new THREE.Vector3();

function detectWebGL(): { supported: boolean; isSoftwareGl: boolean } {
  if (typeof window === 'undefined') return { supported: false, isSoftwareGl: true };
  try {
    const probe = document.createElement('canvas');
    const gl = (probe.getContext('webgl2') ||
      probe.getContext('webgl') ||
      probe.getContext('experimental-webgl')) as WebGLRenderingContext | null;
    if (!gl) return { supported: false, isSoftwareGl: true };
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return {
      supported: true,
      isSoftwareGl: /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu),
    };
  } catch {
    return { supported: false, isSoftwareGl: true };
  }
}

export function StoreScene3D({
  phase,
  activeStopId,
  resetSignal,
  language,
  onEntered,
  onSelectCategory,
  onWebGLUnavailable,
}: StoreScene3DProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const hotspotRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  // Keep latest React props in refs so WebGL canvas never remounts on UI state change
  const phaseRef = useRef<StoreViewPhase>(phase);
  const activeStopRef = useRef<string>(activeStopId);
  const onEnteredRef = useRef(onEntered);
  const onUnavailableRef = useRef(onWebGLUnavailable);

  phaseRef.current = phase;
  activeStopRef.current = activeStopId;
  onEnteredRef.current = onEntered;
  onUnavailableRef.current = onWebGLUnavailable;

  // Imperative transition trigger stored in ref
  const transitionTriggerRef = useRef<{
    moveToStop: (stopId: string) => void;
    moveToExterior: () => void;
    startEntry: () => void;
  } | null>(null);

  useEffect(() => {
    const t = transitionTriggerRef.current;
    if (!t) return;
    if (phase === 'exterior') {
      t.moveToExterior();
    } else if (phase === 'entering') {
      t.startEntry();
    } else if (phase === 'interior') {
      t.moveToStop(activeStopId);
    }
  }, [phase, activeStopId, resetSignal]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const webgl = detectWebGL();
    if (!webgl.supported) {
      onUnavailableRef.current();
      return;
    }

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !webgl.isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      onUnavailableRef.current();
      return;
    }

    const isSoftwareGl = webgl.isSoftwareGl;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    // Lower pixel ratio cap on mobile GPUs / software WebGL for smooth Android performance
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 1.75));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.touchAction = 'none';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTarget = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    pmremGenerator.dispose();

    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);
    const camera = new THREE.PerspectiveCamera(width < 640 ? 64 : 56, width / height, 0.1, 120);
    camera.position.set(...EXTERIOR_VIEW.position);
    camera.lookAt(...EXTERIOR_VIEW.target);

    const maxAniso = isSoftwareGl ? 1 : Math.min(renderer.capabilities.getMaxAnisotropy(), 4);
    const store = buildVirtualStoreScene(scene, {
      isSoftwareGl,
      maxAnisotropy: maxAniso,
    });

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Camera state (exterior orbit vs interior drag-to-look)
    let doorOpenProgress = 0; // 0 = closed, 1 = fully open
    let enteringTimer = 0;
    let transitioning = false;

    const currentPos = new THREE.Vector3(...EXTERIOR_VIEW.position);
    const desiredPos = new THREE.Vector3(...EXTERIOR_VIEW.position);
    const currentLook = new THREE.Vector3(...EXTERIOR_VIEW.target);
    const desiredLook = new THREE.Vector3(...EXTERIOR_VIEW.target);

    // Drag-to-look Euler angles
    let yaw = 0; // 0 looks toward -Z
    let pitch = 0;
    let exteriorAngle = 0.04;
    let exteriorPitch = 0.02;

    const syncAnglesFromLook = () => {
      const dx = desiredLook.x - desiredPos.x;
      const dy = desiredLook.y - desiredPos.y;
      const dz = desiredLook.z - desiredPos.z;
      const horiz = Math.max(0.001, Math.hypot(dx, dz));
      yaw = Math.atan2(-dx, -dz);
      pitch = Math.atan2(dy, horiz);
      pitch = THREE.MathUtils.clamp(pitch, -0.45, 0.42);
    };

    const updateLookFromAngles = () => {
      const dist = 5;
      desiredLook.set(
        desiredPos.x - Math.sin(yaw) * Math.cos(pitch) * dist,
        desiredPos.y + Math.sin(pitch) * dist,
        desiredPos.z - Math.cos(yaw) * Math.cos(pitch) * dist
      );
    };

    transitionTriggerRef.current = {
      moveToExterior: () => {
        transitioning = true;
        exteriorAngle = 0.04;
        exteriorPitch = 0.02;
        desiredPos.set(...EXTERIOR_VIEW.position);
        desiredLook.set(...EXTERIOR_VIEW.target);
      },
      startEntry: () => {
        enteringTimer = 0;
        transitioning = true;
        desiredPos.set(...ENTRY_WAYPOINT.position);
        desiredLook.set(...ENTRY_WAYPOINT.target);
        syncAnglesFromLook();
      },
      moveToStop: (stopId: string) => {
        const stop = STORE_STOPS.find((s) => s.id === stopId) || STORE_STOPS[0];
        transitioning = true;
        desiredPos.set(...stop.position);
        desiredLook.set(...stop.lookAt);
        syncAnglesFromLook();
      },
    };

    // Unified Pointer drag controls (works identically for mouse & Android touch!)
    let dragging = false;
    let lastX = 0;
    let lastY = 0;

    const onPointerDown = (e: PointerEvent) => {
      if (phaseRef.current === 'entering') return;
      dragging = true;
      lastX = e.clientX;
      lastY = e.clientY;
      transitioning = false;
      renderer.domElement.setPointerCapture?.(e.pointerId);
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!dragging) return;
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;

      if (phaseRef.current === 'exterior') {
        exteriorAngle = THREE.MathUtils.clamp(exteriorAngle - dx * 0.0055, -0.52, 0.52);
        exteriorPitch = THREE.MathUtils.clamp(exteriorPitch + dy * 0.003, -0.06, 0.28);
        const radius = 11.4;
        desiredPos.set(
          Math.sin(exteriorAngle) * radius,
          2.25 + exteriorPitch * 4.2,
          Math.cos(exteriorAngle) * radius
        );
        desiredLook.set(0, 2.15, 0);
      } else if (phaseRef.current === 'interior') {
        yaw += dx * 0.0052;
        pitch = THREE.MathUtils.clamp(pitch - dy * 0.0042, -0.45, 0.42);
        updateLookFromAngles();
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      dragging = false;
      try {
        renderer.domElement.releasePointerCapture?.(e.pointerId);
      } catch {
        // ignore if already released
      }
    };

    const onContextLost = (e: Event) => {
      e.preventDefault();
      onUnavailableRef.current();
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('pointercancel', onPointerUp);
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);

    const onResize = () => {
      if (!container) return;
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.fov = w < 640 ? 64 : 56;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    renderer.setSize(width, height);
    window.addEventListener('resize', onResize);

    // Pause animation when tab hidden to save mobile battery
    let disposed = false;
    let frameId = 0;
    let lastTime = performance.now();

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = typeof gl.fenceSync === 'function' ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
      gl.flush();
      if (!sync) {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      const poll = () => {
        if (disposed) {
          gl.deleteSync(sync);
          return;
        }
        const state = gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 6);
        } else {
          gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 6);
    }

    const animate = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      const curPhase = phaseRef.current;

      // Doors smoothly slide open during entry & while inside, close outside
      const targetDoor = curPhase === 'exterior' ? 0 : 1;
      doorOpenProgress = THREE.MathUtils.damp(doorOpenProgress, targetDoor, 3.2, dt);
      const slideOffset = doorOpenProgress * 1.38;
      store.doorLeft.position.x = -0.72 - slideOffset;
      store.doorRight.position.x = 0.72 + slideOffset;

      // Gentle ceiling fan spin inside the store
      store.fans.forEach((fan, idx) => {
        fan.rotation.y += dt * (idx === 0 ? 1.5 : -1.35);
      });

      // Handle smooth entry sequence: doors begin opening -> camera glides inside
      if (curPhase === 'entering') {
        enteringTimer += dt;
        const speed = enteringTimer > 0.35 ? 2.4 : 0.7;
        _targetPos.set(...ENTRY_WAYPOINT.position);
        _targetLook.set(...ENTRY_WAYPOINT.target);
        currentPos.x = THREE.MathUtils.damp(currentPos.x, _targetPos.x, speed, dt);
        currentPos.y = THREE.MathUtils.damp(currentPos.y, _targetPos.y, speed, dt);
        currentPos.z = THREE.MathUtils.damp(currentPos.z, _targetPos.z, speed, dt);
        currentLook.x = THREE.MathUtils.damp(currentLook.x, _targetLook.x, speed, dt);
        currentLook.y = THREE.MathUtils.damp(currentLook.y, _targetLook.y, speed, dt);
        currentLook.z = THREE.MathUtils.damp(currentLook.z, _targetLook.z, speed, dt);

        if (currentPos.distanceTo(_targetPos) < 0.22 && enteringTimer > 1.35) {
          transitioning = false;
          desiredPos.copy(_targetPos);
          desiredLook.copy(_targetLook);
          syncAnglesFromLook();
          onEnteredRef.current();
        }
      } else {
        const dampLambda = transitioning ? 3.5 : isSoftwareGl ? 18 : 7.5;
        currentPos.x = THREE.MathUtils.damp(currentPos.x, desiredPos.x, dampLambda, dt);
        currentPos.y = THREE.MathUtils.damp(currentPos.y, desiredPos.y, dampLambda, dt);
        currentPos.z = THREE.MathUtils.damp(currentPos.z, desiredPos.z, dampLambda, dt);
        currentLook.x = THREE.MathUtils.damp(currentLook.x, desiredLook.x, dampLambda, dt);
        currentLook.y = THREE.MathUtils.damp(currentLook.y, desiredLook.y, dampLambda, dt);
        currentLook.z = THREE.MathUtils.damp(currentLook.z, desiredLook.z, dampLambda, dt);
        if (transitioning && currentPos.distanceTo(desiredPos) < 0.05) {
          transitioning = false;
        }
      }

      camera.position.copy(currentPos);
      camera.lookAt(currentLook);

      renderer.render(scene, camera);

      // Project interactive category hotspot buttons without triggering React re-renders
      const showHotspots = curPhase === 'interior';
      const cw = container.clientWidth;
      const ch = container.clientHeight;
      camera.getWorldDirection(_camForward);

      CATEGORY_HOTSPOTS.forEach((spot) => {
        const el = hotspotRefs.current[spot.categoryId];
        if (!el) return;
        if (!showHotspots) {
          el.style.opacity = '0';
          el.style.pointerEvents = 'none';
          return;
        }
        _proj.set(...spot.hotspotPos);
        _toHotspot.copy(_proj).sub(camera.position);
        const dist = _toHotspot.length();
        const inFront = _toHotspot.dot(_camForward) > 0.25 && dist < 17;
        _proj.project(camera);

        if (!inFront || _proj.x < -0.92 || _proj.x > 0.92 || _proj.y < -0.78 || _proj.y > 0.8) {
          el.style.opacity = '0';
          el.style.pointerEvents = 'none';
          return;
        }

        const sx = (_proj.x * 0.5 + 0.5) * cw;
        const sy = (-_proj.y * 0.5 + 0.5) * ch;
        el.style.transform = `translate3d(${sx}px, ${sy}px, 0) translate(-50%, -50%)`;
        el.style.opacity = '1';
        el.style.pointerEvents = 'auto';
      });

      if (isSoftwareGl) {
        afterDraw(animate);
      } else {
        frameId = requestAnimationFrame(animate);
      }
    };

    animate();

    return () => {
      disposed = true;
      transitionTriggerRef.current = null;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', onResize);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('pointercancel', onPointerUp);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      store.dispose();
      envTarget.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div className="relative w-full h-full overflow-hidden select-none">
      {/* Isolated WebGL mount container */}
      <div ref={mountRef} className="w-full h-full cursor-grab active:cursor-grabbing" />

      {/* Projected 3D Category Hotspots (positioned directly via refs, zero backdrop-blur!) */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden z-10">
        {CATEGORY_HOTSPOTS.map((spot) => {
          const isSelected = activeStopId === spot.categoryId;
          return (
            <button
              key={spot.categoryId}
              ref={(node) => {
                hotspotRefs.current[spot.categoryId] = node;
              }}
              type="button"
              onClick={() => onSelectCategory(spot.categoryId)}
              style={{ opacity: 0, pointerEvents: 'none', top: 0, left: 0 }}
              className={`absolute px-3 py-1.5 rounded-full text-[11px] font-semibold border shadow-md whitespace-nowrap cursor-pointer transition-colors ${
                isSelected
                  ? 'bg-[#C6A25E] text-[#063729] border-[#FAF8F3]'
                  : 'bg-[#063729]/92 text-[#FAF8F3] border-[#C6A25E] hover:bg-[#0B4F3B]'
              }`}
            >
              {language === 'ta' ? spot.labelTa : spot.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
