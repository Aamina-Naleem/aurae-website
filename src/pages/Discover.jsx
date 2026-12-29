import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Sparkles } from '@react-three/drei';
import { makePetal, canvasTexture, petalPaint, petalRelief, glowPaint, haloPaint, tube } from '../World';
import './Discover.css';
import { supabase } from '../lib/supabase';

// Each href must match a route in App.jsx. Use null for pages that are not ready.
const PLACES = [
  { name: 'The Journal', text: 'A private space for thoughts, memories and reflections.', href: '/journal' },
  { name: 'The Flower', text: 'Give your flower one drop a day and watch it bloom.', href: '/flower' },
  { name: 'Letters to Tomorrow', text: 'Write letters to your future self.', href: null },
  { name: 'Open Wall', text: 'Leave anonymous messages and read little notes from others.', href: '/open-wall' },
  { name: 'The Night Jar', text: 'Set a worry down for the night, then unwind with two calm games.', href: '/night-jar' },
  { name: 'Little Adventures', text: 'Take on one small, meaningful mission a day and fill your passport.', href: '/adventures' },
];

const THOUGHTS = [
  'Not every beautiful thing needs to bloom immediately. Some things take time.',
  'You can begin again as gently as you like.',
  'Rest is part of growing, not a break from it.',
  'A small kindness to yourself still counts.',
  'You do not have to carry the whole day at once.',
  'Quiet progress is progress.',
  'Someone, somewhere, is glad that people like you exist.',
];

const STAMEN = [[0, 0, 0.1], [0.08, 0.22, 0.75], [0.32, 0.65, 1.4]];
const POLLEN = Array.from({ length: 36 }, (_, i) => {
  const t = 0.5 + (i / 36) * 0.45, a = i * 2.4;
  return [0.32 * t * t + Math.cos(a) * 0.1, 0.65 * t * t + 0.05 + Math.sin(a) * 0.1, 1.4 * t + 0.1];
});

function Petal({ i, geo, tex, on, onPick }) {
  const ref = useRef();
  const material = useRef();
  useFrame((_, d) => {
    const m = ref.current;
    m.position.z = THREE.MathUtils.damp(m.position.z, on ? 0.28 : (i % 2) * 0.05, 4, d);
    m.rotation.x = THREE.MathUtils.damp(m.rotation.x, on ? 0.2 : 0.4, 4, d);
    m.scale.setScalar(THREE.MathUtils.damp(m.scale.x, on ? 1.08 : 1, 4, d));
    material.current.emissiveIntensity = THREE.MathUtils.damp(material.current.emissiveIntensity, on ? 1.7 : 0.7, 4, d);
  });
  const pick = onPick && ((e) => { e.stopPropagation(); onPick(i); });
  return (
    <group rotation={[0, 0, (i * Math.PI) / 3]}>
      <mesh ref={ref} geometry={geo} onClick={pick}
        onPointerOver={pick && ((e) => { pick(e); document.body.style.cursor = 'pointer'; })}
        onPointerOut={() => { document.body.style.cursor = 'auto'; }}>
        <meshPhysicalMaterial ref={material} map={tex.petal} bumpMap={tex.relief} bumpScale={1.2} side={THREE.DoubleSide}
          roughness={0.75} sheen={0.4} sheenColor="#e0566f" emissive="#ffffff" emissiveMap={tex.glow} emissiveIntensity={0.7} />
      </mesh>
    </group>
  );
}

