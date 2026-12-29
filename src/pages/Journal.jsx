import { useState, useEffect, useMemo, useRef } from 'react';
import { Navigate } from 'react-router-dom';
import * as THREE from 'three';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { makePetal, canvasTexture, petalPaint, glowPaint, haloPaint, tube } from '../World';
import { supabase } from '../lib/supabase';
import './Journal.css';

const STAMEN = [[0, 0, 0.1], [0.08, 0.22, 0.75], [0.32, 0.65, 1.4]];
const BLOOMS = [
  [-0.86, 0.66, 0.5, -0.5, 0.5], [-0.62, 0.9, 0.24, -0.9, -0.3], [-0.9, -0.62, 0.42, -0.6, 0.6],
  [-0.66, -0.86, 0.22, -0.3, -0.5], [0.87, 0.58, 0.46, -0.7, -0.6], [0.66, 0.88, 0.22, -0.4, 0.4],
  [0.9, -0.56, 0.52, -0.5, -0.5], [0.62, -0.88, 0.26, -0.9, 0.3], [0.08, 0.94, 0.17, -0.8, 0.2],
  [-0.14, -0.94, 0.2, -0.6, -0.2]
];
// Each account gets its own storage names
const keysFor = (userId) => ({
  cover: `aurae_journal_cover_v3:${userId}`,
  entries: `aurae_journal_entries_v3:${userId}`,
  draft: `aurae_journal_draft_v3:${userId}`
});
const TONES = {
  wine: ['#5a1b38', '#1d0914'], rose: ['#a3435f', '#4a1427'], plum: ['#4a2460', '#1a0b27'],
  midnight: ['#1f2b55', '#090d1f'], forest: ['#1f4a3a', '#081b14'], cocoa: ['#6b4033', '#24110c']
};
const BOOKS = [
  { id: 'classic', name: 'Classic', color: 'wine' }, { id: 'gilded', name: 'Gilded', color: 'plum' },
  { id: 'lace', name: 'Lace', color: 'rose' }, { id: 'starry', name: 'Starry', color: 'midnight' },
  { id: 'garden', name: 'Garden', color: 'forest' }
];
const FONTS = {
  Handwritten: "'Caveat', cursive", Script: "'Dancing Script', cursive",
  Playful: "'Indie Flower', cursive", Classic: "'Cormorant Garamond', serif"
};
const INKS = { Cocoa: '#4a353b', Crimson: '#a3203c', Navy: '#223a70', Forest: '#22543d' };
const PACKETS = {
  Stickers: ['🌺', '🌸', '🌷', '🌼', '🦋', '🎀', '🍓', '🍒', '🌙', '⭐', '🕊️', '🐚', '🧸', '💌', '🍄', '🫧'],
  Symbols: ['✿', '❀', '❁', '♡', '♥', '☾', '☀', '✧', '✦', '☆', '♪', '୨୧', '❦', '☁', '∞', '✎']
};
const PROMPTS = [
  'What made your heart feel a little lighter today?',
  'What is something you wish you could tell your younger self?',
  'Describe a moment you wish you could keep forever.',
  'What are you quietly hoping for?',
  'What is one little thing you are grateful for today?',
  'Which small beauty did you notice today that others might have overlooked?',
  'What boundary or gentle choice helped you protect your peace recently?'
];
const MOODS = [['Peaceful', '☾'], ['Happy', '☀'], ['Grateful', '✿'], ['Dreamy', '✧'],
  ['Hopeful', '❀'], ['Reflective', '❦'], ['Tender', '♡'], ['Overwhelmed', '☁']];
const DEFAULT_COVER = {
  ownerName: 'My Little', title: 'Universe', subtitle: 'a collection of me',
  wish: 'May every page hold softness, quiet courage, and the dreams you are growing into.',
  footerTag: 'thoughts · dreams · memories', design: 'classic', color: 'wine', font: 'Handwritten', ink: 'Cocoa'
};

const prefersCalm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (v, min, max) => Math.min(max, Math.max(min, v));

