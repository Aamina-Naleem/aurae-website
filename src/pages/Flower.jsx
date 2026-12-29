import { useState, useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Sparkles } from '@react-three/drei';
import { makePetal, canvasTexture, petalPaint, petalRelief, glowPaint, haloPaint, tube } from '../World';
import './Flower.css';

const TESTING = false; // true allows unlimited drops for testing
const FALL_MS = 3000;
const KEY = 'aurae_bloom_v2';

const FLOWERS = [
  { name: 'Beginning', gift: 'Fireflies and a blue butterfly', notes: ['You started. That counts.', 'Small things grow too.', 'Today is enough.', 'You can go slowly.', 'Your first flower is yours.'] },
  { name: 'Self-kindness', gift: 'A moon and stars', notes: ['Speak to yourself softly.', 'Rest is allowed.', 'You are not behind.', 'Forgive one small thing.', 'You deserve your own care.'] },
  { name: 'Courage', gift: 'A thank-you note', notes: ['Try it while unsure.', 'A quiet no is still brave.', 'Ask for what you need.', 'You have done hard things.', 'Your courage is growing.'] },
  { name: 'Hope', gift: 'Garden lanterns', notes: ['Something good can still come.', 'Leave room for surprise.', 'Your wish matters.', 'Tomorrow is unwritten.', 'Look how far you came.'] }
];
const GIFTS = [...FLOWERS.map((f) => f.gift), 'The golden garden'];
const GIFT_TEXT = [
  'You did it. Five drops, and something bloomed because you came back. Be proud of this. A blue butterfly has come to see your garden.',
  'Look up. A moon and stars now watch over your flowers, even on the days that feel dark.',
  'From me, the person behind AURAE: thank you. I made this place hoping someone would stay a while, and you did. Two rose butterflies are for you.',
  'All four flowers are open. Warm lanterns now glow among your flowers.',
  'Your whole garden is glowing gold. Save your keepsake and remember that you kept coming back.'
];
const STAMEN = [[0, 0, 0.1], [0.08, 0.22, 0.75], [0.32, 0.65, 1.4]];
const POLLEN = Array.from({ length: 36 }, (_, i) => {
  const t = 0.5 + (i / 36) * 0.45, a = i * 2.4;
  return [0.32 * t * t + Math.cos(a) * 0.1, 0.65 * t * t + 0.05 + Math.sin(a) * 0.1, 1.4 * t + 0.1];
});
const fresh = { drops: 0, last: '', note: '', past: [], saved: [], opened: [] };
const today = () => new Date().toLocaleDateString('en-CA');

function load() {
  try {
    return { ...fresh, ...JSON.parse(localStorage.getItem(KEY)) };
  } catch {
    return fresh;
  }
}

function saveKeepsake(note) {
  const c = document.createElement('canvas');
  c.width = 1200; c.height = 800;
  const x = c.getContext('2d');
  x.fillStyle = '#37102f'; x.fillRect(0, 0, 1200, 800);
  x.strokeStyle = '#f2cf96'; x.lineWidth = 4; x.strokeRect(40, 40, 1120, 720);
  x.textAlign = 'center'; x.fillStyle = '#fbf2f5';
  x.font = '120px serif'; x.fillText('🌺', 600, 240);
  x.font = '64px Georgia'; x.fillText('I kept coming back.', 600, 380);
  x.font = '32px Georgia'; x.fillText('Four flowers bloomed in AURAE', 600, 450);
  if (note) x.fillText(note.slice(0, 60), 600, 560, 1040);
  const a = document.createElement('a');
  a.href = c.toDataURL('image/png'); a.download = 'my-aurae-bloom.png'; a.click();
}

