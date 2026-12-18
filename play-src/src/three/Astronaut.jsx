import { useMemo, useRef, useLayoutEffect } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { buildVoxels, AVATAR, LENSES } from "./avatar.js";
import { state, STOPS } from "../state.js";

const SUIT = "#f3efe6";
const SUIT_SHADE = "#d9d3c6";
const ACCENT = "#ff7a3d";
const V = 0.085; // voxel size

const tmpObj = new THREE.Object3D();
const tmpColor = new THREE.Color();
const tmpV = new THREE.Vector3();
const offA = new THREE.Vector3(), offB = new THREE.Vector3(), heroPos = new THREE.Vector3();

function VoxelHead() {
  const ref = useRef();
  const voxels = useMemo(() => buildVoxels(5), []);
  // Unit-size geometry scaled per instance (tiny RoundedBoxGeometry sizes collapse the bevel).
  const geo = useMemo(() => new RoundedBoxGeometry(1, 1, 1, 2, 0.16), []);

  useLayoutEffect(() => {
    voxels.forEach((v, i) => {
      tmpObj.position.set(v.x * V, v.y * V, v.z * V);
      tmpObj.scale.setScalar(V * 0.97);
      tmpObj.updateMatrix();
      ref.current.setMatrixAt(i, tmpObj.matrix);
      ref.current.setColorAt(i, tmpColor.set(v.color));
    });
    ref.current.instanceMatrix.needsUpdate = true;
    ref.current.instanceColor.needsUpdate = true;
  }, [voxels]);

  return (
    <instancedMesh ref={ref} args={[geo, null, voxels.length]} position={[0, 0.02, 0.12]}>
      <meshStandardMaterial roughness={0.55} metalness={0} />
    </instancedMesh>
  );
}

function Limb({ from, to, r = 0.16, color = SUIT }) {
  const { pos, quat, len } = useMemo(() => {
    const a = new THREE.Vector3(...from);
    const b = new THREE.Vector3(...to);
    const dir = b.clone().sub(a);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
    return { pos: a.add(b).multiplyScalar(0.5), quat: q, len: dir.length() };
  }, [from, to]);
  return (
    <mesh position={pos} quaternion={quat}>
      <capsuleGeometry args={[r, len, 8, 16]} />
      <meshStandardMaterial color={color} roughness={0.7} />
    </mesh>
  );
}

// Thin frames in front of the face, with see-through lenses, like the icon.
function Glasses() {
  const rows = AVATAR.length, cols = AVATAR[0].length;
  const t = 0.32;     // frame thickness, in voxels
  const z = 0.78;     // just in front of the face
  const px = (c) => (c - (cols - 1) / 2) * V;
  const py = (r) => ((rows - 1) / 2 - r) * V;
  const bars = [];
  const bar = (x, y, w, h, d = t, zz = z) => bars.push({ x, y, z: zz * V, w: w * V, h: h * V, d: d * V });
  LENSES.forEach(([c0, r0, c1, r1]) => {
    const left = px(c0) - V / 2, right = px(c1) + V / 2;
    const top = py(r0) + V / 2, bottom = py(r1) - V / 2;
    const w = (right - left) / V, h = (top - bottom) / V;
    const cx = (left + right) / 2, cy = (top + bottom) / 2;
    bar(cx / V, top / V - t / 2, w, t);
    bar(cx / V, bottom / V + t / 2, w, t);
    bar(left / V + t / 2, cy / V, t, h);
    bar(right / V - t / 2, cy / V, t, h);
  });
  // Bridge between the lenses.
  const [, r0] = LENSES[0];
  const bridgeL = px(LENSES[0][2]) + V / 2, bridgeR = px(LENSES[1][0]) - V / 2;
  bar((bridgeL + bridgeR) / 2 / V, py(r0) / V + 0.1, (bridgeR - bridgeL) / V, t);
  // Temples running back to the ears.
  const outerL = px(LENSES[0][0]) - V / 2, outerR = px(LENSES[1][2]) + V / 2;
  const ty = py(r0) / V + 0.1;
  bar(outerL / V - 0.3, ty, t, t, 5.2, z - 2.6);
  bar(outerR / V + 0.3, ty, t, t, 5.2, z - 2.6);

  return (
    <group>
      {bars.map((b, i) => (
        <mesh key={i} position={[b.x * V, b.y * V, b.z]}>
          <boxGeometry args={[b.w, b.h, b.d]} />
          <meshStandardMaterial color="#111014" roughness={0.35} />
        </mesh>
      ))}
      {LENSES.map(([c0, r0, c1, r1], i) => (
        <mesh key={"l" + i} position={[(px(c0) + px(c1)) / 2, (py(r0) + py(r1)) / 2, z * V]}>
          <planeGeometry args={[(c1 - c0 + 1) * V, (r1 - r0 + 1) * V]} />
          <meshPhysicalMaterial color="#dff1ff" transparent opacity={0.12} roughness={0.05} clearcoat={1} depthWrite={false} />
        </mesh>
      ))}
    </group>
  );
}