function read(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback;
  } catch {
    return fallback;
  }
}
function write(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // storage full or blocked
  }
}
function download(name, text, type) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}

function useFlowerAssets() {
  const a = useMemo(() => ({
    petal: canvasTexture(petalPaint), glow: canvasTexture(glowPaint), halo: canvasTexture(haloPaint),
    geo: [3, 4, 5, 6, 7].map((n) => makePetal(1.6, 0.85, n)),
    leaf: makePetal(2.3, 0.65, 2, true), stamen: tube(STAMEN, 0.045)
  }), []);
  useEffect(() => () => {
    [a.petal, a.glow, a.halo, a.leaf, a.stamen, ...a.geo].forEach((x) => x?.dispose?.());
  }, [a]);
  return a;
}

function Flower({ a, seed = 0, halo = 0.3, haloSize = 2.2 }) {
  return (
    <>
      {[0, 1, 2].map((k) => (
        <mesh key={k} geometry={a.leaf} rotation={[-0.25, 0, k * 2.1 + seed]} position={[0, 0, -0.6]}>
          <meshStandardMaterial color="#1d4434" roughness={0.6} side={THREE.DoubleSide} />
        </mesh>
      ))}
      {a.geo.map((g, i) => (
        <group key={i} rotation={[0, 0, i * 1.257]}>
          <mesh geometry={g} rotation={[0.42, 0, 0]}>
            <meshStandardMaterial map={a.petal} emissive="#ffffff" emissiveMap={a.glow}
              emissiveIntensity={0.85} roughness={0.8} side={THREE.DoubleSide} />
          </mesh>
        </group>
      ))}
      <mesh geometry={a.stamen}>
        <meshStandardMaterial color="#ffb45e" emissive="#c2540f" emissiveIntensity={0.9} />
      </mesh>
      <sprite position={[0, 0, 0.4]} scale={haloSize}>
        <spriteMaterial map={a.halo} transparent opacity={halo} depthWrite={false} blending={THREE.AdditiveBlending} />
      </sprite>
    </>
  );
}

function FrontFlower() {
  const a = useFlowerAssets();
  const ref = useRef();
  useFrame(({ clock }) => {
    if (!ref.current || prefersCalm()) return;
    const t = clock.elapsedTime;
    ref.current.rotation.z = Math.sin(t * 0.4) * 0.12;
    ref.current.scale.setScalar(1.1 + Math.sin(t * 1.4) * 0.03);
  });
  return (
    <group ref={ref} scale={1.1}>
      <Flower a={a} halo={0.45} haloSize={4.4} />
    </group>
  );
}

function Garden({ pointer }) {
  const a = useFlowerAssets();
  const group = useRef();
  const drift = useRef([]);
  const { viewport } = useThree();
  const unit = clamp(viewport.width / 10, 0.6, 1.3);

  useFrame(({ clock }) => {
    if (prefersCalm() || !group.current) return;
    const t = clock.elapsedTime;
    const r = group.current.rotation;
    r.y = THREE.MathUtils.lerp(r.y, pointer.current.x * 0.14, 0.04);
    r.x = THREE.MathUtils.lerp(r.x, -pointer.current.y * 0.1, 0.04);
    group.current.children.forEach((g, i) => {
      g.rotation.z = Math.sin(t * 0.25 + i) * 0.12;
      g.position.y = (BLOOMS[i][1] * viewport.height) / 2 + Math.sin(t * 0.35 + i * 2) * 0.08;
    });
    drift.current.forEach((m, i) => {
      if (!m) return;
      const fall = (t * (0.025 + (i % 4) * 0.006) + i * 0.137) % 1;
      m.position.set((((i * 0.618) % 1) - 0.5) * viewport.width + Math.sin(t * 0.5 + i) * 0.4,
        (0.6 - fall * 1.2) * viewport.height, -1);
      m.rotation.set(t * 0.3 + i, t * 0.2, i);
    });
  });

  return (
    <>
      <group ref={group}>
        {BLOOMS.map(([x, y, size, tilt, turn], n) => (
          <group key={n} scale={size * unit}
            position={[(x * viewport.width) / 2, (y * viewport.height) / 2, -(n % 3) * 0.5]}>
            <group rotation={[tilt, turn, n]}>
              <Flower a={a} seed={n} />
            </group>
          </group>
        ))}
      </group>
      {Array.from({ length: 14 }, (_, i) => (
        <mesh key={i} ref={(m) => { drift.current[i] = m; }} geometry={a.geo[i % 5]} scale={0.11} position={[0, 20, 0]}>
          <meshStandardMaterial map={a.petal} side={THREE.DoubleSide} />
        </mesh>
      ))}
    </>
  );
}

