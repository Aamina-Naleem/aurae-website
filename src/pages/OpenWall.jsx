import { useEffect, useRef, useState } from 'react';
import './OpenWall.css';
import { Backdrop } from './Discover'; // the same hibiscus garden

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;
const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY;

const PAPERS = ['#f8ecd9', '#f6d5dc', '#e6d6f2', '#d8e8dc', '#fbe3b8', '#d5e3f4'];
const STICKERS = ['🌸', '🦋', '🌙', '✨', '💌', '🍓', '☕', '🐞', '🌈', '🍄', '🕊️', '🧸'];
const FONTS = [
  ['Handwritten', "'Caveat', cursive"],
  ['Storybook', "'Fraunces', serif"],
  ['Typewriter', "'Courier Prime', monospace"],
  ['Simple', "'DM Sans', sans-serif"],
];
const CATEGORIES = ['Kindness', 'Thoughts', 'Encouragement', 'Dreams'];
const STARTERS = ['I hope you know', 'Today I learned', 'One day I will', 'A small joy:'];
const SAMPLES = [
  ['Encouragement', 'You do not have to have everything figured out today. Just take the next little step.', 0],
  ['Thoughts', 'Sometimes the quietest moments teach us the most about ourselves.', 2],
  ['Dreams', 'I hope you find the courage to become everything you once dreamed of.', 1],
  ['Kindness', 'May today be gentle with you, and may you feel safe wherever you are.', 5],
].map(([category, message, sticker], i) => ({ id: `sample-${i}`, category, message, sticker, paper: i, font: i % 2, x: [0.1, 0.38, 0.68, 0.9][i], y: [0.2, 0.68, 0.3, 0.75][i] }));
const PAGE = 20; // notes on the board at once

const countWords = (t) => (t.trim() ? t.trim().split(/\s+/).length : 0);
const PRIVATE = /https?:|www\.|\S+@\S+\.\S+|(\d[\s-]?){8,}/i;
const HEAVY = /suicid|kill myself|end my life|want to die|self.?harm|hurt myself/i;

// Extra decoration, on top of OpenWall.css
const STYLE = `
.open-wall .wall-note{rotate:-2deg;transition:rotate .3s,translate .3s,filter .3s}
.open-wall .wall-cork .wall-note:nth-child(even){rotate:2.5deg}
.open-wall .wall-cork button.wall-note:hover,.open-wall .wall-cork button.wall-note:focus-visible{rotate:0deg;translate:0 -8px;filter:brightness(1.06);z-index:5}
.open-wall .wall-writing,.open-wall .wall-big{position:relative}
.open-wall .wall-tape{position:absolute;top:-6px;left:-14px;width:56px;height:18px;rotate:-38deg;pointer-events:none;
  background:repeating-linear-gradient(90deg,rgba(255,255,255,.55) 0 6px,rgba(232,120,150,.45) 6px 12px)}
.open-wall .wall-sticker{position:absolute;right:-12px;bottom:-12px;font-size:2rem;line-height:1;rotate:12deg;pointer-events:none;
  filter:drop-shadow(2px 0 #fff) drop-shadow(-2px 0 #fff) drop-shadow(0 2px #fff) drop-shadow(0 -2px #fff) drop-shadow(0 4px 4px rgba(0,0,0,.3))}
.open-wall .wall-deco{position:absolute;font-size:2rem;opacity:.55;pointer-events:none;animation:wall-float 6s ease-in-out infinite}
.open-wall .wall-stickers{display:grid;grid-template-columns:repeat(6,1fr);gap:.35rem}
.open-wall .wall-stickers button,.open-wall .wall-starters button{cursor:pointer;border:1px solid rgba(160,90,130,.45);border-radius:99px;background:transparent;color:inherit;padding:.35rem .6rem}
.open-wall .wall-stickers button{font-size:1.35rem;padding:.3rem}
.open-wall .wall-stickers button[aria-pressed=true]{background:#f6d5dc;border-color:#c51b45;scale:1.12}
.open-wall .wall-starters{display:flex;flex-wrap:wrap;justify-content:center;gap:.4rem;margin:.5rem 0}
.open-wall .wall-count{text-align:center;font:italic 1.1rem 'Fraunces',serif;color:#e5c3ec}
.open-wall .wall-burst{position:fixed;inset:0;overflow:hidden;pointer-events:none;z-index:50}
.open-wall .wall-burst span{position:absolute;top:-3rem;font-size:1.6rem;animation:wall-fall 2.6s ease-in forwards}
@keyframes wall-float{50%{translate:0 -10px;rotate:8deg}}
@keyframes wall-fall{to{translate:0 110vh;rotate:360deg;opacity:0}}
@media(prefers-reduced-motion:reduce){.open-wall .wall-deco{animation:none}.open-wall .wall-burst{display:none}}
`;