function Hibiscus({ active, onPick }) {
  const ref = useRef();
  const { viewport } = useThree();
  const a = useMemo(() => ({
    tex: { petal: canvasTexture(petalPaint), relief: canvasTexture(petalRelief, false), glow: canvasTexture(glowPaint) },
    halo: canvasTexture(haloPaint),
    petals: [0, 1, 2, 3, 4, 5].map((i) => makePetal(1.95, 0.9, i + 3)),
    stamen: tube(STAMEN, 0.035),
  }), []);
  useFrame(({ pointer, clock }) => {
    ref.current.rotation.x = THREE.MathUtils.lerp(ref.current.rotation.x, -0.42 - pointer.y * 0.08, 0.04);
    ref.current.rotation.y = THREE.MathUtils.lerp(ref.current.rotation.y, -0.28 + pointer.x * 0.14, 0.04);
    ref.current.rotation.z = Math.sin(clock.elapsedTime * 0.3) * 0.04;
  });
  // Scales to fit the frame, so the flower is never cut off
  return (
    <group ref={ref} scale={Math.min(viewport.width, viewport.height) / 5}>
      {a.petals.map((geo, i) => <Petal key={i} i={i} geo={geo} tex={a.tex} on={active === i} onPick={onPick} />)}
      <mesh geometry={a.stamen}><meshStandardMaterial color="#f2788a" /></mesh>
      {POLLEN.map((p, i) => (
        <mesh key={i} position={p}><sphereGeometry args={[0.032, 10, 10]} />
          <meshStandardMaterial color="#ffc54d" emissive="#c2740f" emissiveIntensity={0.7} /></mesh>
      ))}
      <pointLight position={[0, 0.1, 0.7]} color="#ff9a3d" intensity={2.5} distance={2.6} />
      <sprite position={[0, 0, 0.5]} scale={1.7} raycast={() => null}>
        <spriteMaterial map={a.halo} transparent opacity={0.3} depthWrite={false} depthTest={false} blending={THREE.AdditiveBlending} />
      </sprite>
    </group>
  );
}

function Scene(props) {
  const calm = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  return (
    <Canvas camera={{ position: [0, 0, 7.6], fov: 38 }} dpr={[1, 1.75]} gl={{ alpha: true }}>
      <hemisphereLight args={['#ffe9ee', '#1d2030', 0.7]} />
      <directionalLight position={[4, 4, 4]} intensity={2.2} color="#fff1e4" />
      <directionalLight position={[-5, 1, -1]} intensity={1.2} color="#8f6ad8" />
      <directionalLight position={[3, 2, -5]} intensity={2.6} color="#ff6f86" />
      <Hibiscus {...props} />
      <Sparkles count={35} scale={[7, 6, 2]} size={2} speed={calm ? 0 : 0.2} opacity={0.4} color="#ffd58a" />
    </Canvas>
  );
}

// Background garden. Each bloom: [across (-1 to 1), down (-1 to 1), size, tilt, turn]
const BLOOMS = [
  [-0.86, 0.66, 0.5, -0.5, 0.5], [-0.62, 0.9, 0.24, -0.9, -0.3], [-0.9, -0.62, 0.42, -0.6, 0.6],
  [-0.66, -0.86, 0.22, -0.3, -0.5], [0.87, 0.58, 0.46, -0.7, -0.6], [0.66, 0.88, 0.22, -0.4, 0.4],
  [0.9, -0.56, 0.52, -0.5, -0.5], [0.62, -0.88, 0.26, -0.9, 0.3], [0.08, 0.94, 0.17, -0.8, 0.2],
  [-0.14, -0.94, 0.2, -0.6, -0.2],
];