function Backdrop() {
  const pointer = useRef({ x: 0, y: 0 });
  useEffect(() => {
    const move = (e) => {
      pointer.current = { x: (e.clientX / window.innerWidth) * 2 - 1, y: 1 - (e.clientY / window.innerHeight) * 2 };
    };
    window.addEventListener('pointermove', move, { passive: true });
    return () => window.removeEventListener('pointermove', move);
  }, []);
  return (
    <div className="journal-garden" aria-hidden="true">
      <Canvas camera={{ position: [0, 0, 10], fov: 40 }} dpr={[1, 1.5]} gl={{ alpha: true }} style={{ pointerEvents: 'none' }}>
        <hemisphereLight args={['#ffe9ee', '#1d2030', 0.8]} />
        <directionalLight position={[4, 4, 4]} intensity={1.8} color="#fff1e4" />
        <directionalLight position={[-4, 1, -2]} intensity={1.6} color="#8f6ad8" />
        <Garden pointer={pointer} />
      </Canvas>
    </div>
  );
}

function Packet({ name, items, onPick }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="packet">
      <button type="button" className="packet-flap" aria-expanded={open} onClick={() => setOpen(!open)}>
        {name === 'Stickers' ? '💌' : '✦'} {name} packet {open ? '▴' : '▾'}
      </button>
      {open && (
        <div className="packet-tray">
          {items.map((s) => <button type="button" key={s} onClick={() => onPick(s)}>{s}</button>)}
        </div>
      )}
    </div>
  );
}

