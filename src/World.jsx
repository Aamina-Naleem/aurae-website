'use client';
import * as THREE from 'three';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Sparkles } from '@react-three/drei';

// Only the flower, its background and its messages. Your own nav and headline sit on top.
const NOTES = [
  ['Begin', 'Small steps still move you forward.'],
  ['Courage', 'Be scared. Go anyway.'],
  ['Patience', 'Quiet roots make bright blooms.'],
  ['Release', 'Let it fall. Keep your light.'],
  ['Worth', 'You are enough, even on slow days.'],
  ['Resilience', 'You have bloomed through harder.'],
  ['Focus', 'Water what matters most.'],
  ['Joy', 'Find one soft thing and stay a while.'],
].map(([title, message]) => ({ title, message }));

// Bloom timing in seconds: tune these to make it slower or faster
const BLOOM_WAIT = 3;    // lets the last petal land first
const BLOOM_GAP = 0.7;   // pause between one petal opening and the next
const BLOOM_OPEN = 6;    // how long each petal takes to open

// How the bloom is posed: pitched back and turned to show its depth
const HEAD = [-0.78, -0.42, 0.15]; // first number: tilt back, second: turn sideways
const UNHEAD = new THREE.Quaternion().setFromEuler(new THREE.Euler(...HEAD)).invert();

// Seeded random, so the flower looks the same on every visit
const rng = (seed) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