function Garden({ calm }) {
  const group = useRef();
  const drift = useRef([]);
  const { viewport } = useThree();
  const a = useMemo(() => ({
    petal: canvasTexture(petalPaint), glow: canvasTexture(glowPaint), halo: canvasTexture(haloPaint),
    geo: [3, 4, 5, 6, 7].map((n) => makePetal(1.6, 0.85, n)),
    leaf: makePetal(2.3, 0.65, 2, true),
    stamen: tube(STAMEN, 0.045),
  }), []);
  const unit = Math.min(1.3, Math.max(0.6, viewport.width / 10));

  useFrame(({ clock }) => {
    if (calm) return;
    const t = clock.elapsedTime;
    group.current.children.forEach((g, i) => {
      g.rotation.z = Math.sin(t * 0.25 + i) * 0.12;
      g.position.y = BLOOMS[i][1] * viewport.height / 2 + Math.sin(t * 0.35 + i * 2) * 0.08 + window.scrollY * 0.00006 * (i % 3);
    });
    drift.current.forEach((m, i) => {
      const fall = (t * (0.025 + (i % 4) * 0.006) + i * 0.137) % 1;
      m.position.set((((i * 0.618) % 1) - 0.5) * viewport.width + Math.sin(t * 0.5 + i) * 0.4, (0.6 - fall * 1.2) * viewport.height, -1);
      m.rotation.set(t * 0.3 + i, t * 0.2, i);
    });
  });

  return (
    <>
      <group ref={group}>
        {BLOOMS.map(([x, y, size, tilt, turn], n) => (
          <group key={n} position={[x * viewport.width / 2, y * viewport.height / 2, -(n % 3) * 0.5]} scale={size * unit}>
            {[0, 1, 2].map((k) => (
              <mesh key={k} geometry={a.leaf} rotation={[-0.25, 0, k * 2.1 + n]} position={[0, 0, -0.6]}>
                <meshStandardMaterial color="#1d4434" roughness={0.6} side={THREE.DoubleSide} />
              </mesh>
            ))}
            <group rotation={[tilt, turn, n]}>
              {[0, 1, 2, 3, 4].map((i) => (
                <group key={i} rotation={[0, 0, i * 1.257]}>
                  <mesh geometry={a.geo[i]} rotation={[0.42, 0, 0]}>
                    <meshStandardMaterial map={a.petal} emissive="#ffffff" emissiveMap={a.glow} emissiveIntensity={0.8}
                      roughness={0.8} side={THREE.DoubleSide} />
                  </mesh>
                </group>
              ))}
              <mesh geometry={a.stamen}><meshStandardMaterial color="#ffb45e" emissive="#c2540f" emissiveIntensity={0.8} /></mesh>
              <sprite position={[0, 0, 0.4]} scale={2.2}>
                <spriteMaterial map={a.halo} transparent opacity={0.3} depthWrite={false} blending={THREE.AdditiveBlending} />
              </sprite>
            </group>
          </group>
        ))}
      </group>
      {Array.from({ length: 14 }, (_, i) => (
        <mesh key={i} ref={(m) => (drift.current[i] = m)} geometry={a.geo[i % 5]} scale={0.11} position={[0, 20, 0]}>
          <meshStandardMaterial map={a.petal} side={THREE.DoubleSide} />
        </mesh>
      ))}
    </>
  );
}

export function Backdrop() {
  const calm = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  return (
    <div className="dc-garden" aria-hidden="true">
      <Canvas camera={{ position: [0, 0, 10], fov: 40 }} dpr={1} gl={{ alpha: true }} style={{ pointerEvents: 'none' }}>
        <hemisphereLight args={['#ffe9ee', '#1d2030', 0.8]} />
        <directionalLight position={[4, 4, 4]} intensity={1.8} color="#fff1e4" />
        <directionalLight position={[-4, 1, -2]} intensity={1.6} color="#8f6ad8" />
        <Garden calm={calm} />
      </Canvas>
    </div>
  );
}

// A few petals that fall in front of the words: [left %, size px, seconds, delay]
const FALLING = [[9, 26, 17, -2], [23, 17, 22, -13], [38, 30, 19, -7], [57, 20, 24, -18], [72, 28, 18, -11], [88, 19, 21, -4]];

// Three hibiscus around the motto: [across, down, size, turn]
function MottoBlooms() {
  const { viewport } = useThree();
  const a = useMemo(() => ({
    petal: canvasTexture(petalPaint), glow: canvasTexture(glowPaint),
    geo: [3, 4, 5, 6, 7].map((n) => makePetal(1.6, 0.85, n)),
    stamen: tube(STAMEN, 0.045),
  }), []);
  const fit = Math.min(viewport.height / 4, viewport.width / 10);

  return [[-0.34, -0.1, 0.72, 0.5], [0, 0.12, 1, 0], [0.34, -0.1, 0.72, -0.5]].map(([x, y, size, turn], n) => (
    <group key={n} position={[x * viewport.width, y * viewport.height, 0]} rotation={[-0.55, turn, n * 0.7]} scale={size * fit}>
      {a.geo.map((geo, i) => (
        <group key={i} rotation={[0, 0, i * 1.257]}>
          <mesh geometry={geo} rotation={[0.42, 0, 0]}>
            <meshStandardMaterial map={a.petal} emissive="#ffffff" emissiveMap={a.glow} emissiveIntensity={0.8}
              roughness={0.8} side={THREE.DoubleSide} />
          </mesh>
        </group>
      ))}
      <mesh geometry={a.stamen}><meshStandardMaterial color="#ffb45e" emissive="#c2540f" emissiveIntensity={0.8} /></mesh>
    </group>
  ));
}

