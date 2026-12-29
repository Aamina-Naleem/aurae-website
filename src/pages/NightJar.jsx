import { useState, useEffect, useMemo, useRef } from 'react';
import { Navigate } from 'react-router-dom';
import * as THREE from 'three';
import { Canvas, useFrame } from '@react-three/fiber';
import { Sparkles } from '@react-three/drei';
import { supabase } from '../lib/supabase';
import { Backdrop } from './Discover';
import { makePetal, canvasTexture, petalPaint, petalRelief, glowPaint, tube } from '../World';
import './NightJar.css';

const rand = (n) => { const v = Math.sin(n * 91.7) * 43758.5453; return v - Math.floor(v); };
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
// a simple safety net, it cannot catch every way of saying this
const RISK = /suicid|kill (myself|me)|end (my life|it all)|want to die|hurt(ing)? myself|self.?harm|better off without me/i;
const LETTERS = [
  'You set something down. That takes a quiet kind of strength. Tonight, let your shoulders be soft.',
  'Whatever you let go of, you were the one who carried it this far. Be as gentle with yourself as you would be with a friend.',
  'You do not have to be finished healing to rest. A little lighter is enough for one night.',
  'Some days will feel heavy again. That will not undo tonight. You know now that you can open your hands.',
  'There is room in tomorrow for something good. You do not have to know what it is yet.',
  'You keep showing up for yourself, even quietly. That is worth being proud of.'
];

function useStored(key, initial) {
  const [value, setValue] = useState(() => {
    try { return JSON.parse(localStorage.getItem(key)) ?? initial; } catch { return initial; }
  });
  useEffect(() => {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* storage blocked */ }
  }, [key, value]);
  return [value, setValue];
}

function haloTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const x = c.getContext('2d');
  const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.3, 'rgba(255,255,255,.5)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

function Light({ halo, color, seed, rising, fresh, onPick }) {
  const ref = useRef();
  const lift = useRef(0);
  useFrame(({ clock }, d) => {
    const t = clock.elapsedTime * 0.4 + seed % 97;
    if (rising) lift.current += d;
    const up = lift.current;
    ref.current.position.set(Math.sin(t * 1.3) * 0.75, -1.1 + rand(seed) * 1.9 + Math.sin(t * 2) * 0.18 + up * up, Math.cos(t) * 0.6);
    ref.current.scale.setScalar(Math.max(0.05, 1 - up * 0.3) * (fresh ? 1.3 : 1));
  });
  return (
    <group ref={ref} onClick={(e) => { e.stopPropagation(); onPick(); }}>
      <mesh><sphereGeometry args={[0.085, 16, 16]} /><meshBasicMaterial color="#fff2c2" toneMapped={false} /></mesh>
      <sprite scale={0.8}><spriteMaterial map={halo} color={color} transparent depthWrite={false} blending={THREE.AdditiveBlending} /></sprite>
    </group>
  );
}

function GlassJar({ lights, rising, onPick }) {
  const halo = useMemo(haloTexture, []);
  const shape = useMemo(() => [[0, -1.75], [1.05, -1.72], [1.35, -1.4], [1.38, 0.7], [1.2, 1.15], [0.85, 1.4], [0.85, 1.75], [0.95, 1.8]]
    .map(([x, y]) => new THREE.Vector2(x, y)), []);
  return (
    <Canvas camera={{ position: [0, 0.6, 7], fov: 40 }} dpr={[1, 1.5]} gl={{ alpha: true }}>
      <ambientLight intensity={0.6} />
      <directionalLight position={[3, 4, 5]} intensity={2.4} color="#fff1d6" />
      <directionalLight position={[-5, 1, 2]} intensity={1.4} color="#9a8cff" />
      <pointLight position={[0, -0.3, 0]} intensity={6} color="#ffc14d" />
      <mesh raycast={() => null}>
        <latheGeometry args={[shape, 64]} />
        <meshPhysicalMaterial color="#dcecff" transparent opacity={0.2} roughness={0.04} clearcoat={1} side={THREE.DoubleSide} depthWrite={false} />
      </mesh>
      {[[1.8, 0.95], [1.55, 0.87], [-1.74, 1.06]].map(([y, r]) => (
        <mesh key={y} position={[0, y, 0]} rotation={[Math.PI / 2, 0, 0]} raycast={() => null}>
          <torusGeometry args={[r, 0.045, 12, 80]} /><meshStandardMaterial color="#d8ac4f" metalness={0.8} roughness={0.25} />
        </mesh>
      ))}
      {lights.slice(-30).map((l) => (
        <Light key={l.id} halo={halo} seed={l.id % 9973} fresh={!l.kept} color={TAGS[l.tag] || TAGS.Quiet} rising={rising === l.id} onPick={() => onPick(l.id)} />
      ))}
      <Sparkles count={30} scale={[6, 5, 2]} size={2.5} speed={0.25} color="#ffd36b" />
    </Canvas>
  );
}