function canvasTexture(draw, color = true) {
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  draw(c.getContext('2d'), rng(11));
  const t = new THREE.CanvasTexture(c);
  if (color) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

function veins(x, rand, style, count, reach, width) {
  x.strokeStyle = style;
  for (let i = 0; i < count; i++) {
    const s = (i / (count - 1) - 0.5) * 2;
    const len = reach * (0.65 + rand() * 0.35);
    x.lineWidth = width * (0.5 + rand());
    x.beginPath();
    x.moveTo(256 + s * 20, 512);
    x.bezierCurveTo(256 + s * 90, 512 - len * 0.4, 256 + s * 230 + rand() * 24, 512 - len * 0.7, 256 + s * 270, 512 - len);
    x.stroke();
  }
}

const petalPaint = (x, rand) => {
  const g = x.createLinearGradient(0, 512, 0, 0);
  [[0, '#140006'], [0.24, '#3d0113'], [0.38, '#7d0a2a'], [0.68, '#a1143a'], [1, '#bd3654']]
    .forEach(([s, c]) => g.addColorStop(s, c));
  x.fillStyle = g;
  x.fillRect(0, 0, 512, 512);
  // soft mottling, like living tissue
  for (let i = 0; i < 260; i++) {
    const px = rand() * 512, py = rand() * 512, rad = 12 + rand() * 40;
    const m = x.createRadialGradient(px, py, 0, px, py, rad);
    m.addColorStop(0, rand() > 0.5 ? 'rgba(220,70,100,.09)' : 'rgba(50,0,18,.12)');
    m.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = m;
    x.fillRect(px - rad, py - rad, rad * 2, rad * 2);
  }
  x.filter = 'blur(2px)';
  veins(x, rand, 'rgba(28,0,8,.65)', 9, 260, 10);
  veins(x, rand, 'rgba(50,0,16,.3)', 22, 490, 2.5);
  x.filter = 'none';
};
const petalRelief = (x, rand) => {
  x.fillStyle = '#808080';
  x.fillRect(0, 0, 512, 512);
  veins(x, rand, '#333', 30, 500, 3);
  veins(x, rand, '#bbb', 30, 480, 4);
};
const leafPaint = (x, rand) => {
  x.fillStyle = '#1f4a2e';
  x.fillRect(0, 0, 512, 512);
  x.strokeStyle = '#6f9a62';
  x.lineWidth = 7;
  x.beginPath(); x.moveTo(256, 512); x.lineTo(256, 20); x.stroke();
  x.lineWidth = 2.5;
  for (let y = 470; y > 60; y -= 55) for (const s of [-1, 1]) {
    x.beginPath(); x.moveTo(256, y); x.quadraticCurveTo(256 + s * 100, y - 20, 256 + s * 240, y - 110 - rand() * 30); x.stroke();
  }
};

// Middle glow: change these two to make it softer or stronger
const GLOW = 0.9; // light on the petals
const HALO = 0.4; // hazy light around the centre

// Light only (the petal colours stay as they are): bright at the base, fading along the veins
const glowPaint = (x, rand) => {
  petalPaint(x, rng(11));
  x.fillStyle = 'rgba(0,0,0,.96)';
  x.fillRect(0, 0, 512, 512);
  x.globalCompositeOperation = 'lighter';
  const g = x.createLinearGradient(0, 512, 0, 0);
  [[0, '#ffc25c'], [0.2, '#ff7a26'], [0.38, 'rgba(230,50,30,.45)'], [0.62, 'rgba(160,10,40,0)']]
    .forEach(([s, c]) => g.addColorStop(s, c));
  x.fillStyle = g;
  x.fillRect(0, 0, 512, 512);
  x.filter = 'blur(1.5px)';
  veins(x, rand, 'rgba(255,140,50,.3)', 19, 390, 3);
  x.filter = 'none';
};

const haloPaint = (x) => {
  const g = x.createRadialGradient(256, 256, 0, 256, 256, 256);
  g.addColorStop(0, 'rgba(255,205,120,1)');
  g.addColorStop(0.25, 'rgba(255,120,50,.55)');
  g.addColorStop(1, 'rgba(255,60,40,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, 512, 512);
};

// Cupped, crinkled petal. Each seed gives a slightly different one.
function makePetal(length, width, seed, leaf = false) {
  const r = rng(seed);
  const ph = r() * 6;
  const geo = new THREE.PlaneGeometry(1, 1, 40, 48);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const u = pos.getX(i) * 2;
    const v = pos.getY(i) + 0.5;
    if (leaf) {
      const w = width * Math.sin(Math.PI * Math.pow(v, 0.75)) * (1 + 0.06 * Math.abs(Math.sin(v * 45)) * Math.abs(u));
      pos.setXYZ(i, u * w + Math.sin(v * 3) * 0.1, v * length, Math.abs(u) * w * 0.45 - v * v * 0.65 + Math.sin(u * 4 + v * 7) * 0.04);
      continue;
    }
    const w = 0.04 + width * Math.pow(v, 0.75) * (1 - 0.12 * v ** 5);
    const y = length * (v - u * u * v ** 3 * 0.27) + ((Math.sin(u * 8 + ph) * 0.06 + Math.sin(u * 19 + ph) * 0.022) - Math.exp(-u * u * 30) * 0.07) * v ** 5;
    const z =
      u * u * v * 0.3 - v ** 4 * 0.42 + Math.sin(v * Math.PI) * 0.2 + u * v * 0.1 +
      Math.sin(u * 13 + ph) * 0.035 * v * v + Math.sin(u * 6 - v * 9 + ph) * 0.06 * v ** 3;
    pos.setXYZ(i, u * w, y, z);
  }
  geo.computeVertexNormals();
  return geo;
}

const tube = (pts, r) =>
  new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), 48, r, 12);

const PetalMaterial = ({ tex, glow }) => (
  <meshPhysicalMaterial
    map={tex.petal} bumpMap={tex.relief} bumpScale={1.2} side={THREE.DoubleSide}
    roughness={0.78} sheen={0.35} sheenColor="#e0566f" sheenRoughness={0.6}
    emissive="#ffffff" emissiveMap={tex.glow} emissiveIntensity={glow ? GLOW + 0.4 : GLOW}
  />
);

const hover = (set) => ({
  onPointerOver: (e) => { e.stopPropagation(); set(true); document.body.style.cursor = 'pointer'; },
  onPointerOut: () => { set(false); document.body.style.cursor = 'auto'; },
});