const LETTER = [
  'Hi, I’m really glad you found your way here.',
  'I made AURAE because I think everyone needs a place where they can just be themselves. Somewhere to say the thing you’ve been holding in, or to get away from the noise for a while.',
  'It isn’t finished yet. Honestly, neither am I. I’m still adding little things and learning as I go, hoping each one makes this place feel a bit more like yours.',
  'Thank you for being here. It means a lot.',
];

const QUESTIONS = [
  ['experience', 'How did it feel spending time here?'],
  ['like', 'Was there a little something you enjoyed?'],
  ['improve', 'Did anything feel confusing or not quite right?'],
  ['wish', 'What do you wish you could find here next time?'],
];

const RATINGS = ['Not for me yet', 'It’s okay', 'I like it', 'Really lovely', 'I’ll be back'];

function Letter() {
  const [open, setOpen] = useState(false);
  return (
    <section className="dc-note">
      <h2>A note from the developer</h2>
      <button className="dc-seal" aria-expanded={open} onClick={() => setOpen(!open)}>
        {open ? 'Fold the letter' : 'Open the letter'}
      </button>
      {open && (
        <article className="dc-paper">
          {LETTER.map((line, i) => <p key={i} style={{ animationDelay: `${0.5 + i * 0.7}s` }}>{line}</p>)}
          <p className="dc-sign" style={{ animationDelay: `${0.5 + LETTER.length * 0.7}s` }}>With love,<br />the person behind AURAE</p>
        </article>
      )}
    </section>
  );
}

function Feedback() {
  const [status, setStatus] = useState('');
  const [rating, setRating] = useState(0);

  // Saves the feedback in the Supabase "feedback" table
  const send = async (e) => {
    e.preventDefault();
    const form = e.currentTarget;
    const data = Object.fromEntries(new FormData(form));
    if (!Object.values(data).some((v) => v.trim())) return setStatus('Pick a rating or write a few words first.');
    setStatus('Sending…');
    const { error } = await supabase.from('feedback').insert({ ...data, rating: data.rating ? Number(data.rating) : null });
    if (error) return setStatus('That didn’t send. Your words are still here, so please try again.');
    form.reset();
    setRating(0);
    setStatus('Thank you. Your thoughts are on their way.');
  };

  return (
    <section className="dc-feedback">
      <h2>How was your visit?</h2>
      <p>AURAE is still growing, and you can help. Answer as much or as little as you like.</p>
      <form onSubmit={send}>
        <fieldset className="dc-rating">
          <legend>Give your visit a bloom</legend>
          {RATINGS.map((word, i) => (
            <label key={word} className={i < rating ? 'is-lit' : ''}>
              <input type="radio" name="rating" value={i + 1} aria-label={`${i + 1} of 5: ${word}`}
                checked={rating === i + 1} onChange={() => setRating(i + 1)} />
              <span aria-hidden="true">🌺</span>
            </label>
          ))}
          <output>{RATINGS[rating - 1] || 'Tap a hibiscus'}</output>
        </fieldset>
        {QUESTIONS.map(([name, label]) => (
          <label key={name}>{label}<textarea name={name} rows="2" maxLength="1000" /></label>
        ))}
        <button className="dc-button" disabled={status === 'Sending…'}>Send my thoughts ↗</button>
        <p role="status">{status}</p>
      </form>
    </section>
  );
}

