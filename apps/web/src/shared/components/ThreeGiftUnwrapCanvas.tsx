import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { pikuSfx } from '../lib/audio-engine.ts';
import { attachPixarStudioEnvironment } from '../../features/stage/character-look.ts';
import { applyTactileObjectRealism, createSoftContactShadow } from '../../features/stage/object-realism.ts';

export interface ThreeGiftUnwrapCanvasProps {
  /** The 3D .glb model hidden inside the gift box */
  rewardModelUrl: string;
  /** Optional custom box model URL (defaults to PIKU_ITEM_GIFT_BOX_V01.glb) */
  boxModelUrl?: string;
  /** Label shown on the unwrap prompt */
  unwrapLabel?: string;
  /** Optional accent color for the burst glow */
  accentHex?: string;
  /** Auto-trigger unwrap immediately (great for holiday daily reward reveals!) */
  autoStart?: boolean;
  /** Callback fired once the 3D gift pops open and reveals the reward */
  onRevealed?: () => void;
}

type UnwrapPhase = 'wrapped' | 'shaking' | 'revealed';

interface ConfettiPiece {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  rotVel: THREE.Vector3;
  life: number;
}

export const ThreeGiftUnwrapCanvas: React.FC<ThreeGiftUnwrapCanvasProps> = ({
  rewardModelUrl,
  boxModelUrl = '/models/PIKU_ITEM_GIFT_BOX_V01.glb',
  unwrapLabel = 'Tap Gift Box to Unwrap!',
  accentHex = '#F59E0B',
  autoStart = false,
  onRevealed,
}) => {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const phaseRef = useRef<UnwrapPhase>('wrapped');
  const phaseTimeRef = useRef<number>(0);
  const [phase, setPhase] = useState<UnwrapPhase>('wrapped');
  const [loading, setLoading] = useState(true);
  const triggerPopFnRef = useRef<(() => void) | null>(null);
  const resetBoxFnRef = useRef<(() => void) | null>(null);
  const onRevealedRef = useRef(onRevealed);
  onRevealedRef.current = onRevealed;

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    setLoading(true);
    phaseRef.current = 'wrapped';
    phaseTimeRef.current = 0;
    setPhase('wrapped');

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#FBF5E9');

    const w = Math.max(1, host.clientWidth);
    const h = Math.max(1, host.clientHeight);
    const camera = new THREE.PerspectiveCamera(36, w / h, 0.05, 50);
    camera.position.set(0, 1.15, 3.15);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(w, h);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.94;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    host.appendChild(renderer.domElement);

    const disposeStudioEnv = attachPixarStudioEnvironment(renderer, scene, 0.34);

    const hemi = new THREE.HemisphereLight('#FFF6E8', '#BCA992', 0.62);
    scene.add(hemi);
    const key = new THREE.DirectionalLight('#FFF2DA', 1.58);
    key.position.set(3.4, 5.4, 4.0);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.normalBias = 0.02;
    scene.add(key);
    const rim = new THREE.DirectionalLight('#C8E2FF', 0.54);
    rim.position.set(-4.0, 2.4, -3.4);
    scene.add(rim);

    const burstLight = new THREE.PointLight(accentHex, 0.0, 6.0);
    burstLight.position.set(0, 0.85, 0.5);
    scene.add(burstLight);

    // Warm satin studio pedestal disc + soft ambient occlusion contact shadow
    const ped = new THREE.Mesh(
      new THREE.CylinderGeometry(0.95, 1.04, 0.11, 36),
      new THREE.MeshPhysicalMaterial({
        color: '#EEDFC5',
        roughness: 0.52,
        sheen: 0.24,
        sheenRoughness: 0.62,
        clearcoat: 0.2,
        clearcoatRoughness: 0.38,
      }),
    );
    ped.receiveShadow = true;
    ped.position.y = -0.055;
    scene.add(ped);

    const contactShadow = createSoftContactShadow(0.7, 0.3);
    contactShadow.position.y = 0.004;
    scene.add(contactShadow);

    const glowRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.88, 0.025, 12, 48),
      new THREE.MeshStandardMaterial({
        color: accentHex,
        emissive: accentHex,
        emissiveIntensity: 0.55,
        roughness: 0.3,
      }),
    );
    glowRing.rotation.x = Math.PI * 0.5;
    glowRing.position.y = 0.015;
    scene.add(glowRing);

    const boxPivot = new THREE.Group();
    scene.add(boxPivot);

    const rewardPivot = new THREE.Group();
    rewardPivot.visible = false;
    rewardPivot.scale.setScalar(0.01);
    scene.add(rewardPivot);

    // Orbiting ambient sparkle motes around the wrapped box
    const sparkleGroup = new THREE.Group();
    scene.add(sparkleGroup);
    const sparkleGeo = new THREE.OctahedronGeometry(0.032, 0);
    const sparkleMat = new THREE.MeshStandardMaterial({
      color: '#FFE066',
      emissive: '#FFC83D',
      emissiveIntensity: 0.9,
      roughness: 0.2,
    });
    const sparkleMotes: Array<{ mesh: THREE.Mesh; ang: number; rad: number; baseY: number; spd: number }> = [];
    for (let i = 0; i < 10; i++) {
      const mesh = new THREE.Mesh(sparkleGeo, sparkleMat);
      const ang = (i / 10) * Math.PI * 2;
      const rad = 0.72 + (i % 3) * 0.14;
      const baseY = 0.35 + (i % 4) * 0.22;
      sparkleGroup.add(mesh);
      sparkleMotes.push({ mesh, ang, rad, baseY, spd: 0.7 + (i % 3) * 0.25 });
    }

    // 3D Confetti Burst System
    const confettiGroup = new THREE.Group();
    scene.add(confettiGroup);
    const confettiPieces: ConfettiPiece[] = [];
    const confettiColors = ['#FF6B8B', '#FFD166', '#4ECDC4', '#A78BFA', '#60A5FA', '#F97316', '#34D399'];
    const confettiGeo = new THREE.BoxGeometry(0.065, 0.02, 0.065);
    const starGeo = new THREE.OctahedronGeometry(0.045, 0);

    const spawnConfettiBurst = () => {
      for (const p of confettiPieces) {
        confettiGroup.remove(p.mesh);
      }
      confettiPieces.length = 0;
      for (let i = 0; i < 64; i++) {
        const col = confettiColors[i % confettiColors.length];
        const mat = new THREE.MeshStandardMaterial({
          color: col,
          emissive: col,
          emissiveIntensity: 0.28,
          roughness: 0.35,
        });
        const mesh = new THREE.Mesh(i % 4 === 0 ? starGeo : confettiGeo, mat);
        mesh.position.set(
          (Math.random() - 0.5) * 0.28,
          0.32 + Math.random() * 0.22,
          (Math.random() - 0.5) * 0.28,
        );
        const angle = Math.random() * Math.PI * 2;
        const radial = 1.1 + Math.random() * 2.3;
        confettiGroup.add(mesh);
        confettiPieces.push({
          mesh,
          vel: new THREE.Vector3(
            Math.cos(angle) * radial,
            2.4 + Math.random() * 2.6,
            Math.sin(angle) * radial,
          ),
          rotVel: new THREE.Vector3(
            (Math.random() - 0.5) * 14,
            (Math.random() - 0.5) * 14,
            (Math.random() - 0.5) * 14,
          ),
          life: 2.2 + Math.random() * 0.9,
        });
      }
    };

    const normalizeIntoGroup = (rootObj: THREE.Object3D, targetGroup: THREE.Group, targetSize: number) => {
      const box = new THREE.Box3().setFromObject(rootObj);
      const size = new THREE.Vector3();
      const center = new THREE.Vector3();
      box.getSize(size);
      box.getCenter(center);
      const maxDim = Math.max(size.x, size.y, size.z, 0.001);
      const s = targetSize / maxDim;
      rootObj.scale.setScalar(s);
      rootObj.position.set(-center.x * s, -box.min.y * s, -center.z * s);
      targetGroup.add(rootObj);
    };

    let disposed = false;
    let loadedCount = 0;
    const markLoaded = () => {
      loadedCount += 1;
      if (!disposed && loadedCount >= 1) setLoading(false);
    };

    const loader = new GLTFLoader();
    loader.load(
      boxModelUrl,
      (gltf) => {
        if (disposed) return;
        applyTactileObjectRealism(gltf.scene, `gift_box_ribbon ${boxModelUrl}`);
        normalizeIntoGroup(gltf.scene, boxPivot, 1.12);
        markLoaded();
      },
      undefined,
      () => {
        if (disposed) return;
        // Fallback sculpted procedural ribbon box if GLB ever fails
        const fb = new THREE.Mesh(
          new THREE.BoxGeometry(0.85, 0.72, 0.85),
          new THREE.MeshStandardMaterial({ color: '#E11D48', roughness: 0.4 }),
        );
        fb.position.y = 0.36;
        boxPivot.add(fb);
        markLoaded();
      },
    );

    loader.load(
      rewardModelUrl,
      (gltf) => {
        if (disposed) return;
        applyTactileObjectRealism(gltf.scene, rewardModelUrl);
        normalizeIntoGroup(gltf.scene, rewardPivot, 1.24);
        markLoaded();
      },
      undefined,
      () => {
        if (disposed) return;
        markLoaded();
      },
    );

    const startUnwrap = () => {
      if (phaseRef.current !== 'wrapped') return;
      phaseRef.current = 'shaking';
      phaseTimeRef.current = 0;
      setPhase('shaking');
      pikuSfx.tap();
    };

    const resetUnwrap = () => {
      phaseRef.current = 'wrapped';
      phaseTimeRef.current = 0;
      setPhase('wrapped');
      boxPivot.visible = true;
      boxPivot.position.set(0, 0, 0);
      boxPivot.rotation.set(0, 0, 0);
      boxPivot.scale.setScalar(1);
      rewardPivot.visible = false;
      rewardPivot.scale.setScalar(0.01);
      rewardPivot.position.set(0, 0, 0);
      sparkleGroup.visible = true;
    };

    triggerPopFnRef.current = startUnwrap;
    resetBoxFnRef.current = resetUnwrap;

    let autoTimer: number | null = null;
    if (autoStart) {
      autoTimer = window.setTimeout(() => {
        if (!disposed) startUnwrap();
      }, 420);
    }

    // Orbit drag + zoom controls (and tap-to-unwrap when wrapped!)
    let yaw = 0.42;
    let pitch = 0.24;
    let dist = 2.95;
    let dragging = false;
    let pointerMoved = 0;
    let lastX = 0;
    let lastY = 0;

    const onDown = (e: PointerEvent) => {
      dragging = true;
      pointerMoved = 0;
      lastX = e.clientX;
      lastY = e.clientY;
      try {
        renderer.domElement.setPointerCapture(e.pointerId);
      } catch {
        // ignore
      }
    };
    const onMove = (e: PointerEvent) => {
      if (!dragging) return;
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      pointerMoved += Math.hypot(dx, dy);
      lastX = e.clientX;
      lastY = e.clientY;
      yaw -= dx * 0.012;
      pitch = Math.max(-0.2, Math.min(1.05, pitch + dy * 0.008));
    };
    const onUp = () => {
      if (dragging && pointerMoved < 8 && phaseRef.current === 'wrapped') {
        startUnwrap();
      }
      dragging = false;
    };
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      dist = Math.max(1.85, Math.min(4.6, dist + e.deltaY * 0.0025));
    };

    const dom = renderer.domElement;
    dom.style.cursor = 'pointer';
    dom.style.touchAction = 'none';
    dom.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    dom.addEventListener('wheel', onWheel, { passive: false });

    const clock = new THREE.Clock();
    let raf = 0;
    let totalT = 0;

    const animate = () => {
      if (disposed) return;
      raf = requestAnimationFrame(animate);
      const dt = Math.min(clock.getDelta(), 0.05);
      totalT += dt;
      phaseTimeRef.current += dt;

      const cur = phaseRef.current;

      if (cur === 'wrapped') {
        // Gentle inviting bounce & subtle anticipation wobble
        const pulse = Math.sin(totalT * 3.2);
        boxPivot.position.y = Math.max(0, Math.sin(totalT * 2.6)) * 0.06;
        boxPivot.rotation.y += dt * 0.55;
        boxPivot.rotation.z = Math.sin(totalT * 4.4) * 0.04;
        boxPivot.scale.set(1 + pulse * 0.025, 1 - pulse * 0.02, 1 + pulse * 0.025);
        glowRing.scale.setScalar(1 + pulse * 0.04);
      } else if (cur === 'shaking') {
        const u = Math.min(1, phaseTimeRef.current / 0.58);
        const shakeFreq = 26 + u * 24;
        const amp = 0.07 + u * 0.14;
        boxPivot.rotation.z = Math.sin(phaseTimeRef.current * shakeFreq) * amp;
        boxPivot.rotation.x = Math.cos(phaseTimeRef.current * shakeFreq * 0.85) * (amp * 0.6);
        boxPivot.position.y = u * 0.14;
        const swell = 1 + u * 0.24;
        boxPivot.scale.set(swell, Math.max(0.75, 1.08 - u * 0.16), swell);
        burstLight.intensity = u * 4.5;
        glowRing.scale.setScalar(1 + u * 0.28);

        if (u >= 1) {
          phaseRef.current = 'revealed';
          phaseTimeRef.current = 0;
          setPhase('revealed');
          pikuSfx.sparkle();
          spawnConfettiBurst();
          boxPivot.visible = false;
          sparkleGroup.visible = false;
          rewardPivot.visible = true;
          rewardPivot.scale.setScalar(0.05);
          rewardPivot.position.y = -0.15;
          burstLight.intensity = 7.0;
          dom.style.cursor = 'grab';
          onRevealedRef.current?.();
        }
      } else if (cur === 'revealed') {
        // Elastic spring rise-and-settle for the newly unwrapped 3D gift!
        const u = Math.min(1, phaseTimeRef.current / 0.72);
        const elastic =
          u >= 1
            ? 1
            : 1 - Math.pow(2, -10 * u) * Math.cos((u * 10 - 0.75) * ((2 * Math.PI) / 3));
        const sc = Math.max(0.05, elastic);
        rewardPivot.scale.setScalar(sc);
        rewardPivot.position.y = (1 - Math.min(1, u * 1.4)) * -0.12 + Math.sin(totalT * 2.2) * 0.03;
        if (!dragging) {
          rewardPivot.rotation.y += dt * 0.65;
        }
        burstLight.intensity = Math.max(0.4, burstLight.intensity * Math.max(0, 1 - dt * 3.2));
        glowRing.scale.setScalar(1.04 + Math.sin(totalT * 2.5) * 0.03);
      }

      // Orbit sparkle motes while wrapped/shaking
      if (sparkleGroup.visible) {
        for (const s of sparkleMotes) {
          const a = s.ang + totalT * s.spd;
          s.mesh.position.set(
            Math.cos(a) * s.rad,
            s.baseY + Math.sin(totalT * 2.8 + s.ang) * 0.08,
            Math.sin(a) * s.rad,
          );
          s.mesh.rotation.y += dt * 2.4;
          s.mesh.rotation.x += dt * 1.8;
        }
      }

      // Animate 3D confetti burst physics
      for (let i = confettiPieces.length - 1; i >= 0; i--) {
        const p = confettiPieces[i];
        p.life -= dt;
        if (p.life <= 0) {
          confettiGroup.remove(p.mesh);
          confettiPieces.splice(i, 1);
          continue;
        }
        p.vel.y -= 5.8 * dt;
        p.vel.x *= Math.max(0, 1 - dt * 0.9);
        p.vel.z *= Math.max(0, 1 - dt * 0.9);
        p.mesh.position.addScaledVector(p.vel, dt);
        if (p.mesh.position.y < 0.02) {
          p.mesh.position.y = 0.02;
          p.vel.y *= -0.35;
          p.vel.x *= 0.7;
          p.vel.z *= 0.7;
        }
        p.mesh.rotation.x += p.rotVel.x * dt;
        p.mesh.rotation.y += p.rotVel.y * dt;
        p.mesh.rotation.z += p.rotVel.z * dt;
        if (p.life < 0.5) {
          p.mesh.scale.setScalar(Math.max(0.01, p.life / 0.5));
        }
      }

      const lookY = 0.58;
      camera.position.set(
        Math.sin(yaw) * Math.cos(pitch) * dist,
        lookY + Math.sin(pitch) * dist,
        Math.cos(yaw) * Math.cos(pitch) * dist,
      );
      camera.lookAt(0, lookY, 0);
      renderer.render(scene, camera);
    };
    animate();

    return () => {
      disposed = true;
      if (autoTimer) window.clearTimeout(autoTimer);
      cancelAnimationFrame(raf);
      dom.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      dom.removeEventListener('wheel', onWheel);
      disposeStudioEnv();
      renderer.dispose();
      if (dom.parentNode) dom.parentNode.removeChild(dom);
    };
  }, [rewardModelUrl, boxModelUrl, accentHex, autoStart]);

  return (
    <div style={{ position: 'relative', borderRadius: 20, overflow: 'hidden', border: '1px solid var(--line)' }}>
      <div ref={hostRef} style={{ width: '100%', height: 270, background: '#FBF5E9' }} />

      {loading && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            background: 'rgba(251, 245, 233, 0.78)',
            fontSize: 12.5,
            fontWeight: 800,
            color: '#171A26',
          }}
        >
          Preparing 3D Gift Box...
        </div>
      )}

      {phase === 'wrapped' && !loading && (
        <div
          style={{
            position: 'absolute',
            bottom: 12,
            left: '50%',
            transform: 'translateX(-50%)',
          }}
        >
          <button
            type="button"
            className="btn-black"
            style={{
              padding: '9px 18px',
              fontSize: 12.5,
              boxShadow: '0 8px 20px rgba(17, 17, 20, 0.24)',
              whiteSpace: 'nowrap',
            }}
            onClick={() => triggerPopFnRef.current?.()}
          >
            🎁 {unwrapLabel}
          </button>
        </div>
      )}

      {phase === 'shaking' && (
        <div
          style={{
            position: 'absolute',
            bottom: 12,
            left: '50%',
            transform: 'translateX(-50%)',
            padding: '6px 14px',
            borderRadius: 999,
            background: 'rgba(23, 26, 38, 0.85)',
            color: '#FFFFFF',
            fontSize: 12,
            fontWeight: 800,
          }}
        >
          ✨ Unwrapping...
        </div>
      )}

      {phase === 'revealed' && (
        <>
          <div
            style={{
              position: 'absolute',
              bottom: 10,
              left: 12,
              padding: '4px 10px',
              borderRadius: 999,
              background: 'rgba(255, 255, 255, 0.88)',
              fontSize: 11,
              fontWeight: 800,
              color: '#171A26',
            }}
          >
            Drag to spin 360° · Scroll to zoom
          </div>
          <button
            type="button"
            onClick={() => resetBoxFnRef.current?.()}
            style={{
              position: 'absolute',
              top: 10,
              right: 10,
              padding: '5px 10px',
              borderRadius: 999,
              border: '1px solid rgba(17,17,20,0.12)',
              background: 'rgba(255, 255, 255, 0.92)',
              fontSize: 11,
              fontWeight: 800,
              color: '#171A26',
              cursor: 'pointer',
            }}
          >
            ↺ Replay Unwrap
          </button>
        </>
      )}
    </div>
  );
};
