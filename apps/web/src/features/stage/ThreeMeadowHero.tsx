import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MEADOW_ACTORS, type AnimationClipName } from './models.constants.ts';
import {
  applyPixarCharacterLook,
  attachPixarStudioEnvironment,
  createCharacterBlinkRig,
  updateCharacterBlinkRig,
  type CharacterBlinkRig,
} from './character-look.ts';

interface ThreeMeadowHeroProps {
  onPetTap?: (line: string) => void;
}

interface LoadedActor {
  id: string;
  root: THREE.Group;
  mixer: THREE.AnimationMixer;
  blinkRig: CharacterBlinkRig;
  actions: Partial<Record<AnimationClipName, THREE.AnimationAction>>;
  current: AnimationClipName;
  defaultAnim: AnimationClipName;
  tapAnim: AnimationClipName;
  tapLine: string;
  basePos: [number, number, number];
  baseRotY: number;
  baseScale: number;
  popProgress: number;
  phaseOffset: number;
  jumpBoost: number;
  resetTimer?: number;
}

function createSkyDome(topHex: string, midHex: string, botHex: string): THREE.Mesh {
  const geo = new THREE.SphereGeometry(42, 32, 24);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uTop: { value: new THREE.Color(topHex) },
      uMid: { value: new THREE.Color(midHex) },
      uBot: { value: new THREE.Color(botHex) },
    },
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uTop;
      uniform vec3 uMid;
      uniform vec3 uBot;
      varying vec3 vWorldPos;
      void main() {
        float h = normalize(vWorldPos).y;
        vec3 col = h > 0.0
          ? mix(uMid, uTop, smoothstep(0.0, 0.65, h))
          : mix(uMid, uBot, smoothstep(0.0, 0.45, -h));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  return new THREE.Mesh(geo, mat);
}