const TAGS = { Quiet: '#ffc85a', Gratitude: '#ff9fc0', Boundary: '#ff8a50', Hope: '#8fd3ff' };
const MODES = { dissolve: 'Drop & Dissolve', sealed: 'Sealed Letter', slip: 'Permission Slip' };
const SLIPS = ['What I’m allowed to stop fixing tonight', 'Something I didn’t say out loud', 'What I’m allowed to feel, without explaining', 'One thing that can wait'];
const UNLOCKS = ['Tomorrow morning', 'Next month', 'When I finish this chapter', 'A date I choose'];
const day = (d = new Date()) => d.toLocaleDateString('en-CA');

function unlockTime(choice, date) {
  const d = new Date();
  if (choice === UNLOCKS[0]) { d.setDate(d.getDate() + 1); d.setHours(6, 0, 0, 0); return d.getTime(); }
  if (choice === UNLOCKS[1]) { d.setMonth(d.getMonth() + 1); return d.getTime(); }
  if (choice === UNLOCKS[3]) return new Date(`${date}T00:00`).getTime();
  return null; // the chapter is finished when the writer says so
}

// rain, wind and chimes are made in the browser, so there are no audio files
let audio;
function wake() {
  audio = audio || new (window.AudioContext || window.webkitAudioContext)();
  audio.resume();
  return audio;
}
function ring() {
  const ac = wake();
  [523, 659, 784].forEach((f, i) => {
    const o = ac.createOscillator(), g = ac.createGain(), at = ac.currentTime + i * 0.25;
    o.frequency.value = f;
    g.gain.setValueAtTime(0.2, at);
    g.gain.exponentialRampToValueAtTime(0.001, at + 2.5);
    o.connect(g).connect(ac.destination);
    o.start(at); o.stop(at + 2.6);
  });
}
function useSound(kind) {
  useEffect(() => {
    if (kind !== 'Rain' && kind !== 'Wind') return;
    const ac = wake();
    const buffer = ac.createBuffer(1, ac.sampleRate * 4, ac.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) {
      // rain is a soft hiss with scattered drops
      data[i] = (Math.random() * 2 - 1) * (kind === 'Rain' && Math.random() > 0.998 ? 1 : 0.35);
    }
    const src = ac.createBufferSource(), filter = ac.createBiquadFilter(), gain = ac.createGain();
    const swell = ac.createOscillator(), depth = ac.createGain();
    src.buffer = buffer; src.loop = true;
    filter.type = kind === 'Rain' ? 'lowpass' : 'bandpass';
    filter.frequency.value = kind === 'Rain' ? 3500 : 500;
    swell.frequency.value = 0.15;
    depth.gain.value = kind === 'Wind' ? 250 : 0;
    swell.connect(depth).connect(filter.frequency);
    gain.gain.value = kind === 'Rain' ? 0.35 : 0.9;
    src.connect(filter).connect(gain).connect(ac.destination);
    src.start(); swell.start();
    return () => { src.stop(); swell.stop(); };
  }, [kind]);
  return () => { if (kind !== 'Off') ring(); };
}