// Stickers scattered on the board: [sticker, left %, top %]
const DECO = [[3, 4, 6], [1, 90, 8], [2, 52, 5], [0, 3, 84], [8, 80, 52], [10, 25, 46]];

const api = (path, options = {}) =>
  fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
    ...options,
    headers: { apikey: SUPABASE_KEY, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
  }).then((r) => { if (!r.ok) throw new Error(r.status); return r; });

// The hibiscus that pins each note
const Pin = () => (
  <svg className="wall-pin" viewBox="-50 -50 100 100" aria-hidden="true">
    {[0, 72, 144, 216, 288].map((a) => (
      <path key={a} transform={`rotate(${a})`} fill="#c51b45" stroke="#f0607a" strokeWidth="1.5"
        d="M0 0C-12-8-32-26-26-40C-20-50-8-42 0-46C10-50 28-44 27-32C24-18 8-6 0 0Z" />
    ))}
    <circle r="9" fill="#4d0517" />
    <path d="M0 0L17-17" stroke="#ffc46b" strokeWidth="3" />
    <circle cx="18" cy="-18" r="5" fill="#ffc46b" />
  </svg>
);

const Sticker = ({ n }) => <b className="wall-sticker" aria-hidden="true">{STICKERS[n]}</b>;

// A pop-up sheet for writing and reading
function Sheet({ label, onClose, children }) {
  const ref = useRef(null);
  useEffect(() => { if (!ref.current.open) ref.current.showModal(); }, []);
  return (
    <dialog ref={ref} className="wall-sheet" aria-label={label} onClose={onClose}
      onClick={(e) => e.target === e.currentTarget && onClose()}>
      <button type="button" className="wall-close" aria-label="Close" onClick={onClose}>×</button>
      {children}
    </dialog>
  );
}

const COLORS = { Kindness: '#ff8fab', Thoughts: '#c9a7ff', Encouragement: '#ffd27a', Dreams: '#8fd3ff' };
const NEEDS = [
  ['A soft hug', 'Kindness'],
  ['A little push', 'Encouragement'],
  ['Something to think about', 'Thoughts'],
  ['Some hope', 'Dreams'],
];
const pick = (list) => list[Math.floor(Math.random() * list.length)];

const CSS = `
.open-wall .wm{position:relative;z-index:2;max-width:70rem;margin:1.5rem auto;padding:0 1rem;text-align:center;color:#f7ecef}
.open-wall .wm h2{font:italic 350 1.6rem 'Fraunces',serif;margin:0 0 .8rem}
.open-wall .wm-row{display:flex;flex-wrap:wrap;justify-content:center;gap:.6rem;margin-bottom:1rem}
.open-wall .wm-row button{cursor:pointer;padding:.6rem 1.1rem;border-radius:99px;border:1px solid rgba(229,195,236,.5);
  background:rgba(24,8,24,.7);color:#f7ecef;font:inherit}
.open-wall .wm-row button:hover,.open-wall .wm-row button[aria-pressed=true]{background:#e5c3ec;color:#2a0d26}
.open-wall .wm-sky{position:relative;height:28rem;overflow:hidden;border-radius:24px;border:1px solid rgba(229,195,236,.35);
  background:radial-gradient(ellipse at 50% 110%,#5a2160,#150a26 55%,#070410)}
.open-wall .wm-sky svg{position:absolute;inset:0;width:100%;height:100%}
.open-wall .wm-star{position:absolute;width:34px;height:34px;margin:-17px;padding:0;border:0;background:none;cursor:pointer;
  color:var(--c);font-size:1.4rem;text-shadow:0 0 10px var(--c),0 0 24px var(--c);animation:wm-twinkle 3s ease-in-out infinite}
.open-wall .wm-star:hover,.open-wall .wm-star:focus-visible{scale:1.8}
.open-wall .wm-shoot{position:absolute;top:12%;left:-12%;border:0;background:none;cursor:pointer;font-size:2rem;padding:.5rem;
  animation:wm-shoot 11s linear infinite}
.open-wall .wm-shoot:hover,.open-wall .wm-shoot:focus-visible{animation-play-state:paused}
.open-wall .wm-key{display:flex;flex-wrap:wrap;justify-content:center;gap:1rem;margin-top:.7rem;font-size:.9rem}
.open-wall .wm-dust{position:absolute;width:3px;height:3px;border-radius:50%;background:#fff;pointer-events:none;animation:wm-twinkle 4s ease-in-out infinite}
.open-wall .wm-moon{position:absolute;right:8%;top:9%;width:74px;height:74px;border-radius:50%;pointer-events:none;
  box-shadow:-18px 12px 0 0 #ffe6b8;rotate:-10deg;scale:.8;filter:drop-shadow(0 0 18px #ffc46b)}
.open-wall .wm-peek{position:absolute;translate:-50% 20px;width:10rem;font:italic .9rem/1.3 'Fraunces',serif;color:#e9d9ef;pointer-events:none}
.open-wall .wm-invite{position:absolute;left:1rem;right:1rem;bottom:1.2rem;font:italic 1.15rem 'Fraunces',serif;color:#e5c3ec;pointer-events:none}
@keyframes wm-twinkle{50%{opacity:.55}}
@keyframes wm-shoot{0%{translate:0 0}45%,100%{translate:min(90rem,125vw) 14rem}}
@media(prefers-reduced-motion:reduce){.open-wall .wm-star{animation:none}.open-wall .wm-shoot{animation:none;left:2%}}
`;