function buildStylizedMeadow(scene: THREE.Scene) {
  const envGroup = new THREE.Group();

  // Main sunlit rolling meadow mound
  const groundMat = new THREE.MeshStandardMaterial({
    color: '#B6DF9B',
    roughness: 0.94,
    metalness: 0.0,
  });
  const groundGeo = new THREE.CylinderGeometry(8.5, 9.5, 0.8, 64);
  const ground = new THREE.Mesh(groundGeo, groundMat);
  ground.position.set(0, -0.4, 0);
  ground.receiveShadow = true;
  envGroup.add(ground);

  // Soft storybook background rolling hills
  const hillSpecs: Array<{ pos: [number, number, number]; scale: [number, number, number]; color: string }> = [
    { pos: [-5.5, -1.35, -5.8], scale: [5.8, 2.2, 4.2], color: '#A5D687' },
    { pos: [5.4, -1.45, -6.2], scale: [6.4, 2.3, 4.5], color: '#9BD07D' },
    { pos: [0.0, -1.8, -8.5], scale: [9.2, 2.6, 4.6], color: '#AEDB94' },
    { pos: [-8.5, -1.6, -2.5], scale: [4.2, 1.9, 4.2], color: '#C1E6A7' },
    { pos: [8.5, -1.6, -2.5], scale: [4.4, 1.9, 4.4], color: '#BBE2A2' },
  ];
  const hillGeo = new THREE.SphereGeometry(1, 32, 20);
  for (const h of hillSpecs) {
    const m = new THREE.Mesh(
      hillGeo,
      new THREE.MeshStandardMaterial({ color: h.color, roughness: 0.96, metalness: 0 }),
    );
    m.position.set(...h.pos);
    m.scale.set(...h.scale);
    m.receiveShadow = true;
    envGroup.add(m);
  }

  // Soft sunlit stepping path circle in foreground
  const pathMat = new THREE.MeshStandardMaterial({ color: '#F3E7CF', roughness: 0.96 });
  const pathCenter = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.55, 0.03, 40), pathMat);
  pathCenter.position.set(0, 0.002, 0.55);
  pathCenter.receiveShadow = true;
  envGroup.add(pathCenter);

  // Stylized 5-petal storybook blossoms & lush grass tufts (no lollipop mushrooms!)
  const petalColors = ['#FFF1A8', '#FFC8DD', '#D8CCFF', '#FFFFFF', '#FFD8A8'];
  const centerMat = new THREE.MeshStandardMaterial({ color: '#F5B82E', roughness: 0.72 });
  const petalGeo = new THREE.SphereGeometry(0.032, 8, 6);
  const centerGeo = new THREE.SphereGeometry(0.022, 8, 6);
  const bushGeo = new THREE.SphereGeometry(0.22, 14, 10);
  const bushMat = new THREE.MeshStandardMaterial({ color: '#94CC76', roughness: 0.95 });

  // Soft decorative clover bushes along outer edges
  const bushSpots: Array<[number, number, number]> = [
    [-2.8, -0.9, 1.3], [2.85, -0.85, 1.25], [-2.55, 0.95, 0.9], [2.6, 0.9, 0.95],
    [-0.1, -2.0, 1.4], [-1.9, -1.85, 1.15], [1.95, -1.8, 1.2],
  ];
  for (const [bx, bz, bs] of bushSpots) {
    const b = new THREE.Group();
    const m1 = new THREE.Mesh(bushGeo, bushMat);
    m1.scale.set(1.25 * bs, 0.72 * bs, 1.0 * bs);
    m1.position.y = 0.08 * bs;
    const m2 = new THREE.Mesh(bushGeo, bushMat);
    m2.scale.set(0.85 * bs, 0.65 * bs, 0.85 * bs);
    m2.position.set(0.18 * bs, 0.1 * bs, 0.08 * bs);
    b.add(m1, m2);
    b.position.set(bx, 0, bz);
    envGroup.add(b);
  }

  // Low nestled 5-petal clover blossoms resting right on the grass
  const flowerSpots: Array<[number, number]> = [
    [-2.2, 0.95], [-1.85, 1.32], [-1.2, 1.48], [1.25, 1.44], [1.95, 1.2],
    [2.3, 0.6], [-2.35, -0.15], [2.38, -0.18], [-0.05, -0.35], [-1.75, -1.25],
    [1.72, -1.2], [0.15, -1.35],
  ];
  flowerSpots.forEach(([fx, fz], idx) => {
    const f = new THREE.Group();
    const pMat = new THREE.MeshStandardMaterial({
      color: petalColors[idx % petalColors.length],
      roughness: 0.76,
    });
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * Math.PI * 2;
      const p = new THREE.Mesh(petalGeo, pMat);
      p.position.set(Math.cos(a) * 0.036, 0.022, Math.sin(a) * 0.036);
      p.scale.set(1.0, 0.45, 1.0);
      f.add(p);
    }
    const c = new THREE.Mesh(centerGeo, centerMat);
    c.position.y = 0.028;
    c.scale.set(1, 0.55, 1);
    f.add(c);
    f.position.set(fx, 0.005, fz);
    envGroup.add(f);
  });

  // Soft stylized puffy clouds drifting across the sky
  const clouds: THREE.Group[] = [];
  const cloudMat = new THREE.MeshStandardMaterial({
    color: '#FFFFFF',
    roughness: 0.95,
    metalness: 0,
    emissive: '#FFF9F0',
    emissiveIntensity: 0.18,
  });
  const puffGeo = new THREE.SphereGeometry(1, 16, 12);
  const cloudSpecs: Array<{ pos: [number, number, number]; scale: number }> = [
    { pos: [-5.5, 4.4, -9.5], scale: 0.85 },
    { pos: [4.8, 4.9, -10.5], scale: 1.05 },
    { pos: [-1.2, 5.4, -12.0], scale: 0.95 },
    { pos: [8.4, 3.8, -8.5], scale: 0.72 },
  ];
  for (const cs of cloudSpecs) {
    const cg = new THREE.Group();
    const offsets: Array<[number, number, number, number]> = [
      [0, 0, 0, 0.9],
      [-0.75, -0.15, 0.1, 0.68],
      [0.78, -0.12, -0.05, 0.72],
      [0.25, 0.28, -0.1, 0.65],
    ];
    for (const [ox, oy, oz, r] of offsets) {
      const puff = new THREE.Mesh(puffGeo, cloudMat);
      puff.position.set(ox, oy, oz);
      puff.scale.set(r * 1.2, r * 0.78, r * 0.85);
      cg.add(puff);
    }
    cg.position.set(...cs.pos);
    cg.scale.setScalar(cs.scale);
    envGroup.add(cg);
    clouds.push(cg);
  }

  // Floating golden sunlit fireflies / fairy motes
  const moteCount = 34;
  const motePos = new Float32Array(moteCount * 3);
  for (let i = 0; i < moteCount; i++) {
    motePos[i * 3] = (Math.random() - 0.5) * 6.5;
    motePos[i * 3 + 1] = 0.4 + Math.random() * 2.8;
    motePos[i * 3 + 2] = (Math.random() - 0.5) * 4.5;
  }
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
  const moteMat = new THREE.PointsMaterial({
    color: '#FFE07A',
    size: 0.08,
    transparent: true,
    opacity: 0.85,
  });
  const motes = new THREE.Points(moteGeo, moteMat);
  envGroup.add(motes);

  scene.add(envGroup);
  return { clouds, motes };
}