function Petal({ i, geo, tex, fallen, onSelect, calm }) {
  const ref = useRef();
  const progress = useRef(0);
  const [hovered, setHovered] = useState(false);
  const inner = i >= 5;

  const move = useMemo(() => {
    const angle = inner ? ((i - 5) / 3) * Math.PI * 2 + 0.6 : (i / 5) * Math.PI * 2 + 0.15;
    const q = (x, y, z) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z, 'ZXY'));
    return {
      open: q(inner ? 1.02 : 0.42, 0, angle),
      rest: q(-1.3, 0, i * 2.4).premultiply(UNHEAD),
      spot: new THREE.Vector3([-1.6, 1.1, -0.7, 1.7, 0.3, -1.1, 1.4, -0.2][i], -2.55 + i * 0.012, 0.4 + (i % 3) * 0.35),
      wobble: new THREE.Quaternion(),
      euler: new THREE.Euler(),
    };
  }, [i, inner]);

  useFrame((_, delta) => {
    const step = delta / (calm ? 0.6 : fallen ? 3.8 : 1.6);
    progress.current = THREE.MathUtils.clamp(progress.current + (fallen ? step : -step), 0, 1);
    const p = progress.current;
    const e = p * p * (3 - 2 * p);
    const air = calm ? 0 : Math.sin(p * Math.PI);
    const flutter = Math.sin(p * Math.PI * 4 + i);
    const g = ref.current;
    g.position.set(move.spot.x * e + flutter * air * 0.45, move.spot.y * p * p, move.spot.z * e + air * 0.5).applyQuaternion(UNHEAD);
    if (inner) g.position.z += 0.06 * (1 - e);
    move.euler.set(flutter * air * 0.9, air * flutter * 0.6, 0);
    g.quaternion.slerpQuaternions(move.open, move.rest, e).multiply(move.wobble.setFromEuler(move.euler));
    g.scale.setScalar(THREE.MathUtils.lerp(g.scale.x, (hovered && !fallen ? 1.05 : 1) * (1 - e * 0.45), 0.15));
  });

  return (
    <mesh ref={ref} geometry={geo} castShadow receiveShadow {...hover(setHovered)}
      onClick={(e) => { e.stopPropagation(); onSelect(i); }}>
      <PetalMaterial tex={tex} glow={hovered} />
    </mesh>
  );
}

