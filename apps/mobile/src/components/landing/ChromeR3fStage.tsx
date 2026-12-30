import '@react-three/fiber';
import { Environment, Lightformer } from '@react-three/drei';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef, type MutableRefObject } from 'react';
import * as THREE from 'three';
import type { LandingMotionState } from './stageStore';

interface ChromeR3fStageProps {
  variant: 'hero' | 'showcase' | 'login';
  motionRef: MutableRefObject<LandingMotionState>;
}

const OUTER_BLADE_COUNT = 36;
const INNER_VANE_COUNT = 28;

interface AirfoilOptions {
  rInner: number;
  rOuter: number;
  chordRoot: number;
  chordTip: number;
  thicknessRoot: number;
  thicknessTip: number;
  pitchRootRad: number;
  twistRad: number;
  camber: number;
  sweepX: number;
  scoopZ: number;
}

/**
 * Builds a watertight, smoothly lofted curved airfoil blade extending along +Y
 * from rInner to rOuter with rounded leading nose, tapered trailing edge,
 * helical pitch/twist, and subtle cavity-AO vertex shading.
 */
function createAirfoilBladeGeometry(opts: AirfoilOptions): THREE.BufferGeometry {
  const stations = 16;
  const ringPts = 18;
  const stride = ringPts + 1;
  const positions: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];

  for (let j = 0; j <= stations; j += 1) {
    const v = j / stations;
    const y = THREE.MathUtils.lerp(opts.rInner, opts.rOuter, v);
    const chord =
      THREE.MathUtils.lerp(opts.chordRoot, opts.chordTip, v) *
      (0.88 + Math.sin(v * Math.PI * 0.85) * 0.22);
    const maxThick = THREE.MathUtils.lerp(opts.thicknessRoot, opts.thicknessTip, v);
    const pitch = opts.pitchRootRad + v * opts.twistRad;
    const cosP = Math.cos(pitch);
    const sinP = Math.sin(pitch);

    const sweepOffsetX = Math.sin(v * Math.PI * 0.9) * opts.sweepX * 0.55 + v * v * opts.sweepX;
    const sweepOffsetZ = Math.sin(v * Math.PI) * opts.scoopZ - v * 0.08;

    for (let k = 0; k <= ringPts; k += 1) {
      const theta = (k / ringPts) * Math.PI * 2;
      // Parameterize smooth airfoil: rounded nose near cos=+1, slender tail near cos=-1
      const c = Math.cos(theta);
      const s = -Math.sin(theta); // CCW looking down +Y => outward normals
      const uNorm = (c + 1) * 0.5; // 0 = trailing tail, 1 = leading nose
      const halfT =
        maxThick * 0.5 * (0.18 + 1.05 * Math.sqrt(Math.max(1 - uNorm, 0.001))) * (0.3 + 0.7 * Math.pow(uNorm, 0.35));
      const camberCurve = opts.camber * Math.sin(uNorm * Math.PI);

      const lx = (uNorm - 0.5) * chord;
      const lz = s * halfT + camberCurve;

      // Rotate airfoil cross-section around radial axis (pitch + twist)
      const rx = lx * cosP - lz * sinP;
      const rz = lx * sinP + lz * cosP;

      // Parabolic curved outer blade tip (eliminates blunt flat paddle ends)
      const tipDropY =
        j === stations ? -Math.pow(Math.abs(uNorm - 0.5) * 2, 2.0) * chord * 0.14 : 0;

      positions.push(rx + sweepOffsetX, y + tipDropY, rz + sweepOffsetZ);

      // Subtle cavity AO darkening roots while leading edges catch pure crisp key highlights
      const edgeHighlight = Math.pow(uNorm, 1.5) * 0.34;
      const rootAO = 0.32 + Math.pow(v, 0.68) * 0.68;
      const shade = Math.min(1, rootAO * 0.88 + edgeHighlight);
      colors.push(shade, shade, Math.min(1, shade * 1.02));
    }
  }

  for (let j = 0; j < stations; j += 1) {
    for (let k = 0; k < ringPts; k += 1) {
      const i0 = j * stride + k;
      const i1 = j * stride + k + 1;
      const i2 = (j + 1) * stride + k;
      const i3 = (j + 1) * stride + k + 1;
      indices.push(i0, i1, i2);
      indices.push(i1, i3, i2);
    }
  }

  // Cap tip cleanly (outer end visible from front oblique angle)
  const tipCenterIdx = positions.length / 3;
  const tipStart = stations * stride;
  const tipPitch = opts.pitchRootRad + opts.twistRad;
  const tipSweepX = Math.sin(Math.PI * 0.9) * opts.sweepX * 0.55 + opts.sweepX;
  positions.push(tipSweepX, opts.rOuter - 0.02, -0.08);
  colors.push(1, 1, 1);
  for (let k = 0; k < ringPts; k += 1) {
    indices.push(tipStart + k, tipStart + k + 1, tipCenterIdx);
  }
  void tipPitch;

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Beveled structural connecting collar rotated onto the Z axis to physically
 * anchor blades with clean chamfered rims and an unobstructed hollow center tunnel.
 */