export const ThreeMeadowHero: React.FC<ThreeMeadowHeroProps> = ({ onPetTap }) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [loadedCount, setLoadedCount] = useState(0);
  const onPetTapRef = useRef(onPetTap);
  onPetTapRef.current = onPetTap;

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let disposed = false;
    const scene = new THREE.Scene();
    scene.fog = new THREE.Fog('#EEF7EE', 10.5, 28);

    const sky = createSkyDome('#BBE4FF', '#EEF8FF', '#FFF6E5');
    scene.add(sky);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.94;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    const disposeStudioEnv = attachPixarStudioEnvironment(renderer, scene, 0.24);

    const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 100);

    // Balanced warm 2.5D studio lighting with rich shadow depth
    const hemi = new THREE.HemisphereLight('#FFF8EC', '#9EC286', 0.66);
    scene.add(hemi);

    const key = new THREE.DirectionalLight('#FFF3DC', 1.42);
    key.position.set(3.2, 6.2, 4.6);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.camera.near = 1;
    key.shadow.camera.far = 18;
    key.shadow.camera.left = -4.2;
    key.shadow.camera.right = 4.2;
    key.shadow.camera.top = 3.5;
    key.shadow.camera.bottom = -2.5;
    key.shadow.bias = -0.0005;
    scene.add(key);

    const fill = new THREE.DirectionalLight('#DCEEFF', 0.62);
    fill.position.set(-4.2, 3.0, 2.2);
    scene.add(fill);

    const rim = new THREE.DirectionalLight('#FFE7B8', 0.75);
    rim.position.set(0.0, 3.6, -4.5);
    scene.add(rim);

    const { clouds, motes } = buildStylizedMeadow(scene);

    const actors: LoadedActor[] = [];
    const loader = new GLTFLoader();

    const getCameraFraming = () => {
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      const aspect = w / Math.max(h, 1);
      const isPortrait = aspect < 0.95;
      // Dynamically pull back on narrow phones so Spring Bunny, Royal Alicorn & friends fit cleanly inside!
      const fov = isPortrait ? 46 : 34;
      const baseZ = isPortrait ? Math.min(6.4, Math.max(4.6, 3.05 / Math.max(aspect, 0.45))) : 4.5;
      const baseY = isPortrait ? 1.28 : 1.08;
      const lookY = isPortrait ? 0.56 : 0.55;
      return { w, h, aspect, isPortrait, fov, baseZ, baseY, lookY };
    };

    const updateCameraLayout = () => {
      const { w, h, aspect, fov, baseZ, baseY, lookY } = getCameraFraming();
      renderer.setSize(w, h);
      camera.aspect = aspect;
      camera.fov = fov;
      camera.position.set(0, baseY, baseZ);
      camera.lookAt(0, lookY, 0.05);
      camera.updateProjectionMatrix();
    };
    updateCameraLayout();

    const playClip = (actor: LoadedActor, clipName: AnimationClipName, fade = 0.25) => {
      const next = actor.actions[clipName] ?? actor.actions.idle;
      if (!next) return;
      const prev = actor.actions[actor.current];
      if (prev && prev !== next) {
        prev.fadeOut(fade);
      }
      next.reset().fadeIn(fade).play();
      actor.current = clipName;
    };

    // Load all 6 real 2.5D companions onto the sunlit meadow
    MEADOW_ACTORS.forEach((spec, idx) => {
      loader.load(
        spec.modelUrl,
        (gltf) => {
          if (disposed) return;
          const root = new THREE.Group();
          const model = gltf.scene;
          const strayFloors: THREE.Object3D[] = [];
          model.traverse((obj) => {
            const nm = (obj.name || '').toLowerCase();
            if (nm.includes('studioground') || nm.includes('studio_floor') || nm === 'cylinder') {
              strayFloors.push(obj);
              return;
            }
            if ((obj as THREE.Mesh).isMesh) {
              const mesh = obj as THREE.Mesh;
              mesh.userData.actorId = spec.id;
            }
          });
          for (const stray of strayFloors) stray.parent?.remove(stray);
          applyPixarCharacterLook(model);
          const blinkRig = createCharacterBlinkRig(model);
          root.add(model);
          root.position.set(...spec.pos);
          root.rotation.y = spec.rotY;
          root.scale.setScalar(0.01);
          scene.add(root);

          const mixer = new THREE.AnimationMixer(model);
          const actions: Partial<Record<AnimationClipName, THREE.AnimationAction>> = {};
          for (const clip of gltf.animations) {
            const name = clip.name.toLowerCase() as AnimationClipName;
            const act = mixer.clipAction(clip);
            act.setLoop(THREE.LoopRepeat, Infinity);
            actions[name] = act;
          }

          const actor: LoadedActor = {
            id: spec.id,
            root,
            mixer,
            blinkRig,
            actions,
            current: spec.defaultAnim,
            defaultAnim: spec.defaultAnim,
            tapAnim: spec.tapAnim,
            tapLine: spec.tapLine,
            basePos: [...spec.pos],
            baseRotY: spec.rotY,
            baseScale: spec.scale,
            popProgress: 0,
            phaseOffset: idx * 1.15,
            jumpBoost: 0,
          };

          const startAction = actions[spec.defaultAnim] ?? actions.idle ?? Object.values(actions)[0];
          if (startAction) {
            startAction.time = idx * 0.45;
            startAction.play();
          }

          actors.push(actor);
          setLoadedCount((c) => c + 1);
        },
        undefined,
        (err) => {
          console.warn(`Meadow actor failed to load: ${spec.id}`, err);
        },
      );
    });

    // Pointer parallax & tap-a-pet raycasting
    let targetPtrX = 0;
    let targetPtrY = 0;
    let smoothPtrX = 0;
    let smoothPtrY = 0;
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();

    const onPointerMove = (e: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      targetPtrX = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
      targetPtrY = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
    };

    const onPointerDown = (e: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(
        actors.map((a) => a.root),
        true,
      );
      if (hits.length > 0) {
        let obj: THREE.Object3D | null = hits[0].object;
        let hitId: string | undefined;
        while (obj && !hitId) {
          hitId = obj.userData.actorId;
          obj = obj.parent;
        }
        const actor = actors.find((a) => a.id === hitId);
        if (actor) {
          actor.jumpBoost = 1.0;
          playClip(actor, 'happy_bounce', 0.14);
          if (actor.resetTimer) window.clearTimeout(actor.resetTimer);
          actor.resetTimer = window.setTimeout(() => {
            if (!disposed) playClip(actor, actor.defaultAnim, 0.35);
          }, 2600);
          onPetTapRef.current?.(actor.tapLine);
        }
      }
    };

    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    const ro = new ResizeObserver(updateCameraLayout);
    ro.observe(container);

    const clock = new THREE.Clock();
    let rafId = 0;
    const animate = () => {
      if (disposed) return;
      rafId = requestAnimationFrame(animate);
      const dt = Math.min(clock.getDelta(), 0.05);
      const elapsed = clock.elapsedTime;

      // Update actors + smooth spring pop-in + real physical jumping & playful motion!
      for (const a of actors) {
        a.mixer.update(dt);
        updateCharacterBlinkRig(a.blinkRig, dt, a.current);
        if (a.popProgress < 1) {
          a.popProgress = Math.min(1, a.popProgress + dt * 2.4);
        }
        const popEase = 1 - Math.pow(1 - a.popProgress, 3);
        const sBase = a.baseScale * popEase;
        a.jumpBoost = Math.max(0, a.jumpBoost - dt * 0.55);

        let hopY = 0;
        let sx = 1;
        let sy = 1;
        let rotOffset = 0;

        if (a.current === 'happy_bounce' || a.jumpBoost > 0.05) {
          // Real joyful parabolic leaps off the meadow floor (synced with 48f / 1.6s double-hop cycle)
          const phase = ((elapsed * 1.35 + a.phaseOffset) % 1.0) * Math.PI * 2;
          const raw = Math.sin(phase);
          const heightMult = 0.32 + a.jumpBoost * 0.16;
          if (raw > 0) {
            hopY = Math.pow(raw, 0.78) * heightMult;
            sy = 1 + 0.07 * raw;
            sx = 1 - 0.04 * raw;
          } else {
            const sq = Math.abs(raw);
            sy = 1 - 0.075 * sq;
            sx = 1 + 0.055 * sq;
          }
          rotOffset = Math.sin(elapsed * 2.2 + a.phaseOffset) * 0.12;
        } else if (a.current === 'walk') {
          const step = Math.abs(Math.sin(elapsed * 5.2 + a.phaseOffset));
          hopY = step * 0.09;
          rotOffset = Math.sin(elapsed * 1.4 + a.phaseOffset) * 0.18;
        } else {
          // Periodic playful little hop every ~3.2s even during wave/idle so the meadow feels alive!
          const cycle = (elapsed * 0.55 + a.phaseOffset) % 2.4;
          if (cycle < 0.55) {
            const p = Math.sin((cycle / 0.55) * Math.PI);
            hopY = Math.pow(p, 0.8) * 0.22;
            sy = 1 + 0.055 * p;
            sx = 1 - 0.03 * p;
          }
          rotOffset = Math.sin(elapsed * 1.1 + a.phaseOffset) * 0.08;
        }

        a.root.position.set(a.basePos[0], a.basePos[1] + hopY, a.basePos[2]);
        a.root.rotation.y = a.baseRotY + rotOffset;
        a.root.scale.set(sBase * sx, sBase * sy, sBase * sx);
      }

      // Gently drift clouds & sparkle motes
      clouds.forEach((c, i) => {
        c.position.x += dt * (0.09 + i * 0.02);
        if (c.position.x > 11) c.position.x = -11;
      });
      const posAttr = motes.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < posAttr.count; i++) {
        let y = posAttr.getY(i) + dt * (0.08 + (i % 5) * 0.015);
        if (y > 3.2) y = 0.35;
        posAttr.setY(i, y);
      }
      posAttr.needsUpdate = true;

      // Subtle living camera parallax
      smoothPtrX += (targetPtrX - smoothPtrX) * 0.04;
      smoothPtrY += (targetPtrY - smoothPtrY) * 0.04;
      const { baseY, baseZ, lookY } = getCameraFraming();
      camera.position.x = smoothPtrX * 0.22 + Math.sin(elapsed * 0.35) * 0.08;
      camera.position.y = baseY - smoothPtrY * 0.09;
      camera.position.z = baseZ;
      camera.lookAt(0, lookY, 0.05);

      renderer.render(scene, camera);
    };
    animate();

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      ro.disconnect();
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      actors.forEach((a) => {
        if (a.resetTimer) window.clearTimeout(a.resetTimer);
      });
      disposeStudioEnv();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div ref={mountRef} className="meadow-canvas-host" aria-label="Live 3D PIKU Meadow">
      {loadedCount < 2 && (
        <div className="meadow-loading-pill">
          <span className="dot" /> Gathering your companions...
        </div>
      )}
    </div>
  );
};