// The second flower: opens slowly, one petal at a time
function Bud({ geo, tex, open, onSelect, calm, narrow }) {
  const petals = useRef([]);
  const light = useRef();
  const time = useRef(0);
  const total = BLOOM_WAIT + BLOOM_GAP * 4 + BLOOM_OPEN;
  const [hovered, setHovered] = useState(false);

  useFrame((_, delta) => {
    time.current = THREE.MathUtils.clamp(time.current + (open ? delta : -delta * 5), 0, total);
    let sum = 0;
    petals.current.forEach((m, i) => {
      if (!m) return;
      const p = calm
        ? (open ? 1 : 0)
        : THREE.MathUtils.clamp((time.current - BLOOM_WAIT - i * BLOOM_GAP) / BLOOM_OPEN, 0, 1);
      const e = p * p * (3 - 2 * p);
      sum += e;
      m.rotation.x = THREE.MathUtils.lerp(1.45, 0.48, e);
      m.scale.setScalar(THREE.MathUtils.lerp(0.55, 1, e));
    });
    light.current.intensity = (sum / 5) * 3;
  });

  return (
    <group position={narrow ? [-1.85, -1.2, -0.3] : [-2.3, -0.95, 0]} rotation={[-0.15, -0.2, 0.4]}
      {...hover(setHovered)} onClick={(e) => { e.stopPropagation(); onSelect(); }}>
      <pointLight ref={light} position={[0, 0.3, 0.9]} color="#ffb08a" intensity={0} distance={4} />
      <group rotation={[-1.2, 0, 0]}>
        {[0, 1, 2, 3, 4].map((i) => (
          <group key={i} rotation={[0, 0, i * 1.257]}>
            <mesh ref={(m) => (petals.current[i] = m)} geometry={geo} castShadow>
              <PetalMaterial tex={tex} glow={hovered} />
            </mesh>
          </group>
        ))}
      </group>
      {[0, 1, 2, 3, 4].map((i) => (
        <group key={i} rotation={[0, i * 1.257, 0]}>
          <mesh position={[0, 0.2, 0.17]} rotation={[0.42, 0, 0]}>
            <coneGeometry args={[0.1, 0.75, 8]} />
            <meshStandardMaterial color="#3f7a45" roughness={0.75} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

function SideBloom({ a, position, scale, tilt }) {
  return (
    <group position={position} scale={scale}>
      <group rotation={tilt}>
        {[0, 1, 2, 3, 4].map((i) => (
          <group key={i} rotation={[0, 0, i * 1.257]}>
            <mesh geometry={a.petals[i]} rotation={[0.45, 0, 0]}>
              <meshStandardMaterial map={a.tex.petal} bumpMap={a.tex.relief} color="#b9a0ad" roughness={0.85} side={THREE.DoubleSide} />
            </mesh>
          </group>
        ))}
        <mesh geometry={a.stamen} scale={0.85}><meshStandardMaterial color="#b85468" /></mesh>
        <mesh position={[0.27, 0.57, 1.26]}><sphereGeometry args={[0.13, 10, 10]} /><meshStandardMaterial color="#c99232" roughness={0.9} /></mesh>
      </group>
      {[-1.9, 1.7].map((z) => (
        <mesh key={z} geometry={a.leaf} position={[0, -0.3, -0.7]} rotation={[-0.2, 0, z]} scale={1.3}>
          <meshStandardMaterial map={a.tex.leaf} color="#8fa596" side={THREE.DoubleSide} />
        </mesh>
      ))}
    </group>
  );
}

function Flower({ fallen, onPetal, onBud, calm }) {
  const ref = useRef();
  const { size, viewport } = useThree();
  const narrow = size.width < 820;

  const a = useMemo(() => {
    const pts = [[0, 0, 0.1], [0.05, 0.2, 0.75], [0.3, 0.65, 1.45]];
    const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)));
    const r = rng(5);
    const up = new THREE.Vector3(0, 1, 0);
    return {
      tex: { petal: canvasTexture(petalPaint), relief: canvasTexture(petalRelief, false), leaf: canvasTexture(leafPaint), glow: canvasTexture(glowPaint), halo: canvasTexture(haloPaint) },
      petals: NOTES.map((_, i) => makePetal(i < 5 ? 2 : 1.05, i < 5 ? 0.98 : 0.44, i + 3)),
      bud: makePetal(1.3, 0.62, 21),
      leaf: makePetal(1.9, 0.62, 2, true),
      stem: tube([[0.5, -4.8, -0.5], [-0.12, -3.1, -0.55], [0.22, -1.55, -0.85], [0.28, -0.55, -0.5], [0, 0, -0.05]], 0.065),
      budStem: tube([[0.05, -2.3, -0.7], [-1.4, -2.05, -0.4], [-2.3, -0.95, 0]], 0.042),
      budStemNarrow: tube([[0.05, -2.3, -0.7], [-1.2, -2.1, -0.55], [-1.85, -1.2, -0.3]], 0.042),
      stamen: tube(pts, 0.035),
      // Fine filaments tipped with pollen
      anthers: Array.from({ length: 70 }, () => {
        const base = curve.getPoint(0.55 + r() * 0.38);
        const dir = new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).normalize();
        const len = 0.08 + r() * 0.08;
        return {
          mid: base.clone().addScaledVector(dir, len / 2),
          end: base.clone().addScaledVector(dir, len),
          q: new THREE.Quaternion().setFromUnitVectors(up, dir),
          len,
        };
      }),
      stigmas: [0, 1, 2, 3, 4].map((i) => {
        const end = [0.3 + Math.cos(i * 1.257) * 0.13, 0.67 + Math.sin(i * 1.257) * 0.13, 1.6];
        return { end, arm: tube([pts[2], end], 0.012) };
      }),
    };
  }, []);

  useFrame(({ pointer, clock }) => {
    const sway = calm ? 0 : Math.sin(clock.elapsedTime * 0.4) * 0.05;
    ref.current.rotation.y = THREE.MathUtils.lerp(ref.current.rotation.y, pointer.x * 0.14 + sway, 0.04);
    ref.current.rotation.x = THREE.MathUtils.lerp(ref.current.rotation.x, -pointer.y * 0.06, 0.04);
  });

  const scale = narrow ? Math.min(0.85, viewport.width / 4.8) : Math.min(0.95, viewport.width / 10);
  const stemMat = <meshStandardMaterial color="#47733f" roughness={0.8} />;

  return (
    <group ref={ref} scale={scale} position={narrow ? [0.1, 0.4, 0] : [viewport.width * 0.15, 0.35, 0]}>
      <mesh geometry={a.stem}>{stemMat}</mesh>
      <mesh geometry={narrow ? a.budStemNarrow : a.budStem}>{stemMat}</mesh>
      {[[[0.1, -2.1, -0.6], [0.3, 0.3, -1.1], 1.1], [[0.1, -1.9, -0.6], [-0.2, -0.3, 1.15], 0.95], [[0, -0.5, -0.8], [-0.3, 0, -2.1], 0.9]]
        .map(([p, r, s], i) => (
          <mesh key={i} geometry={a.leaf} position={p} rotation={r} scale={s} receiveShadow castShadow>
            <meshStandardMaterial map={a.tex.leaf} roughness={0.55} side={THREE.DoubleSide} />
          </mesh>
        ))}

      <group rotation={HEAD}>
        {/* green cup under the petals, like the side flower */}
        <mesh position={[0, 0, -0.28]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.2, 0.075, 0.5, 10]} />
          {stemMat}
        </mesh>
        {[0, 1, 2, 3, 4].map((i) => (
          <group key={i} rotation={[0, 0, i * 1.257 + 0.8]}>
            <mesh position={[0, 0.3, -0.22]} rotation={[-0.55, 0, 0]} scale={[1, 1, 0.45]}>
              <coneGeometry args={[0.16, 0.8, 8]} />
              {stemMat}
            </mesh>
          </group>
        ))}
        {NOTES.map((_, i) => (
          <Petal key={i} i={i} geo={a.petals[i]} tex={a.tex} calm={calm} fallen={fallen.includes(i)} onSelect={onPetal} />
        ))}

        {/* the glow in the middle; it dims a little as petals fall */}
        <pointLight position={[0, 0.1, 0.55]} color="#ff9a3d" distance={2.4}
          intensity={2.5 * (1 - fallen.length / 10)} />
        <sprite position={[0.02, 0.08, 0.45]} scale={1.8} raycast={() => null}>
          <spriteMaterial map={a.tex.halo} transparent depthWrite={false} depthTest={false}
            blending={THREE.AdditiveBlending} opacity={HALO * (1 - fallen.length / 12)} />
        </sprite>

        <mesh geometry={a.stamen} castShadow><meshStandardMaterial color="#f2788a" roughness={0.6} /></mesh>
        {a.anthers.map((f, i) => (
          <group key={i}>
            <mesh position={f.mid} quaternion={f.q}>
              <cylinderGeometry args={[0.005, 0.007, f.len, 5]} />
              <meshStandardMaterial color="#ffb3a6" />
            </mesh>
            <mesh position={f.end} quaternion={f.q} scale={[1, 0.7, 1]} castShadow>
              <sphereGeometry args={[0.024, 8, 8]} />
              <meshStandardMaterial color="#ffc54d" emissive="#a86a10" emissiveIntensity={0.4} roughness={0.9} />
            </mesh>
          </group>
        ))}
        {a.stigmas.map((s, i) => (
          <group key={i}>
            <mesh geometry={s.arm}><meshStandardMaterial color="#e8566c" /></mesh>
            <mesh position={s.end}>
              <sphereGeometry args={[0.048, 16, 16]} />
              <meshPhysicalMaterial color="#9c0626" roughness={1} sheen={1} sheenColor="#ff5a70" />
            </mesh>
          </group>
        ))}
      </group>

      <SideBloom a={a} position={[2.5, 1.5, -2.6]} scale={0.66} tilt={[-0.3, -0.7, 0.6]} />
      <SideBloom a={a} position={[2.3, -2.1, -1.6]} scale={0.56} tilt={[-0.6, -0.4, -0.4]} />
      <SideBloom a={a} position={[-1.5, -2.9, -1.8]} scale={0.5} tilt={[-0.5, 0.5, 0.9]} />

      <Bud geo={a.bud} tex={a.tex} calm={calm} narrow={narrow}
        open={fallen.length === NOTES.length} onSelect={onBud} />
    </group>
  );
}