function Petal({ i, a, isOpen, lit, onPick }) {
  const ref = useRef();
  const mat = useRef();
  useFrame((_, d) => {
    const m = ref.current;
    m.rotation.x = THREE.MathUtils.damp(m.rotation.x, isOpen ? (lit ? 0.2 : 0.4) : 1.35, 1.5, d);
    m.scale.setScalar(THREE.MathUtils.damp(m.scale.x, isOpen ? (lit ? 1.08 : 1) : 0.45, 1.5, d));
    mat.current.emissiveIntensity = THREE.MathUtils.damp(mat.current.emissiveIntensity, lit ? 1.6 : isOpen ? 0.7 : 0.15, 2, d);
  });
  return (
    <group rotation={[0, 0, (i * Math.PI * 2) / 5]}>
      <mesh ref={ref} geometry={a.petals[i]} rotation={[1.35, 0, 0]} scale={0.45}
        onClick={(e) => { e.stopPropagation(); if (isOpen) onPick(i); }}>
        <meshPhysicalMaterial ref={mat} map={a.petal} bumpMap={a.relief} bumpScale={1.2} side={THREE.DoubleSide}
          roughness={0.75} sheen={0.4} sheenColor="#e0566f" emissive="#ffffff" emissiveMap={a.glow} emissiveIntensity={0.15} />
      </mesh>
    </group>
  );
}

// steady pseudo-random, so the bush looks the same on every visit
const rand = (n) => { const v = Math.sin(n * 127.1) * 43758.5453; return v - Math.floor(v); };
const HEROES = [[-3.2, -0.3], [-1.1, 0.7], [1.2, -0.2], [3.2, 0.6]];
const LEAF_COLORS = ['#1f2a1c', '#2c3b22', '#33202a', '#40232c', '#465a2a'];

function Instances({ geometry, count, place, side = THREE.DoubleSide }) {
  const ref = useRef();
  useEffect(() => {
    const o = new THREE.Object3D();
    const c = new THREE.Color();
    for (let i = 0; i < count; i++) {
      c.set(place(o, i));
      o.updateMatrix();
      ref.current.setMatrixAt(i, o.matrix);
      ref.current.setColorAt(i, c);
    }
    ref.current.instanceMatrix.needsUpdate = true;
    ref.current.instanceColor.needsUpdate = true;
  }, [geometry]);
  return (
    <instancedMesh ref={ref} args={[geometry, undefined, count]} frustumCulled={false}>
      <meshStandardMaterial roughness={0.7} side={side} />
    </instancedMesh>
  );
}

const placeLeaf = (o, i) => {
  const angle = rand(i) * Math.PI * 2, r = Math.sqrt(rand(i + 1));
  const x = Math.cos(angle) * r * 4.9;
  const top = 1.5 * Math.sqrt(Math.max(0.1, 1 - (x / 5.2) ** 2));
  o.position.set(x, -2.4 + rand(i + 2) * (top + 2.3), (rand(i + 3) - 0.5) * 1.8);
  o.rotation.set((rand(i + 4) - 0.5) * 1.2, (rand(i + 5) - 0.5) * 1.2, rand(i + 6) * Math.PI * 2);
  o.scale.setScalar(0.22 + rand(i + 7) * 0.2);
  return LEAF_COLORS[Math.floor(rand(i + 8) * LEAF_COLORS.length)];
};

const placeGrass = (o, i) => {
  o.position.set((rand(i + 20) - 0.5) * 15, -2.75, (rand(i + 21) - 0.3) * 3);
  o.rotation.set(0, 0, (rand(i + 22) - 0.5) * 0.7);
  o.scale.set(1, 0.5 + rand(i + 23), 1);
  return ['#3f5c2c', '#55743a', '#6b8a45'][i % 3];
};

function Head({ a, open: target, delay = 0, active, lit, onPick, position, size, tilt }) {
  const ref = useRef();
  const [open, setOpen] = useState(delay ? 0 : target);
  useEffect(() => {
    const id = setTimeout(() => setOpen(target), target ? delay : 0);
    return () => clearTimeout(id);
  }, [target, delay]);
  useFrame(({ clock }) => {
    ref.current.rotation.z = tilt[2] + Math.sin(clock.elapsedTime * 0.5 + position[0] * 3) * 0.04;
  });
  return (
    <group ref={ref} position={position} rotation={tilt} scale={size}>
      {[0, 1, 2, 3, 4].map((i) => (
        <Petal key={i} i={i} a={a} isOpen={i < open} lit={active && lit === i} onPick={active ? onPick : () => {}} />
      ))}
      {open > 0 && (
        <>
          <mesh geometry={a.stamen}><meshStandardMaterial color="#f2788a" /></mesh>
          {POLLEN.filter((_, i) => i % 3 === 0).map((p, i) => (
            <mesh key={i} position={p}><sphereGeometry args={[0.05, 8, 8]} />
              <meshStandardMaterial color="#ffc54d" emissive="#c2740f" /></mesh>
          ))}
        </>
      )}
    </group>
  );
}