export default function Astronaut() {
  const root = useRef();
  const body = useRef();
  const head = useRef();
  const armL = useRef();
  const armR = useRef();
  const { camera, size } = useThree();

  const highlight = useMemo(() => new THREE.TorusGeometry(0.62, 0.035, 8, 40, Math.PI * 0.45), []);
  const packGeo = useMemo(() => new RoundedBoxGeometry(0.85, 0.95, 0.35, 3, 0.12), []);
  const pokeRequest = useRef(false);

  useFrame((s, dt) => {
    if (state.paused) return;
    const t = s.clock.elapsedTime;
    if (pokeRequest.current) { state.poke = t; pokeRequest.current = false; }
    const n = STOPS.length - 1;
    const p = state.smooth * n; // section index space
    const hero = THREE.MathUtils.clamp(p, 0, 1); // 0 in hero, 1 once you scroll past it

    // Hero: big, at the origin. After that: a guide that sits beside the content,
    // on the side opposite each card (offsets are in camera space, per stop).
    const i = Math.min(Math.floor(p), n - 1);
    const k = THREE.MathUtils.smootherstep(p - i, 0, 1);
    const key = state.mobile ? "astroMobile" : "astro";
    offA.fromArray(STOPS[i][key]); offB.fromArray(STOPS[i + 1][key]);
    tmpV.lerpVectors(offA, offB, k).applyQuaternion(camera.quaternion).add(camera.position);
    const target = heroPos.set(0, state.mobile ? 0.9 : 0.45, 0).lerp(tmpV, THREE.MathUtils.smoothstep(hero, 0, 1));
    root.current.position.lerp(target, 1 - Math.pow(0.0005, dt));
    const scale = THREE.MathUtils.lerp(state.mobile ? 0.7 : 0.82, state.mobile ? 0.38 : 0.5, hero);
    root.current.scale.setScalar(scale);

    // Float, plus a lean from scroll speed.
    const v = THREE.MathUtils.clamp(state.velocity * 0.02, -0.6, 0.6);
    body.current.position.y = Math.sin(t * 1.1) * 0.12;
    body.current.rotation.z = Math.sin(t * 0.7) * 0.08 - v * 0.4;
    body.current.rotation.x = v * 0.5;

    // Face the camera, then look at the pointer.
    root.current.quaternion.slerp(camera.quaternion, 1 - Math.pow(0.001, dt));
    head.current.rotation.y = THREE.MathUtils.lerp(head.current.rotation.y, state.pointer.x * 0.5, 0.08);
    head.current.rotation.x = THREE.MathUtils.lerp(head.current.rotation.x, -state.pointer.y * 0.3, 0.08);

    // Arms: idle drift, a wave when poked or at the contact stop.
    const sincePoke = t - state.poke;
    const waving = sincePoke < 1.6 || p > n - 0.5;
    armR.current.rotation.z = waving ? 2.3 + Math.sin(t * 9) * 0.35 : 0.5 + Math.sin(t * 1.3) * 0.15;
    armL.current.rotation.z = -0.5 - Math.sin(t * 1.1 + 1) * 0.15;
    // Spin when poked.
    if (sincePoke < 0.9) body.current.rotation.y = (sincePoke / 0.9) * Math.PI * 2;
    else body.current.rotation.y = Math.sin(t * 0.4) * 0.25;

    // Screen position for the speech bubble.
    tmpV.setFromMatrixPosition(head.current.matrixWorld).project(camera);
    state.astroScreen.x = (tmpV.x * 0.5 + 0.5) * size.width;
    state.astroScreen.y = (-tmpV.y * 0.5 + 0.5) * size.height;
    state.astroScreen.visible = tmpV.z < 1;
  });

  const poke = (e) => {
    e.stopPropagation();
    pokeRequest.current = true;
    window.dispatchEvent(new CustomEvent("astro-poke"));
  };

  return (
    <group ref={root}>
      <group ref={body} onClick={poke} onPointerOver={() => (document.body.style.cursor = "pointer")}
        onPointerOut={() => (document.body.style.cursor = "")}>
        {/* Head and helmet */}
        <group ref={head} position={[0, 0.95, 0]}>
          <group position={[0, 0.02, 0.12]}>
            <Glasses />
          </group>
          <VoxelHead />
          <mesh>
            <sphereGeometry args={[0.82, 48, 48]} />
            <meshPhysicalMaterial color="#cfe9ff" transparent opacity={0.16} roughness={0.05}
              clearcoat={1} clearcoatRoughness={0.05} depthWrite={false} />
          </mesh>
          <mesh geometry={highlight} position={[0, 0.02, 0.42]} rotation={[0, 0, Math.PI * 0.55]}>
            <meshBasicMaterial color="#ffffff" transparent opacity={0.85} />
          </mesh>
          <mesh position={[0.36, 0.38, 0.62]}>
            <sphereGeometry args={[0.05, 12, 12]} />
            <meshBasicMaterial color="#ffffff" />
          </mesh>
          {/* Antenna */}
          <mesh position={[0.45, 0.78, -0.1]} rotation={[0, 0, -0.35]}>
            <cylinderGeometry args={[0.018, 0.018, 0.4, 8]} />
            <meshStandardMaterial color={SUIT_SHADE} />
          </mesh>
          <mesh position={[0.52, 0.98, -0.1]}>
            <sphereGeometry args={[0.07, 16, 16]} />
            <meshStandardMaterial color={ACCENT} emissive={ACCENT} emissiveIntensity={1.6} />
          </mesh>
        </group>
        {/* Collar */}
        <mesh position={[0, 0.2, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.5, 0.11, 16, 40]} />
          <meshStandardMaterial color={ACCENT} roughness={0.5} />
        </mesh>
        {/* Torso */}
        <mesh position={[0, -0.35, 0]}>
          <capsuleGeometry args={[0.55, 0.45, 12, 24]} />
          <meshStandardMaterial color={SUIT} roughness={0.75} />
        </mesh>
        {/* Chest panel */}
        <mesh position={[0, -0.3, 0.52]}>
          <boxGeometry args={[0.46, 0.3, 0.08]} />
          <meshStandardMaterial color="#2c2a48" roughness={0.4} />
        </mesh>
        {[["#5ff2c2", -0.12], ["#ffd166", 0], ["#ff5fa2", 0.12]].map(([c, x]) => (
          <mesh key={c} position={[x, -0.3, 0.57]}>
            <sphereGeometry args={[0.04, 12, 12]} />
            <meshStandardMaterial color={c} emissive={c} emissiveIntensity={1.3} />
          </mesh>
        ))}
        {/* Belt */}
        <mesh position={[0, -0.72, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.53, 0.06, 12, 40]} />
          <meshStandardMaterial color={ACCENT} />
        </mesh>
        {/* Backpack */}
        <mesh position={[0, -0.25, -0.6]} geometry={packGeo}>
          <meshStandardMaterial color={SUIT_SHADE} roughness={0.7} />
        </mesh>
        {/* Arms (pivot at shoulders) */}
        <group ref={armL} position={[-0.6, -0.05, 0]}>
          <Limb from={[0, 0, 0]} to={[0, -0.6, 0]} r={0.15} />
          <mesh position={[0, -0.82, 0]}>
            <sphereGeometry args={[0.17, 16, 16]} />
            <meshStandardMaterial color={ACCENT} />
          </mesh>
        </group>
        <group ref={armR} position={[0.6, -0.05, 0]}>
          <Limb from={[0, 0, 0]} to={[0, -0.6, 0]} r={0.15} />
          <mesh position={[0, -0.82, 0]}>
            <sphereGeometry args={[0.17, 16, 16]} />
            <meshStandardMaterial color={ACCENT} />
          </mesh>
        </group>
        {/* Legs */}
        <Limb from={[-0.25, -0.95, 0]} to={[-0.32, -1.55, 0.05]} r={0.18} />
        <Limb from={[0.25, -0.95, 0]} to={[0.34, -1.5, -0.08]} r={0.18} />
        <mesh position={[-0.33, -1.82, 0.1]}>
          <sphereGeometry args={[0.21, 16, 16]} />
          <meshStandardMaterial color="#3a3758" />
        </mesh>
        <mesh position={[0.35, -1.77, -0.03]}>
          <sphereGeometry args={[0.21, 16, 16]} />
          <meshStandardMaterial color="#3a3758" />
        </mesh>
      </group>
    </group>
  );
}