// Fixed positions for the stars (seeded, so server and browser match)
const starRand = rng(42);
const STARS = Array.from({ length: 60 }, () => ({
  left: `${(starRand() * 100).toFixed(2)}%`,
  top: `${(starRand() * 65).toFixed(2)}%`,
  size: `${(1 + starRand() * 2).toFixed(1)}px`,
  delay: `${(-starRand() * 6).toFixed(1)}s`,
}));

// A night garden: moon, drifting aurora, stars, and a dawn that rises when the flower blooms
const CSS = `
.hb{position:absolute;inset:0;min-height:620px;overflow:hidden;color:#fbf0ea;font-family:inherit;
  background:radial-gradient(circle at 66% 45%,#47183a,#1d0b22 48%,#0e0713 85%)}
.hb-sky{position:absolute;inset:0;overflow:hidden;pointer-events:none}
.hb-sky i{position:absolute;display:block;border-radius:50%}
.hb-sky .hb-aurora{width:60vw;height:38vw;filter:blur(70px);opacity:.45;animation:hb-drift 18s ease-in-out infinite alternate}
.hb-moon{width:clamp(180px,24vw,380px);aspect-ratio:1;left:64%;top:40%;translate:-50% -50%;
  background:radial-gradient(circle,rgba(255,214,210,.34),rgba(232,128,146,.18) 55%,transparent 70%);
  box-shadow:0 0 0 1px rgba(255,214,210,.12),0 0 0 4vw rgba(255,214,210,.025),0 0 0 9vw rgba(255,214,210,.015)}
.hb-star{background:#ffe6ee;animation:hb-twinkle 6s ease-in-out infinite}
.hb-sky .hb-shoot{top:14%;left:35%;width:110px;height:1.5px;opacity:0;
  background:linear-gradient(90deg,transparent,#ffe6ee);animation:hb-shoot 11s ease-in 3s infinite}
.hb-dawn{position:absolute;inset:0;opacity:0;transition:opacity 2s;
  background:radial-gradient(ellipse at 62% 105%,rgba(255,170,120,.45),rgba(230,100,140,.2) 35%,transparent 68%)}
.hb-awake .hb-dawn{opacity:1;transition:opacity 9s ease 3s}
.hb canvas{position:relative}
@keyframes hb-drift{to{transform:translate(12vw,6vh) rotate(18deg) scale(1.2)}}
@keyframes hb-twinkle{0%,100%{opacity:.12}50%{opacity:.85}}
@keyframes hb-shoot{0%{transform:translate(0,0) rotate(18deg);opacity:0}3%{opacity:.8}10%,100%{transform:translate(28vw,9vw) rotate(18deg);opacity:0}}
.hb-panel{position:absolute;right:var(--edge,clamp(2.5rem,5vw,6rem));bottom:4.75rem;width:250px;z-index:5;text-align:center}
.hb-card{padding:1.3rem 1.2rem;margin-bottom:.8rem;border-radius:22px;background:rgba(40,14,34,.66);
  backdrop-filter:blur(16px);border:1px solid rgba(226,170,184,.25);animation:hb-in .9s ease both}
.hb-card h2{font:italic 1.5rem Georgia,serif;color:#f0b4b8;margin:0 0 .4rem}
.hb-card p{font-size:.95rem;line-height:1.6;margin:0}
.hb-bar{padding:.7rem .6rem .4rem;border-radius:20px;background:rgba(40,14,34,.45);backdrop-filter:blur(10px)}
.hb-hint{font-size:.85rem;color:#e6c4d0}
@keyframes hb-in{from{opacity:0;transform:translateY(12px)}}
.hb-dots{display:flex;flex-wrap:nowrap;justify-content:center;margin-top:.3rem}
.hb button{cursor:pointer;background:none;border:0;color:inherit;font:inherit}
.hb-dot{width:25px;height:26px;padding:7.5px 7px;flex:none}
.hb-dot span{display:block;width:100%;height:100%;border-radius:50% 0 50% 50%;background:#f0566c}
.hb-dot[data-fallen=true] span{background:none;box-shadow:inset 0 0 0 1px #f4c470}
.hb .hb-reset{font-size:.8rem;color:#f4c470;text-decoration:underline;padding:.4rem 0 0}
@media(max-width:819px){.hb-panel{left:1rem;right:1rem;bottom:1rem;width:auto}}
@media(prefers-reduced-motion:reduce){.hb-card,.hb-sky i{animation:none}.hb-shoot{display:none!important}}
`;