function WallMagic({ notes, loved, setLoved, onRead }) {
  const [view, setView] = useState(null); // 'sky', 'jar' or null
  const [message, setMessage] = useState('');
  const ready = useRef(false);

  // Keep thanked notes on this device, so the jar survives a refresh
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('aurae-jar') || '[]');
      if (saved.length) setLoved(saved);
    } catch { /* storage is blocked */ }
  }, [setLoved]);

  useEffect(() => {
    if (!ready.current) { ready.current = true; return; }
    try { localStorage.setItem('aurae-jar', JSON.stringify(loved)); } catch { /* storage is blocked */ }
  }, [loved]);

  const open = (list, empty) => {
    if (!list.length) return setMessage(empty);
    setMessage('');
    onRead(pick(list));
  };

  const stars = notes.slice(0, 60).map((n, i) => ({
    ...n,
    left: 4 + n.x * 86 + ((i * 7) % 6),
    top: 8 + n.y * 76 + ((i * 11) % 8),
  }));
  const jar = notes.filter((n) => loved.includes(n.id));

  return (
    <section className="wm">
      <style>{CSS}</style>

      <h2>What do you need tonight?</h2>
      <div className="wm-row">
        {NEEDS.map(([label, category]) => (
          <button key={category}
            onClick={() => open(notes.filter((n) => n.category === category), 'No note for that yet. Maybe you can leave one.')}>
            {label}
          </button>
        ))}
      </div>

      <div className="wm-row">
        <button aria-pressed={view === 'sky'} onClick={() => setView(view === 'sky' ? null : 'sky')}>✨ Turn notes into stars</button>
        <button aria-pressed={view === 'jar'} onClick={() => setView(view === 'jar' ? null : 'jar')}>🫙 My keepsake jar ({jar.length})</button>
      </div>
      <p role="status">{message}</p>

      {view === 'sky' && (
        <>
          <div className="wm-sky">
            {Array.from({ length: 90 }, (_, i) => (
              <i key={i} className="wm-dust" aria-hidden="true"
                style={{ left: `${(i * 37.7) % 100}%`, top: `${(i * 61.3) % 100}%`, scale: `${0.4 + (i % 4) * 0.25}`, animationDelay: `${-(i % 9) * 0.45}s` }} />
            ))}
            <span className="wm-moon" aria-hidden="true" />
            <p className="wm-invite">Every star is someone’s words. Touch one to read it.</p>
            {/* A short preview under the first few stars */}
            {stars.slice(0, 6).map((s) => (
              <span key={`peek-${s.id}`} className="wm-peek" aria-hidden="true" style={{ left: `${s.left}%`, top: `${s.top}%` }}>
                {s.message.split(' ').slice(0, 4).join(' ')}…
              </span>
            ))}
            {/* Lines join notes with the same feeling into constellations */}
            <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
              {Object.entries(COLORS).map(([category, color]) => (
                <polyline key={category} fill="none" stroke={color} strokeOpacity=".35" vectorEffect="non-scaling-stroke"
                  points={stars.filter((s) => s.category === category).sort((a, b) => a.left - b.left)
                    .map((s) => `${s.left},${s.top}`).join(' ')} />
              ))}
            </svg>
            {stars.map((s, i) => (
              <button key={s.id} className="wm-star" aria-label={`Read a ${s.category} note`}
                style={{ left: `${s.left}%`, top: `${s.top}%`, '--c': COLORS[s.category], animationDelay: `${-(i % 7) * 0.5}s` }}
                onClick={() => onRead(s)}>✦</button>
            ))}
            <button className="wm-shoot" aria-label="Catch the shooting star"
              onClick={() => open(notes, 'The sky is empty for now.')}>🌠</button>
          </div>
          <div className="wm-key">
            {Object.entries(COLORS).map(([category, color]) => <span key={category} style={{ color }}>✦ {category}</span>)}
          </div>
        </>
      )}

      {view === 'jar' && (
        <div className="wm-row">
          {jar.map((n) => (
            <button key={n.id} onClick={() => onRead(n)}>
              ✿ {n.message.length > 32 ? `${n.message.slice(0, 32)}…` : n.message}
            </button>
          ))}
          {!jar.length && <p>Your jar is empty. Open a note and tap ❀ to keep it.</p>}
        </div>
      )}
    </section>
  );
}