function createBeveledCollarGeometry(
  rIn: number,
  rOut: number,
  halfDepth: number,
  chamfer = 0.024,
): THREE.LatheGeometry {
  const pts = [
    new THREE.Vector2(rIn + chamfer, -halfDepth),
    new THREE.Vector2(rOut - chamfer, -halfDepth),
    new THREE.Vector2(rOut, -halfDepth + chamfer),
    new THREE.Vector2(rOut, halfDepth - chamfer),
    new THREE.Vector2(rOut - chamfer, halfDepth),
    new THREE.Vector2(rIn + chamfer, halfDepth),
    new THREE.Vector2(rIn, halfDepth - chamfer),
    new THREE.Vector2(rIn, -halfDepth + chamfer),
    new THREE.Vector2(rIn + chamfer, -halfDepth),
  ];
  const geo = new THREE.LatheGeometry(pts, 96);
  geo.rotateX(Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

function createArchitecturalGridGeometry(width: number, height: number, cols: number, rows: number) {
  const verts: number[] = [];
  const halfW = width * 0.5;
  const halfH = height * 0.5;
  for (let c = 0; c <= cols; c += 1) {
    const x = -halfW + (width * c) / cols;
    verts.push(x, -halfH, 0, x, halfH, 0);
  }
  for (let r = 0; r <= rows; r += 1) {
    const y = -halfH + (height * r) / rows;
    verts.push(-halfW, y, 0, halfW, y, 0);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  return geo;
}

function createSoftDotTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.35, 'rgba(226,232,240,0.72)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

const HALO_VERTEX = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const HALO_FRAGMENT = `
  uniform float uOpacity;
  uniform float uIdeMix;
  uniform float uTime;
  varying vec2 vUv;
  void main() {
    vec2 centered = vUv - vec2(0.5);
    float dist = length(centered) * 2.0;
    float radial = pow(clamp(1.0 - dist, 0.0, 1.0), 1.9);
    float shimmer = 0.95 + 0.05 * sin(uTime * 0.7 + centered.x * 3.0);
    vec3 silverWash = vec3(0.66, 0.65, 0.63);
    vec3 subtleCarbon = vec3(0.38, 0.37, 0.36);
    vec3 col = mix(silverWash, subtleCarbon, clamp(uIdeMix * 0.45, 0.0, 0.45));
    gl_FragColor = vec4(col * shimmer, radial * uOpacity);
  }
`;

function ChoreographedStage({
  variant,
  motionRef,
}: {
  variant: 'hero' | 'showcase' | 'login';
  motionRef: MutableRefObject<LandingMotionState>;
}) {
  const { size, camera } = useThree();
  const rootGroupRef = useRef<THREE.Group>(null);
  const tiltPivotRef = useRef<THREE.Group>(null);
  const outerRotorRef = useRef<THREE.InstancedMesh>(null);
  const innerStatorRef = useRef<THREE.InstancedMesh>(null);
  const wireGroupRef = useRef<THREE.Group>(null);
  const particlePointsRef = useRef<THREE.Points>(null);
  const nodeLinesRef = useRef<THREE.LineSegments>(null);
  const sweepLightRef = useRef<THREE.DirectionalLight>(null);
  const fogRef = useRef<THREE.Fog>(null);

  const smoothScrollRef = useRef(0);
  const smoothIdeRef = useRef(0);
  const smoothTelemetryRef = useRef(0);
  const smoothHiringRef = useRef(0);
  const smoothModalRef = useRef(0);

  const geometries = useMemo(() => {
    const outerBlade = createAirfoilBladeGeometry({
      rInner: 1.41,
      rOuter: 2.46,
      chordRoot: 0.34,
      chordTip: 0.48,
      thicknessRoot: 0.044,
      thicknessTip: 0.024,
      pitchRootRad: (30 * Math.PI) / 180,
      twistRad: (22 * Math.PI) / 180,
      camber: 0.055,
      sweepX: 0.22,
      scoopZ: 0.14,
    });

    const innerVane = createAirfoilBladeGeometry({
      rInner: 0.94,
      rOuter: 1.48,
      chordRoot: 0.24,
      chordTip: 0.3,
      thicknessRoot: 0.036,
      thicknessTip: 0.022,
      pitchRootRad: -(28 * Math.PI) / 180,
      twistRad: -(16 * Math.PI) / 180,
      camber: -0.04,
      sweepX: -0.1,
      scoopZ: -0.06,
    });

    const joiningCollar = createBeveledCollarGeometry(1.39, 1.49, 0.26, 0.028);
    const innerAperture = createBeveledCollarGeometry(0.9, 0.98, 0.28, 0.022);
    const rearFlange = createBeveledCollarGeometry(1.36, 1.56, 0.05, 0.015);
    const wirePlane = createArchitecturalGridGeometry(12, 7, 16, 10);
    const haloPlane = new THREE.PlaneGeometry(10.5, 10.5);

    const count = variant === 'showcase' ? 148 : 64;
    const basePositions = new Float32Array(count * 3);
    const positions = new Float32Array(count * 3);
    const phases = new Float32Array(count);
    for (let i = 0; i < count; i += 1) {
      const px = (Math.random() - 0.5) * 15;
      const py = (Math.random() - 0.5) * 9.2;
      const pz = (Math.random() - 0.5) * 6.8 - 1.4;
      basePositions[i * 3] = px;
      basePositions[i * 3 + 1] = py;
      basePositions[i * 3 + 2] = pz;
      positions[i * 3] = px;
      positions[i * 3 + 1] = py;
      positions[i * 3 + 2] = pz;
      phases[i] = Math.random() * Math.PI * 2;
    }
    const ptsGeo = new THREE.BufferGeometry();
    ptsGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));

    const linkVerts: number[] = [];
    for (let i = 0; i < count; i += 1) {
      for (let j = i + 1; j < Math.min(i + 5, count); j += 1) {
        const dx = basePositions[i * 3] - basePositions[j * 3];
        const dy = basePositions[i * 3 + 1] - basePositions[j * 3 + 1];
        const dz = basePositions[i * 3 + 2] - basePositions[j * 3 + 2];
        if (dx * dx + dy * dy + dz * dz < 6.4) {
          linkVerts.push(
            basePositions[i * 3],
            basePositions[i * 3 + 1],
            basePositions[i * 3 + 2],
            basePositions[j * 3],
            basePositions[j * 3 + 1],
            basePositions[j * 3 + 2],
          );
        }
      }
    }
    const linksGeo = new THREE.BufferGeometry();
    linksGeo.setAttribute('position', new THREE.Float32BufferAttribute(linkVerts, 3));

    return {
      outerBlade,
      innerVane,
      joiningCollar,
      innerAperture,
      rearFlange,
      wirePlane,
      haloPlane,
      ptsGeo,
      linksGeo,
      basePositions,
      phases,
      count,
    };
  }, [variant]);

  const dotTexture = useMemo(() => createSoftDotTexture(), []);

  const materials = useMemo(() => {
    const gunmetalBladeMat = new THREE.MeshPhysicalMaterial({
      color: 0x1a1a22,
      vertexColors: true,
      metalness: 0.96,
      roughness: 0.14,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
      iridescence: 0.14,
      iridescenceIOR: 1.55,
      envMapIntensity: 3.35,
      transparent: true,
      opacity: 1,
    });
    const innerVaneMat = new THREE.MeshPhysicalMaterial({
      color: 0x20202b,
      vertexColors: true,
      metalness: 0.96,
      roughness: 0.15,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
      envMapIntensity: 3.1,
      transparent: true,
      opacity: 1,
    });
    const collarChromeMat = new THREE.MeshPhysicalMaterial({
      color: 0x2c2c38,
      metalness: 0.97,
      roughness: 0.1,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
      envMapIntensity: 3.6,
      transparent: true,
      opacity: 1,
    });
    const haloMat = new THREE.ShaderMaterial({
      vertexShader: HALO_VERTEX,
      fragmentShader: HALO_FRAGMENT,
      uniforms: {
        uOpacity: { value: 0.3 },
        uIdeMix: { value: 0 },
        uTime: { value: 0 },
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const wireMat = new THREE.LineBasicMaterial({
      color: 0x34d399,
      transparent: true,
      opacity: 0,
    });
    const hireWireMat = new THREE.LineBasicMaterial({
      color: 0xd4d4d8,
      transparent: true,
      opacity: 0,
    });
    const particleMat = new THREE.PointsMaterial({
      color: 0xe2e8f0,
      size: 0.075,
      map: dotTexture ?? undefined,
      alphaTest: 0.01,
      transparent: true,
      opacity: 0.38,
      depthWrite: false,
      fog: true,
    });
    const linkMat = new THREE.LineBasicMaterial({
      color: 0x94a3b8,
      transparent: true,
      opacity: 0,
      fog: true,
    });

    return {
      gunmetalBladeMat,
      innerVaneMat,
      collarChromeMat,
      haloMat,
      wireMat,
      hireWireMat,
      particleMat,
      linkMat,
    };
  }, [dotTexture]);

  // Populate radial InstancedMesh matrices once (2 draw calls total for all 64 blades/vanes)
  useEffect(() => {
    const dummy = new THREE.Object3D();
    if (outerRotorRef.current) {
      for (let i = 0; i < OUTER_BLADE_COUNT; i += 1) {
        const theta = (i * Math.PI * 2) / OUTER_BLADE_COUNT;
        dummy.position.set(0, 0, 0);
        dummy.rotation.set(0, 0, theta);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        outerRotorRef.current.setMatrixAt(i, dummy.matrix);
      }
      outerRotorRef.current.instanceMatrix.needsUpdate = true;
    }

    if (innerStatorRef.current) {
      for (let i = 0; i < INNER_VANE_COUNT; i += 1) {
        const theta = (i * Math.PI * 2) / INNER_VANE_COUNT;
        dummy.position.set(0, 0, -0.06);
        dummy.rotation.set(0, 0, theta);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        innerStatorRef.current.setMatrixAt(i, dummy.matrix);
      }
      innerStatorRef.current.instanceMatrix.needsUpdate = true;
    }
  }, []);

  useEffect(() => {
    return () => {
      Object.values(geometries).forEach((item) => {
        if (item && typeof (item as THREE.BufferGeometry).dispose === 'function') {
          (item as THREE.BufferGeometry).dispose();
        }
      });
      Object.values(materials).forEach((m) => m.dispose());
      dotTexture?.dispose();
    };
  }, [dotTexture, geometries, materials]);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = state.clock.getElapsedTime();
    const store = motionRef.current;

    store.pointerX = THREE.MathUtils.damp(store.pointerX, store.targetPointerX, 4.4, dt);
    store.pointerY = THREE.MathUtils.damp(store.pointerY, store.targetPointerY, 4.4, dt);
    smoothScrollRef.current = THREE.MathUtils.damp(smoothScrollRef.current, store.scrollProgress, 5.2, dt);
    smoothIdeRef.current = THREE.MathUtils.damp(smoothIdeRef.current, store.ideMix, 4.5, dt);
    smoothTelemetryRef.current = THREE.MathUtils.damp(
      smoothTelemetryRef.current,
      store.telemetryMix,
      4.5,
      dt,
    );
    smoothHiringRef.current = THREE.MathUtils.damp(smoothHiringRef.current, store.hiringMix, 4.5, dt);
    smoothModalRef.current = THREE.MathUtils.damp(smoothModalRef.current, store.modalDepth, 6.0, dt);

    const ideM = smoothIdeRef.current;
    const telM = smoothTelemetryRef.current;
    const hireM = smoothHiringRef.current;
    const modalM = smoothModalRef.current;
    const sectionBlend = Math.min(1, ideM + telM + hireM);

    const aspect = Math.max(size.width / Math.max(size.height, 1), 0.48);
    const isDesktopWide = size.width >= 960;
    const baseFov = 35;
    const halfRad = (baseFov * Math.PI) / 360;
    const minZForWidth = 3.1 / (Math.tan(halfRad) * aspect);
    const fitBaseZ = Math.max(variant === 'login' ? 9.8 : 8.4, minZForWidth);

    const targetCamX = store.cameraX + store.pointerX * 0.34;
    const targetCamY = store.cameraY - store.pointerY * 0.24;
    const targetCamZ = fitBaseZ + store.cameraZOffset - modalM * 0.7;

    camera.position.x = THREE.MathUtils.damp(camera.position.x, targetCamX, 5.0, dt);
    camera.position.y = THREE.MathUtils.damp(camera.position.y, targetCamY, 5.0, dt);
    camera.position.z = THREE.MathUtils.damp(camera.position.z, targetCamZ, 5.0, dt);
    if ('fov' in camera) {
      const pCam = camera as THREE.PerspectiveCamera;
      const desiredFov = baseFov + store.fovDelta + modalM * 2.0;
      if (Math.abs(pCam.fov - desiredFov) > 0.02) {
        pCam.fov = THREE.MathUtils.damp(pCam.fov, desiredFov, 5.0, dt);
        pCam.updateProjectionMatrix();
      }
    }

    // Offset turbine right (~25-30% bleeding past right edge) on wide viewports
    const heroBaseX = variant === 'showcase' ? (isDesktopWide ? 3.25 : 0.0) : 0.0;
    const heroBaseY = variant === 'showcase' ? (isDesktopWide ? -0.02 : 0.35) : 0.0;
    const heroScale = variant === 'showcase' ? (isDesktopWide ? 1.08 : 0.74) : 0.78;

    const desiredX = THREE.MathUtils.lerp(heroBaseX, store.groupOffsetX, sectionBlend);
    const desiredY = THREE.MathUtils.lerp(heroBaseY, store.groupOffsetY, sectionBlend);
    const desiredScale =
      THREE.MathUtils.lerp(heroScale, store.groupScale, sectionBlend) * (1 - modalM * 0.08);

    if (rootGroupRef.current) {
      rootGroupRef.current.position.x = THREE.MathUtils.damp(
        rootGroupRef.current.position.x,
        desiredX - store.pointerX * 0.15,
        4.6,
        dt,
      );
      rootGroupRef.current.position.y = THREE.MathUtils.damp(
        rootGroupRef.current.position.y,
        desiredY + store.pointerY * 0.12,
        4.6,
        dt,
      );
      rootGroupRef.current.position.z = THREE.MathUtils.damp(
        rootGroupRef.current.position.z,
        store.groupOffsetZ - modalM * 1.1,
        4.6,
        dt,
      );
      const nextScale = THREE.MathUtils.damp(rootGroupRef.current.scale.x, desiredScale, 4.6, dt);
      rootGroupRef.current.scale.setScalar(nextScale);
    }

    const responsiveDim = isDesktopWide ? 1 : variant === 'showcase' ? 0.38 : 0.75;
    const baseDim = variant === 'showcase' ? store.stageOpacity : variant === 'login' ? 0.68 : 1;
    const opacityVal = Math.max(0.16, baseDim * responsiveDim * (1 - modalM * 0.48));
    materials.gunmetalBladeMat.opacity = opacityVal;
    materials.innerVaneMat.opacity = opacityVal;
    materials.collarChromeMat.opacity = opacityVal;

    materials.haloMat.uniforms.uOpacity.value = Math.max(0.06, opacityVal * 0.32);
    materials.haloMat.uniforms.uIdeMix.value = ideM;
    materials.haloMat.uniforms.uTime.value = t;

    // Heavy 3/4 precision machinery tilt with smooth damped mouse precession
    if (tiltPivotRef.current) {
      tiltPivotRef.current.rotation.x =
        0.45 + Math.cos(t * 0.19) * 0.03 - store.pointerY * 0.28 + telM * 0.1;
      tiltPivotRef.current.rotation.y =
        -0.55 + Math.sin(t * 0.22) * 0.04 + store.pointerX * 0.34 - ideM * 0.2;
      tiltPivotRef.current.rotation.z = 0.2;
    }

    // Outer rotor steady heavy rotation + inner stator counter-rotation for moire depth
    const baseSpeed = variant === 'login' ? 0.1 : 0.16;
    if (outerRotorRef.current) {
      outerRotorRef.current.rotation.z = t * baseSpeed + smoothScrollRef.current * 0.85;
    }
    if (innerStatorRef.current) {
      innerStatorRef.current.rotation.z = -t * (baseSpeed * 0.56) - smoothScrollRef.current * 0.45;
    }

    if (sweepLightRef.current) {
      sweepLightRef.current.position.set(
        -4.2 + Math.cos(t * 0.36) * 3.2,
        6.8 + Math.sin(t * 0.29) * 1.4,
        4.8,
      );
      sweepLightRef.current.intensity = 4.2 * opacityVal;
    }

    materials.wireMat.opacity = ideM * 0.14;
    materials.hireWireMat.opacity = hireM * 0.075 + ideM * 0.04;
    if (wireGroupRef.current) {
      wireGroupRef.current.rotation.y = store.pointerX * 0.08 + ideM * 0.12;
      wireGroupRef.current.rotation.x = -0.34 + store.pointerY * 0.06;
    }

    if (particlePointsRef.current) {
      const attr = geometries.ptsGeo.getAttribute('position') as THREE.BufferAttribute;
      const arr = attr.array as Float32Array;
      const driftAmp = 0.06 + telM * 0.3;
      for (let i = 0; i < geometries.count; i += 1) {
        const bx = geometries.basePositions[i * 3];
        const by = geometries.basePositions[i * 3 + 1];
        const bz = geometries.basePositions[i * 3 + 2];
        const ph = geometries.phases[i];
        arr[i * 3] = bx + Math.sin(t * (0.28 + telM * 0.32) + ph) * driftAmp;
        arr[i * 3 + 1] = by + Math.cos(t * 0.22 + ph * 1.3) * 0.12;
        arr[i * 3 + 2] = bz;
      }
      attr.needsUpdate = true;
      particlePointsRef.current.rotation.y = t * 0.02 + store.pointerX * 0.12 + telM * 0.12;
    }
    materials.particleMat.opacity = Math.max(0.14, 0.26 + telM * 0.4 - hireM * 0.1 - modalM * 0.1);
    materials.linkMat.opacity = telM * 0.15 * (1 - modalM * 0.6);
    if (nodeLinesRef.current) {
      nodeLinesRef.current.rotation.y = particlePointsRef.current?.rotation.y ?? 0;
    }

    if (fogRef.current) {
      fogRef.current.near = THREE.MathUtils.lerp(12.0, 7.2, telM);
      fogRef.current.far = THREE.MathUtils.lerp(28.0, 17.5, telM);
    }
  });

  return (
    <>
      <fog ref={fogRef} attach="fog" args={['#09090b', 12, 28]} />

      {/* Baked studio Lightformer strips: razor-sharp silver reflections separated by dark voids */}
      <Environment resolution={256} frames={1}>
        <Lightformer
          form="rect"
          intensity={7.6}
          color="#f8fafc"
          position={[-4.5, 8.5, 5.0]}
          scale={[12, 1.8, 1]}
          target={[0, 0, 0]}
        />
        <Lightformer
          form="rect"
          intensity={5.8}
          color="#e2e8f0"
          position={[7.2, 5.2, -4.5]}
          scale={[10, 1.6, 1]}
          target={[0, 0, 0]}
        />
        <Lightformer
          form="rect"
          intensity={2.9}
          color="#a1a1aa"
          position={[8.0, -2.5, 6.0]}
          scale={[9, 2.2, 1]}
          target={[0, 0, 0]}
        />
        <Lightformer
          form="rect"
          intensity={3.6}
          color="#cbd5e1"
          position={[-6.5, -6.0, 4.5]}
          scale={[11, 2.6, 1]}
          target={[0, 0, 0]}
        />
        <Lightformer
          form="ring"
          intensity={6.0}
          color="#f8fafc"
          position={[0.5, 3.5, -9.0]}
          scale={7}
          target={[0, 0, 0]}
        />
      </Environment>

      {/* Ultra-low ambient keeps blade gaps inky #09090B obsidian */}
      <ambientLight color="#e2e8f0" intensity={0.08} />
      <directionalLight ref={sweepLightRef} color="#f8fafc" intensity={4.2} position={[-4.2, 6.8, 4.8]} />
      <directionalLight color="#e2e8f0" intensity={4.4} position={[3, 5, -7.5]} />
      <pointLight color="#cbd5e1" intensity={2.8} distance={24} position={[-3.2, -4.6, 4.2]} />
      <pointLight color="#a1a1aa" intensity={1.8} distance={20} position={[5.2, -2.0, 4.5]} />

      <group ref={rootGroupRef}>
        <mesh geometry={geometries.haloPlane} material={materials.haloMat} position={[0.25, -0.08, -3.2]} />

        <group ref={tiltPivotRef}>
          {/* Draw Call 1: 36 Outer Curved Airfoil Rotor Blades */}
          <instancedMesh
            ref={outerRotorRef}
            args={[geometries.outerBlade, materials.gunmetalBladeMat, OUTER_BLADE_COUNT]}
          />

          {/* Draw Call 2: 28 Inner Counter-Angled Stator Vanes */}
          <instancedMesh
            ref={innerStatorRef}
            args={[geometries.innerVane, materials.innerVaneMat, INNER_VANE_COUNT]}
          />

          {/* Beveled Structural Hub Collars (clean open hollow tunnel, zero floating parts) */}
          <mesh geometry={geometries.joiningCollar} material={materials.collarChromeMat} />
          <mesh geometry={geometries.innerAperture} material={materials.collarChromeMat} position={[0, 0, -0.04]} />
          <mesh geometry={geometries.rearFlange} material={materials.collarChromeMat} position={[0, 0, -0.28]} />
        </group>
      </group>

      <group ref={wireGroupRef} position={[0, -1.35, -3.2]} rotation={[-0.34, 0, 0]}>
        <lineSegments geometry={geometries.wirePlane} material={materials.wireMat} />
        <lineSegments
          geometry={geometries.wirePlane}
          material={materials.hireWireMat}
          position={[0, 1.8, -2.8]}
          rotation={[Math.PI / 2.6, 0, 0]}
        />
      </group>

      <points ref={particlePointsRef} geometry={geometries.ptsGeo} material={materials.particleMat} />
      <lineSegments ref={nodeLinesRef} geometry={geometries.linksGeo} material={materials.linkMat} />
    </>
  );
}

export default function ChromeR3fStage({ variant, motionRef }: ChromeR3fStageProps) {
  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      motionRef.current.targetPointerX = (e.clientX / Math.max(window.innerWidth, 1) - 0.5) * 0.5;
      motionRef.current.targetPointerY = (e.clientY / Math.max(window.innerHeight, 1) - 0.5) * 0.34;
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    return () => window.removeEventListener('pointermove', onMove);
  }, [motionRef]);

  return (
    <Canvas
      dpr={[1, 1.75]}
      gl={{ antialias: true, powerPreference: 'high-performance', alpha: true }}
      camera={{ fov: 35, near: 0.1, far: 100, position: [0, 0, 8.4] }}
      style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none' }}
      onCreated={({ gl }) => {
        gl.toneMapping = THREE.ACESFilmicToneMapping;
        gl.toneMappingExposure = variant === 'login' ? 1.15 : 1.56;
      }}
    >
      <ChoreographedStage variant={variant} motionRef={motionRef} />
    </Canvas>
  );
}