async function hash(text) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`aurae:${text}`));
  return [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

function BouquetScene({ count }) {
  const a = useMemo(() => ({
    petal: canvasTexture(petalPaint), relief: canvasTexture(petalRelief, false), glow: canvasTexture(glowPaint),
    geo: [3, 4, 5, 6, 7].map((n) => makePetal(1.6, 0.9, n)),
    leaf: makePetal(2.3, 0.75, 2, true),
    stamen: tube([[0, 0, 0.1], [0.08, 0.22, 0.75], [0.32, 0.65, 1.4]], 0.045)
  }), []);
  const heads = Array.from({ length: count }, (_, i) => ({
    x: count === 1 ? 0 : (i % 2 ? 1 : -1) * Math.ceil(i / 2) * (3.4 / Math.ceil((count - 1) / 2)),
    y: 0.5 + (i ? rand(i + 3) * 1.4 - 0.5 : 0.7),
    z: (i % 3) * 0.3
  }));
  // built only when the number of flowers changes, not on every keystroke
  const stems = useMemo(() => heads.map(({ x, y, z }) => tube([[0, -3, 0], [x * 0.08, -0.9, z * 0.3], [x, y, z]], 0.05)), [count]);
  const vase = useMemo(() => [[0, -3.4], [0.6, -3.38], [1.05, -2.85], [1.1, -2.35], [0.8, -1.85], [0.45, -1.5], [0.42, -1.2], [0.62, -0.95]]
    .map(([x, y]) => new THREE.Vector2(x, y)), []);
  return (
    <group scale={0.72} position={[0, 0.2, 0]}>
      <mesh>
        <latheGeometry args={[vase, 48]} />
        <meshPhysicalMaterial color="#4a1d4f" roughness={0.18} clearcoat={1} side={THREE.DoubleSide} />
      </mesh>
      {[[-0.95, 0.63], [-1.5, 0.47], [-2.6, 1.11], [-3.36, 0.66]].map(([y, r]) => (
        <mesh key={y} position={[0, y, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[r, 0.035, 10, 64]} />
          <meshStandardMaterial color="#e2b65a" metalness={0.7} roughness={0.25} />
        </mesh>
      ))}
      {heads.map(({ x, y, z }, i) => (
        <group key={i}>
          <mesh geometry={stems[i]}>
            <meshStandardMaterial color="#4d7f4f" />
          </mesh>
          <mesh geometry={a.leaf} position={[x * 0.45, (y - 0.9) / 2, z / 2]} rotation={[-0.3, 0, x > 0 ? -1 : 1]} scale={0.45}>
            <meshStandardMaterial color="#2f5c3c" side={THREE.DoubleSide} />
          </mesh>
          <group position={[x, y, z]} rotation={[-0.3, -x * 0.12, i]} scale={count < 4 ? 0.8 : 0.58}>
            {a.geo.map((g, k) => (
              <group key={k} rotation={[0, 0, k * 1.257]}>
                <mesh geometry={g} rotation={[0.4, 0, 0]}>
                  <meshPhysicalMaterial map={a.petal} bumpMap={a.relief} bumpScale={1.2} side={THREE.DoubleSide} roughness={0.75}
                    sheen={0.4} sheenColor="#e0566f" emissive="#ffffff" emissiveMap={a.glow} emissiveIntensity={0.7} />
                </mesh>
              </group>
            ))}
            <mesh geometry={a.stamen}><meshStandardMaterial color="#f2788a" /></mesh>
            {Array.from({ length: 14 }, (_, p) => {
              const t = 0.6 + (p / 14) * 0.38;
              return (
                <mesh key={p} position={[0.32 * t * t + Math.cos(p * 2.4) * 0.1, 0.65 * t * t + Math.sin(p * 2.4) * 0.1, 1.4 * t + 0.1]}>
                  <sphereGeometry args={[0.045, 8, 8]} /><meshStandardMaterial color="#ffc54d" emissive="#c2740f" />
                </mesh>
              );
            })}
          </group>
        </group>
      ))}
    </group>
  );
}

function Bouquet({ log }) {
  const count = Math.min(9, log.length);
  if (!count) return null;
  return (
    <div className="nj-panel">
      <h3>Your release bouquet</h3>
      <div className="nj-bouquet" role="img" aria-label={`${count} hibiscus in your bouquet`}>
        <Canvas camera={{ position: [0, 0, 10], fov: 40 }} dpr={[1, 1.5]} gl={{ alpha: true }}>
          <hemisphereLight args={['#ffe9ee', '#1d2030', 0.8]} />
          <directionalLight position={[4, 4, 4]} intensity={2.2} color="#fff1e4" />
          <directionalLight position={[-5, 1, -1]} intensity={1.2} color="#8f6ad8" />
          <BouquetScene count={count} />
        </Canvas>
      </div>
      <p className="nj-small">Each release leaves a hibiscus behind.</p>
    </div>
  );
}

function Jar({ userId }) {
  const [jar, setJar] = useStored(`aurae_nightjar_v3:${userId}`, { lights: [], released: 0, letters: [] });
  const [lock, setLock] = useStored(`aurae_nightjar_lock_v3:${userId}`, '');
  const [unlocked, setUnlocked] = useState(false);
  const [pass, setPass] = useState('');
  const [mode, setMode] = useState('slip');
  const [text, setText] = useState('');
  const [tag, setTag] = useState('Quiet');
  const [when, setWhen] = useState(UNLOCKS[0]);
  const [date, setDate] = useState('');
  const [why, setWhy] = useState('');
  const [slip, setSlip] = useState(0);
  const [burning, setBurning] = useState('');
  const [help, setHelp] = useState(false);
  const [openId, setOpenId] = useState(null);
  const [rising, setRising] = useState(null);
  const [letter, setLetter] = useState(null);
  const [step, setStep] = useState(null);
  const [said, setSaid] = useState('');
  const [sound, setSound] = useState('Off');
  const chime = useSound(sound);
  const { lights, released, letters } = jar;
  const log = jar.log || [];
  const current = lights.find((l) => l.id === openId);
  const sealed = (l) => l.chapter || (l.unlock && Date.now() < l.unlock);
  const week = log.filter((r) => Date.now() - r.at < 7 * 864e5);
  const theme = Object.keys(TAGS).map((t) => [t, week.filter((r) => r.tag === t).length]).sort((a, b) => b[1] - a[1])[0];

  useEffect(() => {
    if (!rising) return;
    const id = setTimeout(() => {
      setJar((j) => {
        const gone = j.lights.find((l) => l.id === rising);
        return { ...j, lights: j.lights.filter((l) => l.id !== rising), released: j.released + 1, log: [...(j.log || []), { at: Date.now(), tag: gone?.tag || 'Quiet' }] };
      });
      setLetter(LETTERS[released % LETTERS.length]);
      setRising(null);
      chime();
    }, 2600);
    return () => clearTimeout(id);
  }, [rising]);

  useEffect(() => {
    if (!burning) return;
    const id = setTimeout(() => { setBurning(''); setSaid('Gone. Nothing was saved.'); }, 3500);
    return () => clearTimeout(id);
  }, [burning]);

  const risky = (value) => { const found = RISK.test(value); setHelp(found); return found; };

  function leave() {
    const words = text.trim();
    if (!words || risky(`${words} ${why}`)) return;
    if (mode === 'dissolve') { setBurning(words); setText(''); return; }
    if (mode === 'sealed' && when === UNLOCKS[3] && !date) return setSaid('Choose the date for your letter first.');
    const light = { id: Date.now(), date: day(), text: words, kept: false, tag };
    if (mode === 'sealed') Object.assign(light, { why: why.trim(), unlock: unlockTime(when, date), chapter: when === UNLOCKS[2] });
    if (mode === 'slip') light.prompt = SLIPS[slip];
    setJar((j) => ({ ...j, lights: [...j.lights, light] }));
    setText(''); setWhy('');
    setSaid(mode === 'sealed' ? 'Sealed. Future you will find it.' : 'Rest now. You can leave it here.');
    chime();
  }

  const patch = (changes) => setJar((j) => ({ ...j, lights: j.lights.map((l) => (l.id === openId ? { ...l, ...changes } : l)) }));
  function saveStep() {
    if (step?.trim() && !risky(step)) setJar((j) => ({ ...j, step: { text: step.trim(), made: day() } }));
  }
  function close(message) { saveStep(); setOpenId(null); setStep(null); setSaid(message); }

  function release(id) {
    if (!window.confirm('Release this light? Its words will be gone for good.')) return;
    setOpenId(null); setStep(null); setSaid(''); setRising(id);
    document.querySelector('.nj-stage')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  function exportData() {
    const url = URL.createObjectURL(new Blob([JSON.stringify(jar, null, 2)], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url; a.download = 'night-jar.json'; a.click();
    URL.revokeObjectURL(url);
  }
  function wipe() {
    if (!window.confirm('Erase every light and letter in your jar? This cannot be undone.')) return;
    setJar({ lights: [], released: 0, letters: [] }); setLock(''); setOpenId(null);
  }
  async function setPassphrase(checkOnly) {
    if (!crypto.subtle) return setSaid('The lock needs https or localhost.');
    if (pass.length < 4) return setSaid('Use at least 4 characters.');
    const value = await hash(pass);
    setPass('');
    if (!checkOnly) { setLock(value); setUnlocked(true); return setSaid('Your jar is now locked behind your passphrase.'); }
    if (value === lock) { setUnlocked(true); setSaid(''); } else setSaid('That passphrase didn’t match.');
  }

  if (lock && !unlocked) {
    return (
      <section className="nj-card">
        <h3>Your jar is resting</h3>
        <p role="status">{said || 'Enter your passphrase to open it.'}</p>
        <input type="password" value={pass} aria-label="Passphrase" onChange={(e) => setPass(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && setPassphrase(true)} />
        <button className="nj-main" onClick={() => setPassphrase(true)}>Open</button>
        <div><button onClick={wipe}>Forgot it? Erase the jar</button></div>
      </section>
    );
  }

  return (
    <>
    <section className="nj-card">
      <p className="nj-line" role="status">{rising ? 'Some things don’t need to follow you into tomorrow.' : said || 'Welcome back. You don’t have to carry everything.'}</p>
      <div className="nj-stage"><GlassJar lights={lights} rising={rising} onPick={setOpenId} /></div>
      <p className="nj-small">{lights.length ? `${lights.length} glowing · ${released} released` : 'Your jar is empty. Nothing needs to be left tonight.'}</p>

      {jar.step && (
        <div className="nj-panel">
          <p className="nj-small">{jar.step.made === day() ? 'Waiting for tomorrow' : 'One tiny step for today'}</p>
          <p className="nj-line">{jar.step.text}</p>
          <button onClick={() => setJar((j) => ({ ...j, step: null }))}>Done, or let it pass</button>
        </div>
      )}
      {help && (
        <div className="nj-help" role="alert">
          <p>It sounds like you’re carrying something very heavy. You deserve more than a jar tonight.</p>
          <p>In Sri Lanka you can call <a href="tel:1926">1926</a>. Elsewhere, call your local emergency number. If you can, tell someone near you now.</p>
        </div>
      )}

      {current && !rising ? (
        <div className="nj-panel">
          <p className="nj-small">{current.date} · {current.tag || 'Quiet'}{current.why && ` · ${current.why}`}</p>
          {sealed(current) ? (
            <>
              <p className="nj-line">{current.chapter ? 'Sealed until you finish this chapter.' : `Sealed until ${new Date(current.unlock).toLocaleDateString()}.`}</p>
              {current.chapter && <button onClick={() => patch({ chapter: false })}>I finished this chapter</button>}
            </>
          ) : (
            <>
              {current.prompt && <p>{current.prompt}</p>}
              <p className="nj-line">“{current.text}”</p>
              <label><input type="checkbox" checked={step !== null} onChange={(e) => setStep(e.target.checked ? '' : null)} /> Turn into 1 tiny step for tomorrow</label>
              {step !== null && <input value={step} maxLength={90} placeholder="Something very small" aria-label="Tiny step" onChange={(e) => setStep(e.target.value)} />}
              <div>
                <button onClick={() => { patch({ kept: true }); close('Kept glowing.'); }}>Keep glowing</button>
                <button onClick={() => { close('It’s waiting in your draft for tomorrow.'); setJar((j) => ({ ...j, draft: current.text })); }}>Send to tomorrow’s draft</button>
                <button className="nj-main" onClick={() => { setRising(openId); close(''); }}>Release into the sky</button>
              </div>
            </>
          )}
          <button onClick={() => { setOpenId(null); setStep(null); }}>Close</button>
        </div>
      ) : (
        <div className="nj-panel">
          {Object.entries(MODES).map(([key, name]) => <button key={key} aria-pressed={mode === key} onClick={() => setMode(key)}>{name}</button>)}
          {jar.draft && !text && <p><button onClick={() => { setText(jar.draft); setJar((j) => ({ ...j, draft: '' })); }}>Bring back your saved draft</button></p>}
          {mode === 'slip' && <p><button onClick={() => setSlip((slip + 1) % SLIPS.length)}>{SLIPS[slip]} ↻</button></p>}
          {mode === 'dissolve' && <p className="nj-small">For looping thoughts. It turns to embers and is never saved.</p>}
          {burning ? (
            <div className="nj-burn">{burning.split(' ').map((w, i) => <span key={i} style={{ animationDelay: `${(i % 12) * 0.08}s` }}>{w} </span>)}</div>
          ) : (
            <textarea rows={3} maxLength={500} value={text} aria-label="Your words" onChange={(e) => setText(e.target.value)}
              placeholder={mode === 'sealed' ? 'Dear future me…' : mode === 'slip' ? SLIPS[slip] : 'What keeps going round?'} />
          )}
          {mode === 'sealed' && (
            <>
              <select value={when} aria-label="Unlock moment" onChange={(e) => setWhen(e.target.value)}>{UNLOCKS.map((u) => <option key={u}>{u}</option>)}</select>
              {when === UNLOCKS[3] && <input type="date" min={day()} value={date} aria-label="Unlock date" onChange={(e) => setDate(e.target.value)} />}
              <input value={why} maxLength={80} placeholder="Why I’m writing this" aria-label="Why I’m writing this" onChange={(e) => setWhy(e.target.value)} />
            </>
          )}
          {mode !== 'dissolve' && <div>{Object.entries(TAGS).map(([t, c]) => <button key={t} className="nj-chip" aria-pressed={tag === t} onClick={() => setTag(t)}><i style={{ background: c }} />{t}</button>)}</div>}
          <button className="nj-main" disabled={!!burning} onClick={leave}>{mode === 'dissolve' ? 'Let it dissolve' : mode === 'sealed' ? 'Seal the letter' : 'Leave it here tonight'}</button>
        </div>
      )}

      <div className="nj-panel">
        <h3>Your constellation of lights</h3>
        <p className="nj-small">{lights.length ? 'Tap one when you feel ready.' : 'The first light you leave will appear here.'}</p>
        {lights.map((l) => (
          <div key={l.id} className="nj-row">
            <button className="nj-chip" disabled={!!rising} onClick={() => { setOpenId(l.id); setStep(null); }}>
              <i style={{ background: TAGS[l.tag] || TAGS.Quiet }} />{sealed(l) ? 'Sealed letter' : l.tag || 'Quiet'} · {l.date}
            </button>
          </div>
        ))}
      </div>
      {week.length > 0 && <div className="nj-panel">
        <h3>Weekly lantern</h3>
        <p className="nj-line">{week.length} {week.length === 1 ? 'light' : 'lights'} released this week · most common theme: {theme[0].toLowerCase()}</p>
      </div>}
      {letters.length > 0 && <details><summary>Letters you saved ({letters.length})</summary>{letters.map((l) => <p key={l} className="nj-line">{l}</p>)}</details>}
      <label>Soundscape <select value={sound} onChange={(e) => { wake(); setSound(e.target.value); if (e.target.value === 'Chime') ring(); }}>{['Off', 'Rain', 'Wind', 'Chime'].map((s) => <option key={s}>{s}</option>)}</select></label>
      <details>
        <summary>Privacy drawer</summary>
        <p className="nj-small">The passphrase hides your jar on screen. It does not encrypt the saved data or exported file.</p>
        <input type="password" value={pass} placeholder={lock ? 'New passphrase' : 'Choose a passphrase'} aria-label="Choose a passphrase" onChange={(e) => setPass(e.target.value)} />
        <button onClick={() => setPassphrase(false)}>{lock ? 'Change' : 'Set lock'}</button>
        {lock && <><button onClick={() => setUnlocked(false)}>Lock now</button><button onClick={() => setLock('')}>Remove lock</button></>}
        <button onClick={exportData}>Export JSON</button>
        <button onClick={wipe}>Erase everything</button>
      </details>

      {letter && (
        <div className="nj-modal" role="dialog" aria-modal="true" aria-label="A letter for you">
          <article>
            <h3>A letter for you</h3>
            <p>{letter}</p>
            <button autoFocus onClick={() => { setJar((j) => ({ ...j, letters: j.letters.includes(letter) ? j.letters : [...j.letters, letter] })); setLetter(null); }}>Keep this letter</button>
            <button onClick={() => setLetter(null)}>Close</button>
          </article>
        </div>
      )}
    </section>

    <section className="nj-card nj-release">
      <h3>Feeling lighter?</h3>
      <p>When you feel ready, release a glow. There is no rush.</p>
      {lights.length === 0 && <p className="nj-small">No glows are waiting. Anything you leave in the jar will appear here.</p>}
      {lights.map((l) => (
        <div key={l.id} className="nj-row">
          <span className="nj-chip"><i style={{ background: TAGS[l.tag] || TAGS.Quiet }} />{sealed(l) ? 'Sealed letter' : l.tag || 'Quiet'} · {l.date}</span>
          <button className="nj-main" disabled={!!rising} onClick={() => release(l.id)}>Release this glow</button>
        </div>
      ))}
      <Bouquet log={log} />
    </section>
    </>
  );
}

// Constellation: the puzzle is built from one unbroken walk, so it can always be solved
const edgeKey = (a, b) => (a < b ? `${a}-${b}` : `${b}-${a}`);
function makeSky(level) {
  const stars = [{ x: 50, y: 50 }, ...Array.from({ length: 7 }, (_, i) => {
    const a = (i / 7) * Math.PI * 2 + rand(level + i) * 0.4;
    const r = 30 + rand(level * 3 + i) * 12;
    return { x: 50 + Math.cos(a) * r, y: 50 + Math.sin(a) * r };
  })];
  const edges = new Set();
  let at = 0;
  for (let k = 0; edges.size < Math.min(14, 3 + level); k++) {
    const options = stars.map((_, i) => i).filter((i) => i !== at && !edges.has(edgeKey(at, i)));
    if (!options.length) break;
    const next = options[Math.floor(rand(level * 57 + k) * options.length)];
    edges.add(edgeKey(at, next));
    at = next;
  }
  return { stars, edges: [...edges] };
}

function Constellation({ level, onWin }) {
  const { stars, edges } = useMemo(() => makeSky(level), [level]);
  const [path, setPath] = useState([]);
  const done = path.slice(1).map((s, i) => edgeKey(path[i], s));
  const won = done.length === edges.length;
  const used = new Set(edges.flatMap((e) => e.split('-').map(Number)));
  const press = (i) => {
    const last = path[path.length - 1];
    if (!path.length) return setPath([i]);
    const key = edgeKey(last, i);
    if (edges.includes(key) && !done.includes(key)) setPath([...path, i]);
  };

  return (
    <section className="nj-card">
      <p>Trace every faint line once, in one unbroken journey. Choose any star to begin.</p>
      <svg className="nj-pond" viewBox="0 0 100 100">
        {edges.map((e) => {
          const [a, b] = e.split('-').map(Number);
          return <line key={e} x1={stars[a].x} y1={stars[a].y} x2={stars[b].x} y2={stars[b].y} className={done.includes(e) ? 'done' : ''} />;
        })}
        {stars.map((s, i) => used.has(i) && (
          <g key={i} role="button" tabIndex={0} aria-label={`Star ${i + 1}`} onClick={() => press(i)}
            onKeyDown={(e) => e.key === 'Enter' && press(i)}>
            <circle cx={s.x} cy={s.y} r="6" fill="transparent" />
            <circle cx={s.x} cy={s.y} r={path[path.length - 1] === i ? 2.8 : 1.6} className="nj-gold" />
          </g>
        ))}
      </svg>
      <p className="nj-small">{done.length} of {edges.length} lines lit</p>
      {won ? <><p className="nj-line">Your constellation is complete.</p><button className="nj-main" onClick={onWin}>Next sky</button></>
        : <><button onClick={() => setPath(path.slice(0, -1))}>Undo</button><button onClick={() => setPath([])}>Start again</button></>}
    </section>
  );
}

const COLORS = ['#ffd36b', '#6fcbff', '#ff86bd'];
const JARS = [20, 50, 80];

function Fireflies({ level, onWin }) {
  const each = Math.min(8, 2 + level);
  const pointer = useRef(null);
  const world = useRef(null);
  const [, setFrame] = useState(0);
  if (!world.current) {
    world.current = Array.from({ length: each * 3 }, (_, i) => ({ x: 8 + rand(i + level) * 84, y: 8 + rand(i + 30 + level) * 55, c: i % 3, home: false }));
  }

  useEffect(() => {
    let id, t = 0;
    const step = () => {
      t += 0.016;
      const wind = level > 2 ? Math.sin(t * 0.6) * 0.07 : 0;
      world.current.forEach((f, i) => {
        if (f.home) return;
        const L = pointer.current;
        const follows = L && dist(f, L) < 20;
        f.x += follows ? (L.x + Math.sin(i) * 4 - f.x) * 0.035 : Math.sin(t * 1.3 + i * 2) * 0.13 + wind;
        f.y += follows ? (L.y + Math.cos(i) * 4 - f.y) * 0.035 : Math.cos(t + i) * 0.13;
        f.x = Math.min(96, Math.max(4, f.x));
        f.y = Math.min(96, Math.max(4, f.y));
        if (dist(f, { x: JARS[f.c], y: 86 }) < 9) f.home = true;
      });
      setFrame((v) => v + 1);
      id = requestAnimationFrame(step);
    };
    id = requestAnimationFrame(step);
    return () => cancelAnimationFrame(id);
  }, [level]);

  const move = (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    pointer.current = { x: ((e.clientX - r.left) / r.width) * 100, y: ((e.clientY - r.top) / r.height) * 100 };
  };
  const home = world.current.filter((f) => f.home).length;

  return (
    <section className="nj-card">
      <p>Guide the fireflies with your touch. Each one slips into the jar of its own colour.</p>
      <p className="nj-small">{home} of {each * 3} home</p>
      <svg className="nj-pond nj-meadow" viewBox="0 0 100 100" onPointerDown={move} onPointerMove={move}
        onPointerUp={() => { pointer.current = null; }} onPointerLeave={() => { pointer.current = null; }}>
        {COLORS.map((color, i) => {
          const full = world.current.filter((f) => f.c === i && f.home).length / each;
          return (
            <g key={color}>
              <circle cx={JARS[i]} cy="86" r="11" fill={color} opacity={0.08 + full * 0.25} />
              <rect x={JARS[i] - 6} y={93 - full * 14} width="12" height={full * 14} rx="2" fill={color} opacity=".55" />
              <rect x={JARS[i] - 6} y="79" width="12" height="15" rx="4" fill="none" stroke={color} strokeWidth=".6" />
              <rect x={JARS[i] - 4} y="76.5" width="8" height="2.5" rx="1" fill={color} />
            </g>
          );
        })}
        {pointer.current && <circle cx={pointer.current.x} cy={pointer.current.y} r="9" fill="#fff" opacity=".12" />}
        {world.current.map((f, i) => !f.home && (
          <g key={i}><circle cx={f.x} cy={f.y} r="3" fill={COLORS[f.c]} opacity=".25" /><circle cx={f.x} cy={f.y} r="1.1" fill={COLORS[f.c]} /></g>
        ))}
      </svg>
      {home === each * 3 && <><p className="nj-line">All three jars are full of light.</p><button className="nj-main" onClick={onWin}>Next meadow</button></>}
    </section>
  );
}

const skyNow = () => {
  const h = new Date().getHours();
  return h >= 5 && h < 8 ? 'dawn' : h >= 8 && h < 17 ? 'day' : h >= 17 && h < 19 ? 'dusk' : 'night';
};

function NightJarPage({ userId }) {
  const [tab, setTab] = useState('The Jar');
  const [levels, setLevels] = useStored(`aurae_games_v3:${userId}`, { sky: 1, flies: 1 });
  const up = (key) => setLevels((l) => ({ ...l, [key]: l[key] + 1 }));

  return (
    <main className={`nj ${skyNow()}`}>
      <Backdrop />
      <nav className="nj-nav">
        <a href="/">AURAE.</a>
        <div><a href="/discover">Discover</a><a href="/journal">Journal</a><a href="/flower">Flower</a></div>
      </nav>
      <h1>The <em>Night Jar</em></h1>
      <p>Some feelings are too heavy to carry into tomorrow.</p>
      <div>
        {['The Jar', 'Constellation', 'Fireflies'].map((n) => <button key={n} aria-pressed={tab === n} onClick={() => setTab(n)}>{n}</button>)}
      </div>
      {tab === 'The Jar' && <Jar userId={userId} />}
      {tab === 'Constellation' && <><h2>Sky {levels.sky}</h2><Constellation key={levels.sky} level={levels.sky} onWin={() => up('sky')} /></>}
      {tab === 'Fireflies' && <><h2>Meadow {levels.flies}</h2><Fireflies key={levels.flies} level={levels.flies} onWin={() => up('flies')} /></>}
    </main>
  );
}

export default function NightJar() {
  // undefined = still checking, null = signed out
  const [userId, setUserId] = useState(undefined);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setUserId(data.session?.user.id ?? null));
    const { data } = supabase.auth.onAuthStateChange((_event, session) => setUserId(session?.user.id ?? null));
    return () => data.subscription.unsubscribe();
  }, []);

  if (userId === undefined) return <main className={`nj ${skyNow()}`} />;
  // Signed out: go to login, then come back to the Night Jar
  if (!userId) return <Navigate to="/login" replace state={{ from: '/night-jar' }} />;
  // key reloads the page when the account changes
  return <NightJarPage key={userId} userId={userId} />;
}