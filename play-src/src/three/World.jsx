import { useMemo, useRef, useLayoutEffect } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { state, STOPS } from "../state.js";

/* ---------- Procedural textures (no image assets) ---------- */

function bandTexture(colors, seed = 1) {
  const c = document.createElement("canvas");
  c.width = 32; c.height = 256;
  const g = c.getContext("2d");
  let y = 0, i = 0;
  const rnd = mulberry(seed);
  while (y < 256) {
    const h = 8 + rnd() * 34;
    g.fillStyle = colors[i++ % colors.length];
    g.fillRect(0, y, 32, h);
    y += h;
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.magFilter = THREE.LinearFilter;
  return t;
}

function glowTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d");
  const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grd.addColorStop(0, "rgba(255,255,255,1)");
  grd.addColorStop(0.35, "rgba(255,255,255,0.35)");
  grd.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grd;
  g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function mulberry(a) {
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function earthTexture() {
  const c = document.createElement("canvas");
  c.width = 512; c.height = 256;
  const g = c.getContext("2d");
  g.fillStyle = "#3b78f0"; g.fillRect(0, 0, 512, 256);
  const rnd = mulberry(21);
  const blob = (x, y, r, color) => {
    g.fillStyle = color;
    for (let i = 0; i < 14; i++) {
      g.beginPath();
      g.arc(x + (rnd() - 0.5) * r * 1.6, y + (rnd() - 0.5) * r, r * (0.35 + rnd() * 0.5), 0, Math.PI * 2);
      g.fill();
    }
  };
  for (let i = 0; i < 7; i++) blob(rnd() * 512, 50 + rnd() * 156, 26 + rnd() * 26, i % 3 ? "#5fd18a" : "#8fe08a");
  for (let i = 0; i < 9; i++) blob(rnd() * 512, rnd() * 256, 8 + rnd() * 14, "rgba(255,255,255,0.85)");
  g.fillStyle = "#ffffff"; g.fillRect(0, 0, 512, 14); g.fillRect(0, 242, 512, 14);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/* ---------- Camera ---------- */

const vA = new THREE.Vector3(), vB = new THREE.Vector3();
const lA = new THREE.Vector3(), lB = new THREE.Vector3();
const look = new THREE.Vector3();

export function CameraRig() {
  useFrame(({ camera }, dt) => {
    // Ease toward scroll progress, then dwell at each stop (smoothstep inside a segment).
    state.smooth += (state.progress - state.smooth) * (1 - Math.pow(0.02, dt));
    const n = STOPS.length - 1;
    const f = THREE.MathUtils.clamp(state.smooth * n, 0, n);
    const i = Math.min(Math.floor(f), n - 1);
    const k = THREE.MathUtils.smootherstep(f - i, 0, 1);
    vA.fromArray(STOPS[i].pos); vB.fromArray(STOPS[i + 1].pos);
    const lk = state.mobile ? "lookMobile" : "look";
    lA.fromArray(STOPS[i][lk]); lB.fromArray(STOPS[i + 1][lk]);
    camera.position.lerpVectors(vA, vB, k);
    // A gentle arc between stops so the path is not a straight line.
    camera.position.y += Math.sin(k * Math.PI) * 1.2;
    // Pointer parallax.
    camera.position.x += state.pointer.x * 0.35;
    camera.position.y += state.pointer.y * 0.2;
    look.lerpVectors(lA, lB, k);
    camera.lookAt(look);
    camera.rotation.z += Math.sin(k * Math.PI) * 0.06 * (i % 2 ? 1 : -1);
  });
  return null;
}

/* ---------- Background ---------- */

export function Stars({ count = 2600 }) {
  const ref = useRef();
  const geo = useMemo(() => {
    const rnd = mulberry(7);
    const pos = new Float32Array(count * 3);
    const col = new Float32Array(count * 3);
    const palette = ["#ffffff", "#ffe7c2", "#cfe0ff", "#ffd0e8"].map((c) => new THREE.Color(c));
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (rnd() - 0.5) * 160;
      pos[i * 3 + 1] = (rnd() - 0.5) * 100;
      pos[i * 3 + 2] = 20 - rnd() * 190;
      const c = palette[(rnd() * palette.length) | 0];
      col.set([c.r, c.g, c.b], i * 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    return g;
  }, [count]);
  const tex = useMemo(glowTexture, []);
  useFrame((s) => {
    if (!state.paused) ref.current.material.size = 0.32 + Math.sin(s.clock.elapsedTime * 2) * 0.03;
  });
  return (
    <points ref={ref} geometry={geo}>
      <pointsMaterial size={0.32} map={tex} vertexColors transparent depthWrite={false}
        blending={THREE.AdditiveBlending} sizeAttenuation />
    </points>
  );
}

export function Nebula() {
  const tex = useMemo(glowTexture, []);
  const clouds = [
    { p: [-14, 6, -30], s: 40, c: "#7a3cff", o: 0.22 },
    { p: [16, -6, -45], s: 46, c: "#ff4f9a", o: 0.16 },
    { p: [-10, -4, -75], s: 50, c: "#2fd3c6", o: 0.14 },
    { p: [12, 8, -95], s: 44, c: "#ff9a3d", o: 0.16 },
    { p: [0, -10, -125], s: 60, c: "#4b6bff", o: 0.2 },
    { p: [0, 0, -10], s: 34, c: "#b14bff", o: 0.14 },
  ];
  return clouds.map((cl, i) => (
    <sprite key={i} position={cl.p} scale={[cl.s, cl.s, 1]}>
      <spriteMaterial map={tex} color={cl.c} transparent opacity={cl.o} depthWrite={false}
        blending={THREE.AdditiveBlending} />
    </sprite>
  ));
}

/* ---------- Planets ---------- */

export function Planet({ position, radius = 3, bands, texture, ring, moons = 0, tilt = 0.3, spin = 0.05, glow = "#ffffff", seed = 1 }) {
  const ref = useRef();
  const tex = useMemo(() => texture === "earth" ? earthTexture() : bandTexture(bands, seed), [bands, seed, texture]);
  const glowTex = useMemo(glowTexture, []);
  const moonRefs = useRef([]);
  useFrame((s, dt) => {
    if (state.paused) return;
    ref.current.rotation.y += dt * spin;
    moonRefs.current.forEach((m, i) => {
      if (!m) return;
      const a = s.clock.elapsedTime * (0.4 + i * 0.25) + i * 2;
      const d = radius * (1.6 + i * 0.45);
      m.position.set(Math.cos(a) * d, Math.sin(a * 0.7) * radius * 0.3, Math.sin(a) * d);
    });
  });
  return (
    <group position={position} rotation={[0, 0, tilt]}>
      <mesh ref={ref}>
        <sphereGeometry args={[radius, 64, 64]} />
        <meshStandardMaterial map={tex} roughness={0.85} />
      </mesh>
      {/* Soft atmosphere */}
      <sprite scale={[radius * 3.2, radius * 3.2, 1]}>
        <spriteMaterial map={glowTex} color={glow} transparent opacity={0.35} depthWrite={false}
          blending={THREE.AdditiveBlending} />
      </sprite>
      {ring && (
        <mesh rotation={[Math.PI / 2.2, 0, 0]}>
          <ringGeometry args={[radius * 1.35, radius * 2.0, 96]} />
          <meshStandardMaterial color={ring} side={THREE.DoubleSide} transparent opacity={0.75} roughness={0.9} />
        </mesh>
      )}
      {Array.from({ length: moons }).map((_, i) => (
        <mesh key={i} ref={(m) => (moonRefs.current[i] = m)}>
          <sphereGeometry args={[radius * (0.12 + i * 0.04), 24, 24]} />
          <meshStandardMaterial color={["#e9e3ff", "#ffd8b0", "#bff5e8"][i % 3]} roughness={0.9} />
        </mesh>
      ))}
    </group>
  );
}

/* ---------- Space station (mission log) ---------- */

export function Station({ position }) {
  const ref = useRef();
  useFrame((_, dt) => { if (!state.paused) ref.current.rotation.y += dt * 0.15; });
  const panel = (x) => (
    <group position={[x, 0, 0]}>
      <mesh>
        <boxGeometry args={[2.4, 0.05, 1.1]} />
        <meshStandardMaterial color="#3d5bd9" metalness={0.3} roughness={0.35} emissive="#1b2a7a" emissiveIntensity={0.4} />
      </mesh>
    </group>
  );
  return (
    <group ref={ref} position={position} rotation={[0.25, 0, 0.15]}>
      <mesh>
        <cylinderGeometry args={[0.7, 0.7, 2.6, 24]} />
        <meshStandardMaterial color="#f3efe6" roughness={0.6} />
      </mesh>
      <mesh rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.12, 0.12, 6.4, 12]} />
        <meshStandardMaterial color="#c9c2b4" />
      </mesh>
      {panel(-2.3)}{panel(2.3)}
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[1.5, 0.16, 12, 48]} />
        <meshStandardMaterial color="#ff7a3d" roughness={0.5} />
      </mesh>
      <mesh position={[0, 1.5, 0]}>
        <sphereGeometry args={[0.14, 12, 12]} />
        <meshStandardMaterial color="#5ff2c2" emissive="#5ff2c2" emissiveIntensity={2} />
      </mesh>
    </group>
  );
}

/* ---------- Asteroid belt (skills) ---------- */

export function Belt({ center = [0, 0, -92], count = 240 }) {
  const ref = useRef();
  const rocks = useMemo(() => {
    const rnd = mulberry(11);
    return Array.from({ length: count }, () => ({
      a: rnd() * Math.PI * 2,
      r: 7 + rnd() * 5,
      y: (rnd() - 0.5) * 1.6,
      s: 0.08 + rnd() * rnd() * 0.5,
      rot: rnd() * 6,
      c: ["#9d8fbf", "#c3a58c", "#7d77a8", "#e0b98f"][(rnd() * 4) | 0],
    }));
  }, [count]);
  const geo = useMemo(() => new THREE.IcosahedronGeometry(1, 0), []);
  const obj = useMemo(() => new THREE.Object3D(), []);
  const col = useMemo(() => new THREE.Color(), []);
  useLayoutEffect(() => {
    rocks.forEach((r, i) => ref.current.setColorAt(i, col.set(r.c)));
    ref.current.instanceColor.needsUpdate = true;
  }, [rocks, col]);
  useFrame((s) => {
    const t = state.paused ? 0 : s.clock.elapsedTime;
    rocks.forEach((r, i) => {
      const a = r.a + t * 0.05 * (12 / r.r);
      obj.position.set(Math.cos(a) * r.r, r.y, Math.sin(a) * r.r);
      obj.rotation.set(r.rot + t * 0.3, r.rot, 0);
      obj.scale.setScalar(r.s);
      obj.updateMatrix();
      ref.current.setMatrixAt(i, obj.matrix);
    });
    ref.current.instanceMatrix.needsUpdate = true;
  });
  return (
    <group position={center} rotation={[0.35, 0, -0.1]}>
      <instancedMesh ref={ref} args={[geo, null, count]}>
        <meshStandardMaterial flatShading roughness={0.9} />
      </instancedMesh>
      <mesh>
        <sphereGeometry args={[1.4, 32, 32]} />
        <meshStandardMaterial color="#ffd166" emissive="#ffb347" emissiveIntensity={1.4} />
      </mesh>
    </group>
  );
}

/* ---------- Scene ---------- */

export default function World() {
  return (
    <>
      <hemisphereLight args={["#bfb4ff", "#ff9e6b", 0.9]} />
      <directionalLight position={[6, 8, 6]} intensity={2.4} color="#fff1dc" />
      <directionalLight position={[-6, 2, -8]} intensity={2.2} color="#ff5fa2" />
      <directionalLight position={[0, -6, 4]} intensity={0.8} color="#5ff2c2" />
      <pointLight position={[0, 0, -92]} intensity={60} distance={30} color="#ffc56b" />

      <Stars count={state.mobile ? 1400 : 2600} />
      <Nebula />
      <Station position={[1, 0, -18]} />
      <Planet position={[5, -0.5, -34]} radius={3.2} seed={3}
        bands={["#ff8a5c", "#ffb36b", "#ff7070", "#ffd08a", "#ff9466"]} ring="#ffd9b8" moons={1} glow="#ff9a6b" />
      <Planet position={[-6, 1, -52]} radius={3.6} seed={5} tilt={-0.4}
        bands={["#5fd4c8", "#3fb6c9", "#8ef0d6", "#2f8fb3", "#a4f5e0"]} moons={2} glow="#5ff2c2" />
      <Planet position={[5, 0, -70]} radius={2.8} seed={9} tilt={0.6}
        bands={["#b07cff", "#d49cff", "#8a5cf0", "#f0b8ff", "#9f6bff"]} ring="#e6d4ff" glow="#c48bff" />
      <Belt center={[0, 0, -92]} />
      <Planet position={[0, -7.5, -122]} radius={7} seed={13} spin={0.03} tilt={0.1}
        texture="earth" glow="#6fa8ff" />
    </>
  );
}