// Footer button, shown only when someone is signed in
function SignOutButton() {
  const [signedIn, setSignedIn] = useState(false);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSignedIn(!!data.session));
    const { data } = supabase.auth.onAuthStateChange((_event, session) => setSignedIn(!!session));
    return () => data.subscription.unsubscribe();
  }, []);

  if (!signedIn) return null;

  const signOut = async () => {
    const { error } = await supabase.auth.signOut();
    if (error) return window.alert('Could not sign out. Please try again.');
    window.location.assign('/login');
  };

  return (
    <button type="button" onClick={signOut}
      style={{ padding: '10px 22px', borderRadius: 999, border: '1px solid #f6e0e866', background: '#42133a',
        color: '#f6e7ec', font: 'inherit', fontSize: 14, cursor: 'pointer' }}>
      Sign out
    </button>
  );
}

function Discover() {
  const [active, setActive] = useState(0);
  const place = PLACES[active];
  const day = Math.floor((Date.now() - new Date().getTimezoneOffset() * 60000) / 86400000);
  useEffect(() => () => { document.body.style.cursor = 'auto'; }, []);

  return (
    <main className="dc">
      <Backdrop />
      <div className="dc-fall" aria-hidden="true">
        {FALLING.map(([left, size, time, delay]) => (
          <i key={left} style={{ left: `${left}%`, width: size, height: size * 1.25,
            animationDuration: `${time}s`, animationDelay: `${delay}s` }} />
        ))}
      </div>
      <nav className="dc-nav">
        <a href="/" className="dc-logo" aria-label="AURAE home"><b>A</b>UR<b>A</b>E<span>.</span></a>
      </nav>

      <header className="dc-open">
        <div>
          <h1>There’s a whole world waiting <em>within you.</em></h1>
          <p>Explore little moments of inspiration, discover new perspectives and find beauty in the things you might have overlooked.</p>
          <a className="dc-button" href="#explore">Explore your inner world</a>
        </div>
        <div className="dc-stage" aria-hidden="true"><Scene /></div>
      </header>

      <section className="dc-explore" id="explore">
        <h2>Explore your inner world</h2>
        <p>Six places, one for each petal. Choose a petal or a name.</p>
        <div className="dc-navigator">
          <ul>
            {PLACES.map((p, i) => (
              <li key={p.name}>
                <button aria-pressed={active === i} onClick={() => setActive(i)}>{p.name}</button>
              </li>
            ))}
          </ul>
          <div className="dc-stage"><Scene active={active} onPick={setActive} /></div>
          <article className="dc-detail" key={place.name} aria-live="polite">
            <h3>{place.name}</h3>
            <p>{place.text}</p>
            {place.href ? <a href={place.href}>Step inside</a> : <small>Opening soon</small>}
          </article>
        </div>
      </section>

      <section className="dc-thought">
        <h2>A little moment for you</h2>
        <blockquote>“{THOUGHTS[day % THOUGHTS.length]}”</blockquote>
        <p>A thought to carry with you, new each day.</p>
      </section>

      <Letter />
      <Feedback />

      <section className="dc-close">
        <h2>Your world. Your pace. <em>Your story.</em></h2>
        <a className="dc-button" href="/#sanctuary">Enter your Sanctuary ↗</a>
      </section>

      <section className="dc-motto">
        <div aria-hidden="true">
          <Canvas camera={{ position: [0, 0, 8], fov: 38 }} dpr={[1, 1.5]} gl={{ alpha: true }}>
            <hemisphereLight args={['#ffe9ee', '#1d2030', 0.8]} />
            <directionalLight position={[4, 4, 4]} intensity={2} color="#fff1e4" />
            <directionalLight position={[-4, 1, -2]} intensity={1.6} color="#8f6ad8" />
            <MottoBlooms />
          </Canvas>
        </div>
        <p>Grow. Dream. Repeat.</p>
      </section>

      <footer className="dc-footer">
        <span>AURAE</span>
        <SignOutButton />
        <a href="#top" onClick={(e) => { e.preventDefault(); window.scrollTo({ top: 0, behavior: 'smooth' }); }}>Back to top</a>
      </footer>
    </main>
  );
}

export default Discover;