function JournalBook({ userId }) {
  const KEYS = keysFor(userId);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [cover, setCover] = useState(() => ({ ...DEFAULT_COVER, ...read(KEYS.cover, {}) }));
  const [draft, setDraft] = useState(() => ({
    title: '', entry: '', mood: 'Peaceful', placedStickers: [], ...read(KEYS.draft, {})
  }));
  const [entries, setEntries] = useState(() => read(KEYS.entries, []));
  const [prompt, setPrompt] = useState(PROMPTS[0]);
  const [notice, setNotice] = useState('');
  const [query, setQuery] = useState('');
  const [moodFilter, setMoodFilter] = useState('All');
  const [favOnly, setFavOnly] = useState(false);
  const dragging = useRef(null);
  const pageRef = useRef(null);
  const fileRef = useRef(null);
  const date = new Date().toLocaleDateString('en', { day: 'numeric', month: 'long', year: 'numeric' });

  useEffect(() => write(KEYS.cover, cover), [cover]);
  useEffect(() => write(KEYS.draft, draft), [draft]);
  useEffect(() => write(KEYS.entries, entries), [entries]);
  useEffect(() => {
    const esc = (e) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, []);

  const { title, entry, mood, placedStickers } = draft;
  const setField = (key, value) => setDraft((d) => ({ ...d, [key]: value }));
  const setLook = (key, value) => setCover((c) => ({ ...c, [key]: value }));
  const setStickers = (fn) => setDraft((d) => ({ ...d, placedStickers: fn(d.placedStickers) }));

  const book = BOOKS.find((b) => b.id === cover.design) || BOOKS[0];
  const [c1, c2] = TONES[cover.color] || TONES[book.color];
  const tone = { '--c1': c1, '--c2': c2 };
  const pageStyle = { '--hand': FONTS[cover.font], '--ink-color': INKS[cover.ink] };
  const words = entry.trim() ? entry.trim().split(/\s+/).length : 0;
  const nextNumber = entries.reduce((max, e) => Math.max(max, Number(e.pageNumber) || 0), 0) + 1;
  const pageNumber = String(nextNumber).padStart(3, '0');

  const shown = entries.filter((e) =>
    (!favOnly || e.favorite) &&
    (moodFilter === 'All' || e.mood === moodFilter) &&
    `${e.title} ${e.content} ${e.date}`.toLowerCase().includes(query.trim().toLowerCase()));

  function stamp(symbol) {
    setStickers((list) => [...list.slice(-29), {
      id: `${Date.now()}-${Math.random()}`, symbol,
      x: 25 + Math.random() * 60, y: 20 + Math.random() * 50, rot: Math.round(Math.random() * 28 - 14)
    }]);
  }

  function drag(e) {
    const id = dragging.current;
    if (!id) return;
    const r = pageRef.current.getBoundingClientRect();
    const x = clamp(((e.clientX - r.left) / r.width) * 100, 6, 94);
    const y = clamp(((e.clientY - r.top) / r.height) * 100, 6, 94);
    setStickers((list) => list.map((s) => (s.id === id ? { ...s, x, y } : s)));
  }

  function save() {
    if (!entry.trim()) return setNotice('Write a few words before keeping this page.');
    setEntries((list) => [{
      id: Date.now(), pageNumber, title: title.trim() || 'A little memory', content: entry.trim(),
      mood, date, favorite: false, font: cover.font, ink: cover.ink,
      stickers: placedStickers.map((s) => s.symbol), placedStickers
    }, ...list]);
    setDraft((d) => ({ ...d, title: '', entry: '', placedStickers: [] }));
    setNotice('Page kept on your shelf.');
  }

  // Moves pages saved before accounts were separated into this account (once)
  function restoreOld() {
    if (!window.confirm('Move the old pages in this browser into this account?')) return;
    const old = read('aurae_journal_entries_v2', []);
    const ids = new Set(entries.map((x) => x.id));
    const merged = [...entries, ...old.filter((x) => !ids.has(x.id))].sort((x, y) => y.id - x.id);
    try {
      localStorage.setItem(KEYS.entries, JSON.stringify(merged));
      localStorage.removeItem('aurae_journal_entries_v2');
    } catch {
      return setNotice('Could not restore. Browser storage is full or blocked.');
    }
    setEntries(merged);
  }

  function exportMarkdown() {
    const pages = [...entries].reverse().map((e) =>
      `## Page ${e.pageNumber}: ${e.title}\n${e.date} | ${e.mood}\n${(e.stickers || []).join(' ')}\n\n${e.content}`);
    download('aurae-journal.md', [`# ${cover.ownerName} ${cover.title}`, ...pages].join('\n\n---\n\n'), 'text/markdown');
  }

  function importJson(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    file.text().then((text) => {
      const data = JSON.parse(text);
      if (!Array.isArray(data.entries)) throw new Error('not a backup');
      setEntries((list) => {
        const ids = new Set(list.map((x) => x.id));
        return [...data.entries.filter((x) => x?.content && !ids.has(x.id)), ...list];
      });
      if (data.cover) setCover((c) => ({ ...c, ...data.cover }));
      setNotice('Backup imported.');
    }).catch(() => window.alert('That file is not a journal backup.'));
    e.target.value = '';
  }

  return (
    <main className="aurae-journal">
      <Backdrop />
      <div className="ambient-glow ambient-glow-one" aria-hidden="true" />
      <div className="ambient-glow ambient-glow-two" aria-hidden="true" />

      <header className="journal-topbar">
        <a href="/" className="journal-brand">AURAE<span>.</span></a>
        <span className="journal-top-caption">a little book of me</span>
        <nav className="journal-nav-links" aria-label="Primary">
          <a href="/" className="journal-back">Home</a>
          <a href="/wall" className="journal-back">Open Wall</a>
          <a href="/discover" className="journal-back">Discover</a>
          <a href="/journal" className="journal-back active">Journal</a>
          <button type="button" className="journal-back" style={{ background: 'none', border: 0, padding: 0 }}
            onClick={() => supabase.auth.signOut()}>Sign out</button>
        </nav>
      </header>

      <section className="journal-welcome">
        <span className="journal-eyebrow">YOUR PRIVATE LITTLE CORNER</span>
        <h1>Dear <em>diary...</em></h1>
        <p>A quiet sanctuary for the thoughts, wishes, and small moments of beauty waiting within you.</p>
      </section>

      {!open ? (
        <section className="journal-cover-scene">
          <div className={`journal-cover design-${book.id}`} style={tone} role="button" tabIndex={0}
            aria-label="Open your journal" onClick={() => setOpen(true)}
            onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), setOpen(true))}>
            <div className="cover-spine" />
            <div className="cover-ribbon" />
            <div className="cover-inner">
              <span className="cover-top-detail">✧ AURAE SANCTUARY ✧</span>
              <div className="cover-hibiscus-center">
                <Canvas camera={{ position: [0, 0, 7], fov: 40 }} gl={{ alpha: true }} dpr={[1, 1.5]} style={{ pointerEvents: 'none' }}>
                  <ambientLight intensity={0.8} />
                  <directionalLight position={[3, 4, 5]} intensity={1.6} />
                  <FrontFlower />
                </Canvas>
              </div>
              <div className="cover-title">
                <span className="cover-owner">{cover.ownerName}</span>
                <h2>{cover.title}</h2>
                <i>{cover.subtitle}</i>
              </div>
              {cover.wish && <p className="cover-wish-dedication">“{cover.wish}”</p>}
              <div className="cover-bottom">
                <span>{cover.footerTag}</span>
                <span>{entries.length} {entries.length === 1 ? 'page' : 'pages'}</span>
              </div>
            </div>
          </div>

          <div className="cover-side-panel">
            <div className="book-picker">
              <p>Choose your book</p>
              <div>
                {BOOKS.map((b) => (
                  <button type="button" key={b.id} aria-pressed={book.id === b.id}
                    className={`mini-book design-${b.id} ${book.id === b.id ? 'on' : ''}`}
                    style={{ '--c1': TONES[b.color][0], '--c2': TONES[b.color][1] }}
                    onClick={() => setCover((c) => ({ ...c, design: b.id, color: b.color }))}>
                    {b.name}
                  </button>
                ))}
              </div>
              <p>Cover color</p>
              <div>
                {Object.entries(TONES).map(([name, [color]]) => (
                  <button type="button" key={name} className="swatch" aria-label={`${name} cover`}
                    style={{ background: color }} onClick={() => setLook('color', name)} />
                ))}
              </div>
            </div>

            <div className="cover-side-note">
              <p>Every page holds a little piece of you.</p>
              <div className="cover-actions">
                <button type="button" className="open-journal-button" onClick={() => setOpen(true)}>Open your journal</button>
                <button type="button" className="customize-cover-toggle" onClick={() => setEditing(!editing)}>
                  {editing ? 'Done personalizing' : 'Personalize cover'}
                </button>
              </div>
            </div>

            {editing && (
              <div className="cover-customizer-card">
                <div className="customizer-header">
                  <span>Your cover words</span>
                  <button type="button" onClick={() => setCover(DEFAULT_COVER)}>Reset original</button>
                </div>
                <div className="customizer-grid">
                  {[['ownerName', 'Name', 24], ['title', 'Title', 22], ['subtitle', 'Subtitle', 32], ['wish', 'Wish', 110]].map(([key, label, max]) => (
                    <label key={key} className={key === 'wish' ? 'full-width' : ''}>
                      <span>{label}</span>
                      <input maxLength={max} value={cover[key]} onChange={(e) => setLook(key, e.target.value)} />
                    </label>
                  ))}
                </div>
              </div>
            )}
          </div>
        </section>
      ) : (
        <section className="journal-book-scene">
          <div className="journal-book-toolbar">
            <span>{cover.ownerName} {cover.title} · draft autosaved</span>
            <button type="button" onClick={() => setOpen(false)}>Close journal</button>
          </div>
          <div className="journal-book-casing" style={tone}>
            <div className="book-ribbon-bookmark" aria-hidden="true" />
            <div className="journal-open-book">
              <div className="journal-page journal-left-page">
                <div className="page-header-row">
                  <span className="page-small-label">TODAY’S LITTLE MOMENT</span>
                  <span className="page-date-pill">{date}</span>
                </div>
                {cover.wish && <div className="inside-wish-banner"><p>“{cover.wish}”</p></div>}
                <div className="page-illustration">
                  <span style={{ fontSize: 64 }}>🌺</span>
                  <span>take a breath.</span>
                  <small>you are here, and that is enough.</small>
                </div>
                <div className="page-prompt">
                  <div className="prompt-header">
                    <span>A LITTLE THOUGHT FOR YOU</span>
                    <button type="button" onClick={() => {
                      const others = PROMPTS.filter((p) => p !== prompt);
                      setPrompt(others[Math.floor(Math.random() * others.length)]);
                    }}>Shuffle prompt ↻</button>
                  </div>
                  <p>{prompt}</p>
                </div>
                <div className="page-mood">
                  <label>Today my heart feels...</label>
                  <div className="mood-pills">
                    {MOODS.map(([label, icon]) => (
                      <button type="button" key={label} className={`mood-pill ${mood === label ? 'active' : ''}`}
                        onClick={() => setField('mood', label)}>{icon} {label}</button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="book-center-crease" aria-hidden="true"><span /><span /><span /><span /></div>

              <div ref={pageRef} className="journal-page journal-right-page" style={pageStyle}
                onPointerMove={drag}
                onPointerUp={() => { dragging.current = null; }}
                onPointerLeave={() => { dragging.current = null; }}>
                {placedStickers.map((s) => (
                  <button type="button" key={s.id} className="placed-sticker"
                    title="Drag to move, double-click to remove"
                    style={{ left: `${s.x}%`, top: `${s.y}%`, transform: `translate(-50%, -50%) rotate(${s.rot}deg)` }}
                    onPointerDown={(e) => {
                      e.currentTarget.releasePointerCapture(e.pointerId);
                      dragging.current = s.id;
                    }}
                    onDoubleClick={() => setStickers((list) => list.filter((x) => x.id !== s.id))}>
                    {s.symbol}
                  </button>
                ))}
                <div className="page-top-decoration">
                  <span>✧ {cover.title} ✧</span>
                  <span>NO. {pageNumber}</span>
                </div>
                <input className="journal-entry-title" value={title} maxLength={60}
                  placeholder="Give this page a title..." onChange={(e) => setField('title', e.target.value)} />
                <div className="writing-lines-container">
                  <textarea className="journal-writing-area" value={entry}
                    placeholder="Dear diary, today I want to remember..."
                    onChange={(e) => { setField('entry', e.target.value); setNotice(''); }}
                    onKeyDown={(e) => (e.ctrlKey || e.metaKey) && e.key === 'Enter' && save()} />
                </div>
                <div className="journal-sticker-area">
                  <div className="style-row">
                    <select value={cover.font} aria-label="Font" onChange={(e) => setLook('font', e.target.value)}>
                      {Object.keys(FONTS).map((f) => <option key={f}>{f}</option>)}
                    </select>
                    {Object.entries(INKS).map(([name, color]) => (
                      <button type="button" key={name} className="swatch" aria-label={`${name} ink`}
                        style={{ background: color }} onClick={() => setLook('ink', name)} />
                    ))}
                    {placedStickers.length > 0 && (
                      <button type="button" className="clear-stickers-btn" onClick={() => setStickers(() => [])}>Clear stickers</button>
                    )}
                  </div>
                  {Object.entries(PACKETS).map(([name, items]) => (
                    <Packet key={name} name={name} items={items} onPick={stamp} />
                  ))}
                </div>
                <div className="journal-save-row">
                  <span>{words} {words === 1 ? 'word' : 'words'}</span>
                  <button type="button" onClick={save}>Keep this page ♡</button>
                </div>
                {notice && <p className="journal-notice" role="status">{notice}</p>}
              </div>
            </div>
          </div>
        </section>
      )}

      <section className="journal-memories">
        <div className="memories-heading">
          <h2>Your memory <em>shelf.</em></h2>
          <p>All the pages you have collected along the way.</p>
        </div>
        <div className="shelf-toolbar">
          <input type="search" className="shelf-search" value={query} aria-label="Search memories"
            placeholder="Search by word, title, or date..." onChange={(e) => setQuery(e.target.value)} />
          <select value={moodFilter} aria-label="Filter by mood" onChange={(e) => setMoodFilter(e.target.value)}>
            <option value="All">All moods</option>
            {MOODS.map(([label]) => <option key={label}>{label}</option>)}
          </select>
          <button type="button" className={`shelf-filter-btn ${favOnly ? 'active' : ''}`} onClick={() => setFavOnly(!favOnly)}>★ Favorites</button>
          <div className="shelf-io-actions">
            {read('aurae_journal_entries_v2', []).length > 0 && (
              <button type="button" onClick={restoreOld}>Restore old pages</button>
            )}
            <button type="button" onClick={exportMarkdown}>Export .MD</button>
            <button type="button" onClick={() => download('aurae-journal-backup.json', JSON.stringify({ cover, entries }, null, 2), 'application/json')}>Backup .JSON</button>
            <button type="button" onClick={() => fileRef.current.click()}>Import</button>
            <input ref={fileRef} type="file" accept="application/json" hidden onChange={importJson} />
          </div>
        </div>

        {shown.length === 0 ? (
          <div className="empty-memory">
            <span>✿</span>
            <p>{entries.length ? 'No memories match your filter.' : 'Your shelf is waiting for its first memory.'}</p>
          </div>
        ) : (
          <div className="memory-grid">
            {shown.map((m) => (
              <article className="memory-card" key={m.id}>
                <div className="memory-card-top">
                  <span className="memory-card-date">NO. {m.pageNumber} · {m.date}</span>
                  <div className="memory-card-actions">
                    <button type="button" aria-label="Toggle favorite"
                      onClick={() => setEntries((list) => list.map((x) => (x.id === m.id ? { ...x, favorite: !x.favorite } : x)))}>
                      {m.favorite ? '★' : '☆'}
                    </button>
                    <button type="button" aria-label="Remove memory"
                      onClick={() => window.confirm('Remove this memory?') && setEntries((list) => list.filter((x) => x.id !== m.id))}>×</button>
                  </div>
                </div>
                <h3>{m.title}</h3>
                <p style={{ fontFamily: FONTS[m.font], color: INKS[m.ink] }}>{m.content}</p>
                <div className="memory-card-bottom">
                  <span className="memory-mood-tag">{m.mood}</span>
                  <span className="memory-stickers">{(m.stickers || []).join(' ')}</span>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      <footer className="journal-footer">
        <span>AURAE.</span>
        <p>There is no right way to grow. There is only your way.</p>
      </footer>
    </main>
  );
}

export default function Journal() {
  // undefined = still checking, null = signed out
  const [userId, setUserId] = useState(undefined);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setUserId(data.session?.user.id ?? null));
    const { data } = supabase.auth.onAuthStateChange((_event, session) => setUserId(session?.user.id ?? null));
    return () => data.subscription.unsubscribe();
  }, []);

  if (userId === undefined) return <main className="aurae-journal" />;
  // Signed out: go to login, then come back to the journal
  if (!userId) return <Navigate to="/login" replace state={{ from: '/journal' }} />;
  // key reloads the journal when the account changes
  return <JournalBook key={userId} userId={userId} />;
}