function Butterfly({ a, color, size, speed, offset, span }) {
  const ref = useRef();
  const wings = useRef([]);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime * speed + offset;
    ref.current.position.set(Math.sin(t) * span, Math.sin(t * 2.3) * 1.1 + 0.6, 1 + Math.cos(t) * 0.8);
    ref.current.rotation.set(-0.5, 0, -Math.cos(t) * 0.5);
    wings.current.forEach((w, i) => { w.rotation.y = (i ? -1 : 1) * Math.abs(Math.sin(clock.elapsedTime * 9 + offset)) * 1.1; });
  });
  return (
    <group ref={ref} scale={size}>
      {[1, -1].map((side, i) => (
        <group key={side} ref={(w) => { wings.current[i] = w; }}>
          <group scale={[side, 1, 1]}>
            <mesh geometry={a.wing} scale={1.14} position={[0, 0, -0.01]}>
              <meshBasicMaterial color={color} side={THREE.DoubleSide} toneMapped={false} />
            </mesh>
            <mesh geometry={a.wing}><meshBasicMaterial color="#120d1c" side={THREE.DoubleSide} transparent opacity={0.75} /></mesh>
            <mesh position={[0.5, 0.25, 0.02]}><circleGeometry args={[0.13, 16]} />
              <meshBasicMaterial color={color} side={THREE.DoubleSide} toneMapped={false} /></mesh>
          </group>
        </group>
      ))}
      <mesh scale={[0.07, 0.45, 0.07]}><sphereGeometry args={[1, 8, 8]} /><meshBasicMaterial color="#08060d" /></mesh>
    </group>
  );
}

function Drop({ x, y }) {
  const ref = useRef();
  const time = useRef(0);
  useFrame((_, d) => {
    time.current += d;
    const p = Math.min(1, time.current / (FALL_MS / 1000));
    ref.current.position.y = y + 3.5 * (1 - p * p);
  });
  return (
    <group ref={ref} position={[x, y + 3.5, 1.8]}>
      <mesh scale={[0.14, 0.22, 0.14]}>
        <sphereGeometry args={[1, 16, 16]} />
        <meshBasicMaterial color="#a9ddff" toneMapped={false} />
      </mesh>
      <mesh scale={0.3}><sphereGeometry args={[1, 16, 16]} />
        <meshBasicMaterial color="#8fd3ff" transparent opacity={0.25} depthWrite={false} /></mesh>
    </group>
  );
}