function OpenWall() {
  const [notes, setNotes] = useState(SUPABASE_URL ? [] : SAMPLES);
  const [draft, setDraft] = useState({ message: '', category: 'Thoughts', paper: 0, font: 0, sticker: 0 });
  const [filter, setFilter] = useState('All');
  const [loved, setLoved] = useState([]);
  const [reading, setReading] = useState(null);
  const [writing, setWriting] = useState(false);
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [placing, setPlacing] = useState(null); // the note waiting to be pinned
  const [page, setPage] = useState(0);
  const [burst, setBurst] = useState(false);
  const words = countWords(draft.message);
  const set = (key, value) => setDraft((d) => ({ ...d, [key]: value }));

  useEffect(() => {
    if (!SUPABASE_URL) return;
    api('notes?select=id,category,message,paper,font,sticker,x,y&order=created_at.desc&limit=100')
      .then((r) => r.json())
      .then(setNotes)
      .catch(() => setNotice('The wall could not load. Please refresh in a moment.'));
  }, []);

  useEffect(() => {
    if (!burst) return;
    const id = setTimeout(() => setBurst(false), 3600);
    return () => clearTimeout(id);
  }, [burst]);

  function leave(e) {
    e.preventDefault();
    const message = draft.message.trim();
    if (!message) return setNotice('Write a little something first.');
    if (PRIVATE.test(message)) return setNotice('Please leave out links, emails and phone numbers.');
    setPlacing({ ...draft, message, x: 0.5, y: 0.5 });
    setWriting(false);
    setFilter('All');
    setPage(0);
    setNotice('');
  }

  // Tap or click the board to choose where the note goes
  function choose(e) {
    if (!placing) return;
    const box = e.currentTarget.getBoundingClientRect();
    const clamp = (v) => Math.min(1, Math.max(0, v));
    setPlacing({
      ...placing,
      x: clamp((e.clientX - box.left - 64) / (box.width - 128)),
      y: clamp((e.clientY - box.top - 60) / (box.height - 140)),
    });
  }

  async function pin() {
    setBusy(true);
    try {
      if (SUPABASE_URL) {
        await api('notes', { method: 'POST', body: JSON.stringify(placing) });
        // Reload the wall so the new note shows straight away
        await api('notes?select=id,category,message,paper,font,sticker,x,y&order=created_at.desc&limit=100')
          .then((r) => r.json())
          .then(setNotes)
          .catch(() => {});
        setNotice('Thank you. Your note is now on the wall.');
      } else {
        setNotes((n) => [{ ...placing, id: Date.now() }, ...n]);
        setNotice('Pinned. Only you can see it until the wall is connected.');
      }
      setPlacing(null);
      set('message', '');
      setBurst(true);
    } catch {
      setNotice('Your note did not send. It is still here, so please try again.');
    }
    setBusy(false);
  }

  async function report(id) {
    try {
      if (SUPABASE_URL) await api('reports', { method: 'POST', body: JSON.stringify({ note_id: id }) });
      setNotes((n) => n.filter((x) => x.id !== id));
      setReading(null);
      setNotice(SUPABASE_URL ? 'Reported. Thank you for looking after this place.' : 'Hidden from your view.');
    } catch {
      setNotice('The report did not send. Please try again.');
    }
  }

  const shown = filter === 'All' ? notes : notes.filter((n) => n.category === filter);

  const pages = Math.max(1, Math.ceil(shown.length / PAGE));
  const at = (n) => ({ left: `calc((100% - 8rem) * ${n.x})`, top: `calc(1.5rem + (100% - 11rem) * ${n.y})`, background: PAPERS[n.paper] });
  const paper = (n) => (<><i className="wall-tape" /><Pin /><span style={{ fontFamily: FONTS[n.font][1] }}>{n.message}</span><Sticker n={n.sticker} /></>);

  const another = () => {
    const pool = shown.filter((n) => n.id !== reading?.id);
    setReading(pool[Math.floor(Math.random() * pool.length)] || reading);
  };

  return (
    <main className="open-wall">
      <style>{STYLE}</style>
      <Backdrop />
      <nav className="wall-nav">
        <a href="/" className="wall-logo"><b>A</b>UR<b>A</b>E.</a>
        <a href="/discover">Back to your world</a>
      </nav>

      <header className="wall-intro">
        <h1>Words left <em>in the universe.</em></h1>
        <p>Strangers leave pieces of themselves here. Someone, somewhere, might need yours.</p>
      </header>

      <p className="wall-count">{notes.length} little {notes.length === 1 ? 'note is' : 'notes are'} glowing on the wall</p>

      <WallMagic notes={notes} loved={loved} setLoved={setLoved} onRead={setReading} />

      {placing && (
        <div className="wall-placing">
          <p>Tap anywhere on the wall to move your note.</p>
          <button className="wall-send" disabled={busy} onClick={pin}>Pin it here</button>
          <button onClick={() => { setPlacing(null); setWriting(true); }}>Edit</button>
        </div>
      )}

      <section className="wall-room" aria-label="The wall">
        <div className="wall-lights" aria-hidden="true">
          {Array.from({ length: 24 }, (_, i) => (
            <i key={i} style={{ marginTop: Math.sin(((i % 8) / 7) * Math.PI) * 22, animationDelay: `${(i % 5) * -0.7}s` }} />
          ))}
        </div>

        <div className="wall-scroll">
          <div className={placing ? 'wall-cork is-placing' : 'wall-cork'} onClick={choose}>
            {DECO.map(([s, left, top], i) => (
              <span key={i} className="wall-deco" aria-hidden="true" style={{ left: `${left}%`, top: `${top}%`, animationDelay: `${-i}s` }}>{STICKERS[s]}</span>
            ))}
            {shown.slice(page * PAGE, (page + 1) * PAGE).reverse().map((n) => (
              <button key={n.id} className="wall-note wall-small" style={at(n)} onClick={() => !placing && setReading(n)}>
                {paper(n)}
              </button>
            ))}
            {placing && <div className="wall-note wall-small wall-new" style={at(placing)}>{paper(placing)}</div>}
            {!shown.length && !placing && <p className="wall-none">Nothing here yet. You could leave the first note.</p>}
          </div>
        </div>

        <div className="wall-desktop" aria-hidden="true">
          <div className="wall-books"><i /><i /><i /></div>
          <div className="wall-candle" />
          <div className="wall-candle wall-short" />
        </div>
      </section>

      {pages > 1 && (
        <div className="wall-actions">
          <button disabled={page === 0} onClick={() => setPage(page - 1)}>Newer notes</button>
          <button disabled={page >= pages - 1} onClick={() => setPage(page + 1)}>Older notes</button>
        </div>
      )}

      <div className="wall-filters">
        {['All', ...CATEGORIES].map((c) => (
          <button key={c} aria-pressed={filter === c} onClick={() => { setFilter(c); setPage(0); }}>{c}</button>
        ))}
      </div>
      <div className="wall-actions">
        <button className="wall-send" disabled={!!placing} onClick={() => { setNotice(''); setWriting(true); }}>Leave a note</button>
        <button onClick={another} disabled={!shown.length}>Read a random one</button>
      </div>
      <p className="wall-status" role="status">{!writing && !reading && notice}</p>

      {writing && (
        <Sheet label="Leave a note" onClose={() => setWriting(false)}>
          <form className="wall-desk" onSubmit={leave}>
            <div className="wall-note wall-writing" style={{ background: PAPERS[draft.paper] }}>
              <i className="wall-tape" />
              <Pin />
              <textarea aria-label="Your note" rows="5" autoFocus placeholder="Somewhere, someone might need to hear this..."
                style={{ fontFamily: FONTS[draft.font][1] }} value={draft.message}
                onChange={(e) => countWords(e.target.value) <= 30 && set('message', e.target.value.slice(0, 240))} />
              <footer><span>{words} of 30 words</span><span>Anonymous</span></footer>
              <Sticker n={draft.sticker} />
            </div>

            <div className="wall-choices">
              <h2>Leave a note for a stranger</h2>
              <div className="wall-starters">
                {STARTERS.map((s) => (
                  <button type="button" key={s} disabled={!!draft.message} onClick={() => set('message', `${s} `)}>{s}</button>
                ))}
              </div>
              <fieldset><legend>Sticker</legend>
                <div className="wall-stickers">
                  {STICKERS.map((s, i) => (
                    <button type="button" key={s} aria-label={`Sticker ${s}`} aria-pressed={draft.sticker === i}
                      onClick={() => set('sticker', draft.sticker === i ? null : i)}>{s}</button>
                  ))}
                </div>
              </fieldset>
              <fieldset><legend>Paper</legend>
                {PAPERS.map((c, i) => (
                  <button type="button" key={c} className="wall-swatch" style={{ background: c }}
                    aria-label={`Paper colour ${i + 1}`} aria-pressed={draft.paper === i} onClick={() => set('paper', i)} />
                ))}
              </fieldset>
              <fieldset><legend>Writing</legend>
                {FONTS.map(([name, family], i) => (
                  <button type="button" key={name} style={{ fontFamily: family }}
                    aria-pressed={draft.font === i} onClick={() => set('font', i)}>{name}</button>
                ))}
              </fieldset>
              <fieldset><legend>Feeling</legend>
                {CATEGORIES.map((c) => (
                  <button type="button" key={c} aria-pressed={draft.category === c} onClick={() => set('category', c)}>{c}</button>
                ))}
              </fieldset>
              <button className="wall-send">Choose a spot</button>
              <p role="alert">{notice}</p>
              {HEAVY.test(draft.message) && (
                <p className="wall-care">It sounds like things may be very heavy. You deserve someone who can answer you now. Please contact local emergency services, someone you trust, or find a free helpline at <a href="https://findahelpline.com" target="_blank" rel="noreferrer">findahelpline.com</a>.</p>
              )}
            </div>
          </form>
        </Sheet>
      )}

      {reading && (
        <Sheet label="A note" onClose={() => setReading(null)}>
          <article className="wall-note wall-big" style={{ background: PAPERS[reading.paper] }}>
            <i className="wall-tape" />
            <Pin />
            <p style={{ fontFamily: FONTS[reading.font][1] }}>{reading.message}</p>
            <footer>
              <span>{reading.category}</span>
              <button aria-label="Say thank you for this note" aria-pressed={loved.includes(reading.id)}
                onClick={() => setLoved((l) => (l.includes(reading.id) ? l.filter((x) => x !== reading.id) : [...l, reading.id]))}>
                {loved.includes(reading.id) ? '✿' : '❀'}
              </button>
              <button onClick={another}>Next</button>
              <button onClick={() => report(reading.id)}>Report</button>
            </footer>
            <Sticker n={reading.sticker} />
          </article>
          <p role="alert">{notice}</p>
        </Sheet>
      )}

      {burst && (
        <div className="wall-burst" aria-hidden="true">
          {Array.from({ length: 24 }, (_, i) => (
            <span key={i} style={{ left: `${(i * 41) % 100}%`, animationDelay: `${(i % 8) * 0.12}s` }}>{i % 3 ? '🌸' : '✨'}</span>
          ))}
        </div>
      )}

      <p className="wall-end">Even words from strangers can make a place feel less lonely.</p>
    </main>
  );
}

export default OpenWall;