const AURORAS = [
  { left: '40%', top: '-15%', background: '#7a46b8' },
  { left: '62%', top: '55%', background: '#1f7a68', animationDelay: '-7s' },
  { left: '30%', top: '50%', background: '#a82e62', animationDelay: '-12s' },
];

export default function World() {
  const [fallen, setFallen] = useState([]);
  const [note, setNote] = useState(null);
  const [calm, setCalm] = useState(false);
  const bloomed = fallen.length === NOTES.length;

  useEffect(() => {
    setCalm(window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    return () => { document.body.style.cursor = 'auto'; };
  }, []);

  const pick = (i) => {
    setFallen((f) => (f.includes(i) ? f : [...f, i]));
    setNote(NOTES[i]);
  };
  const left = NOTES.length - fallen.length;
  const pickBud = () => setNote(left
    ? { title: 'Not yet', message: `This bud opens when every petal has fallen. ${left} to go.` }
    : { title: 'Your next bloom', message: 'Whatever you let go of, you are still growing.' });

  return (
    <div className={bloomed ? 'hb hb-awake' : 'hb'}>
      <style>{CSS}</style>
      <div className="hb-sky" aria-hidden="true">
        {AURORAS.map((s, i) => <i key={i} className="hb-aurora" style={s} />)}
        <i className="hb-moon" />
        {STARS.map((s, i) => (
          <i key={i} className="hb-star" style={{ left: s.left, top: s.top, width: s.size, height: s.size, animationDelay: s.delay }} />
        ))}
        <i className="hb-shoot" />
        <div className="hb-dawn" />
      </div>

      <Canvas shadows camera={{ position: [0, 0, 8], fov: 38 }} dpr={[1, 1.75]} gl={{ alpha: true }}>
        <hemisphereLight args={['#ffe9ee', '#1d2a2a', 0.75]} />
        <directionalLight position={[5, 4, 3]} intensity={2.3} color="#fff1e4" castShadow
          shadow-mapSize={[1024, 1024]} shadow-bias={-0.0005} shadow-normalBias={0.03} />
        <directionalLight position={[-5, 2, -2]} intensity={0.9} color="#8f6ad8" />
        <directionalLight position={[3, 2, -5]} intensity={2.8} color="#ff6f86" />
        <directionalLight position={[-1, -4, 4]} intensity={0.55} color="#ffd9cc" />
        <Flower fallen={fallen} onPetal={pick} onBud={pickBud} calm={calm} />
        {/* dust, plus warm fireflies */}
        <Sparkles count={30} scale={[12, 7, 4]} size={1.3} speed={calm ? 0 : 0.25} opacity={0.22} color="#dcaab4" />
        <Sparkles count={bloomed ? 60 : 14} key={bloomed ? 'many' : 'few'} scale={[10, 5, 3]} size={4}
          speed={calm ? 0 : 0.45} opacity={0.7} color="#ffd58a" />
      </Canvas>

      <div className="hb-panel">
        <div aria-live="polite">
          {note && (
            <div className="hb-card" key={note.title + note.message}>
              <h2>{note.title}</h2>
              <p>{note.message}</p>
            </div>
          )}
        </div>
        <div className="hb-bar">
          <span className="hb-hint">
            {fallen.length === 0 ? 'Click a petal' : bloomed ? 'Watch your bud bloom' : `${left} petals left`}
          </span>
          <div className="hb-dots">
            {NOTES.map((n, i) => (
              <button key={i} className="hb-dot" data-fallen={fallen.includes(i)} onClick={() => pick(i)}
                aria-label={`Petal ${i + 1}: ${n.title}`}><span /></button>
            ))}
          </div>
          {fallen.length > 0 && (
            <button className="hb-reset" onClick={() => { setFallen([]); setNote(null); }}>Gather petals</button>
          )}
        </div>
      </div>
    </div>
  );
}

// Shared with the Discover page
export { makePetal, canvasTexture, petalPaint, petalRelief, glowPaint, haloPaint, tube };