function Garden({ drops, falling, lit, onPick, has }) {
  const { viewport } = useThree();
  const a = useMemo(() => {
    const wing = new THREE.Shape();
    wing.moveTo(0, 0);
    wing.bezierCurveTo(0.2, 0.9, 1.2, 0.9, 0.9, 0.15);
    wing.bezierCurveTo(1.1, -0.5, 0.4, -0.8, 0, 0);
    return {
      petal: canvasTexture(petalPaint), relief: canvasTexture(petalRelief, false), glow: canvasTexture(glowPaint),
      petals: [0, 1, 2, 3, 4].map((i) => makePetal(1.95, 1, i + 3)),
      leaf: makePetal(2.3, 0.9, 2, true),
      blade: new THREE.ConeGeometry(0.035, 0.7, 4),
      stamen: tube(STAMEN, 0.035),
      wing: new THREE.ShapeGeometry(wing)
    };
  }, []);

  const scale = Math.min(viewport.width / 10.4, viewport.height / 6.2);
  // while a drop falls it aims at the flower that will grow next
  const target = Math.min(3, Math.floor((falling ? drops : Math.max(0, drops - 1)) / 5));

  return (
    <group scale={scale}>
      <Instances geometry={a.leaf} count={750} place={placeLeaf} />
      <Instances geometry={a.blade} count={600} place={placeGrass} />
      {HEROES.map(([x, y], n) => (
        <group key={n}>
          <Head a={a} position={[x, y, 1.3]} size={0.6} tilt={[-0.25, -x * 0.08, n]} active={n === target}
            open={Math.max(0, Math.min(5, drops - n * 5))} lit={lit} onPick={onPick} />
          {/* background buds wait until all four main flowers have bloomed */}
          {[0, 1, 2, 3, 4].map((k) => {
            const seed = n * 10 + k + 40;
            return (
              <Head key={k} a={a} open={drops >= 20 ? 5 : 0} delay={1500 + (n * 5 + k) * 250} size={0.26 + rand(seed) * 0.14}
                position={[x + (rand(seed + 1) - 0.5) * 2.4, -1.9 + rand(seed + 2) * 3, 0.9 + rand(seed + 3) * 0.3]}
                tilt={[(rand(seed + 4) - 0.6) * 0.8, (rand(seed + 5) - 0.5) * 0.9, seed]} />
            );
          })}
        </group>
      ))}
      {falling && <Drop x={HEROES[target][0]} y={HEROES[target][1]} />}
      {has(0) && (
        <>
          <Sparkles count={25} position={[0, 0, 1.5]} scale={[9, 4, 1]} size={3} speed={0.25} color="#ffe9a0" />
          <Butterfly a={a} color="#3fb4ff" size={0.32} speed={0.3} offset={0} span={4} />
        </>
      )}
      {has(1) && (
        <>
          <mesh position={[4, 2.6, -2]}><sphereGeometry args={[0.28, 32, 32]} />
            <meshBasicMaterial color="#f7efd8" toneMapped={false} /></mesh>
          <Sparkles count={30} position={[0, 2.5, -2]} scale={[11, 1.4, 1]} size={2} speed={0} color="#ffffff" />
        </>
      )}
      {has(2) && [2, 4].map((o) => (
        <Butterfly key={o} a={a} color="#ff8fb8" size={0.22} speed={0.4} offset={o} span={3.2} />
      ))}
      {has(3) && [-4.3, -2, 2.2, 4.4].map((x) => (
        <group key={x} position={[x, -2.2, 1.8]}>
          <mesh><sphereGeometry args={[0.1, 16, 16]} /><meshBasicMaterial color="#ffd08a" toneMapped={false} /></mesh>
          <mesh scale={0.28}><sphereGeometry args={[1, 16, 16]} />
            <meshBasicMaterial color="#ffb45e" transparent opacity={0.25} depthWrite={false} /></mesh>
        </group>
      ))}
      {has(4) && <Sparkles count={90} position={[0, 0, 1]} scale={[11, 5, 2]} size={4} speed={0.3} color="#ffc54d" />}
    </group>
  );
}

export default function Flower() {
  const [data, setData] = useState(load);
  const [picked, setPicked] = useState(null);
  const [quiet, setQuiet] = useState(0);
  const [falling, setFalling] = useState(false);
  const [gift, setGift] = useState(null);

  const { drops, last, note, saved, opened } = data;
  const current = drops ? Math.floor((drops - 1) / 5) : 0;
  const open = drops ? ((drops - 1) % 5) + 1 : 0;
  const earned = drops >= 20 ? 5 : Math.floor(drops / 5);
  const next = GIFTS.findIndex((_, i) => i < earned && !opened.includes(i));
  const finished = drops >= 20;
  const waiting = !TESTING && last === today();
  const message = picked !== null && picked < open ? FLOWERS[current].notes[picked] : '';

  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(data));
    } catch {
      // storage full or blocked
    }
  }, [data]);

  useEffect(() => {
    if (!falling) return;
    const id = setTimeout(() => {
      setFalling(false);
      setData((d) => ({ ...d, drops: d.drops + 1, last: today() }));
      setPicked(drops % 5);
    }, FALL_MS);
    return () => clearTimeout(id);
  }, [falling]);

  // offer each new gift once the petal has had time to open
  useEffect(() => {
    if (next < 0) return;
    const id = setTimeout(() => setGift(next), 2500);
    return () => clearTimeout(id);
  }, [next]);

  useEffect(() => {
    if (!quiet) return;
    const id = setTimeout(() => setQuiet(quiet >= 16 ? 0 : quiet + 1), 4000);
    return () => clearTimeout(id);
  }, [quiet]);

  function closeGift() {
    setData((d) => ({ ...d, opened: [...new Set([...d.opened, gift])] }));
    setGift(null);
  }

  return (
    <main className="bloom-page">
      <nav className="bloom-nav">
        <a href="/" className="bloom-home">AURAE.</a>
        <div><a href="/discover">Discover</a><a href="/journal">Journal</a></div>
      </nav>

      <header>
        <h1>Your Bloom</h1>
        <p>Flower {current + 1} of 4: {FLOWERS[current].name}</p>
      </header>

      <div className="bloom-main">
        <div className="bloom-stage">
          <Canvas camera={{ position: [0, 0, 10], fov: 40 }} dpr={[1, 1.5]} gl={{ alpha: true }}>
            <hemisphereLight args={['#fff0ee', '#25331f', 1]} />
            <directionalLight position={[4, 4, 4]} intensity={2.4} color="#ffe2c4" />
            <directionalLight position={[-5, 1, -1]} intensity={1.4} color="#8f6ad8" />
            <Garden drops={drops} falling={falling} lit={picked} onPick={setPicked} has={(i) => opened.includes(i)} />
          </Canvas>
        </div>

        <section className="bloom-panel">
          <div className="bloom-bar" aria-label={`${open} of 5 petals open`}>
            {[0, 1, 2, 3, 4].map((i) => (
              <button key={i} disabled={i >= open} className={picked === i ? 'on' : ''}
                aria-label={`Read petal ${i + 1}`} onClick={() => setPicked(i)}>{i < open ? '🌺' : '💧'}</button>
            ))}
          </div>
          <p className="bloom-message" role="status">
            {quiet ? (quiet % 2 ? 'Breathe in' : 'Breathe out')
              : falling ? 'Your drop is on its way…'
              : message || 'Give your flower a drop.'}
          </p>
          <div className="bloom-row">
            {!finished && (
              <button className="main" disabled={falling || waiting || gift !== null} onClick={() => setFalling(true)}>
                {falling ? 'Falling…' : waiting ? 'See you tomorrow' : 'Give a drop'}
              </button>
            )}
            <button onClick={() => setQuiet(quiet ? 0 : 1)}>{quiet ? 'Finish' : 'Pause with me'}</button>
            {message && !saved.includes(message) && (
              <button onClick={() => setData((d) => ({ ...d, saved: [...d.saved, message] }))}>Keep message ♡</button>
            )}
          </div>
          {drops === 0 && (
            <label>Write a note to yourself. It stays hidden until all four flowers bloom.
              <textarea rows={3} maxLength={60} value={note} onChange={(e) => setData((d) => ({ ...d, note: e.target.value }))} />
            </label>
          )}
          {TESTING && (
            <button className="bloom-reset" disabled={falling}
              onClick={() => { setData(fresh); setPicked(null); setGift(null); }}>Testing: start over</button>
          )}
        </section>
      </div>

      <section className="bloom-section">
        <h2>Your gifts</h2>
        <div className="bloom-gifts">
          {GIFTS.map((name, i) => (
            <button key={name} disabled={i >= earned} onClick={() => setGift(i)}>
              <span>{i < earned ? '🎁' : '🔒'}</span>
              <strong>{i < earned ? name : 'A surprise'}</strong>
              <small>{i < 4 ? `Flower ${i + 1}` : 'All four flowers'}</small>
            </button>
          ))}
        </div>
      </section>

      <section className="bloom-section">
        <h2>Your 20 drops</h2>
        <div className="bloom-days">
          {Array.from({ length: 20 }, (_, i) => <span key={i} className={i < drops ? 'done' : ''}>{i + 1}</span>)}
        </div>
      </section>

      {saved.length > 0 && (
        <section className="bloom-section">
          <h2>Kept messages</h2>
          {saved.map((s) => <p key={s}>{s}</p>)}
        </section>
      )}

      {gift !== null && (
        <div className="bloom-modal" role="dialog" aria-modal="true" aria-label={GIFTS[gift]}>
          <div>
            <span>🎁</span>
            <h2>{GIFTS[gift]}</h2>
            <p>{GIFT_TEXT[gift]}</p>
            {gift === 4 && (
              <>
                {note && <p>Your first note: “{note}”</p>}
                <button onClick={() => saveKeepsake(note)}>Save my keepsake</button>
              </>
            )}
            <button autoFocus onClick={closeGift}>Add it to my garden</button>
          </div>
        </div>
      )}
    </main>
  );
}