import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Backdrop } from './Discover'; // the same hibiscus garden
import './Adventures.css';

// [place, mission, ink colour, map x, map y, symbol]
const MISSIONS = [
  ['Amber Trail', 'Ask someone older about a day they still remember.', '#b4690e', 62, 66, '☼', 'Their story lives in you now.'],
  ['Cloud Harbour', 'Spend five quiet minutes outside without your phone.', '#1d5f9e', 158, 46, '☁︎', 'Stillness is also a place you can visit.'],
  ['Letter Lane', 'Tell someone one thing you truly appreciate about them.', '#b0235f', 244, 76, '✉︎', 'They may remember it for years.'],
  ['Mirror Lake', 'Write down one thing you handled well this week.', '#6234a8', 100, 120, '✧', 'You are doing better than you think.'],
  ['Fern Walk', 'Take care of something living: a plant, an animal or yourself.', '#1f7444', 204, 130, '❦', 'What you care for grows.'],
  ['Steam Cove', 'Have one meal or drink without a screen, and notice it.', '#9a3f1d', 52, 178, '☕︎', 'This moment was enough.'],
  ['Small Wonders', 'Help with something before anyone has to ask.', '#0f7a78', 150, 188, '✦', 'Quiet help is still help.'],
  ['Quiet Corner', 'Set aside one thing you no longer use, to give away.', '#5c4a8a', 248, 176, '⌂', 'It can begin again with someone else.'],
  ['Ink Bay', 'Write yourself one sentence you needed to hear.', '#243f8f', 92, 244, '✎', 'You can be your own gentle friend.'],
  ['Moon Meadow', 'Name three things from today that you are grateful for.', '#3a3a7a', 198, 250, '☾', 'Good things were here all along.'],
  ['Golden Square', 'Thank someone whose work often goes unnoticed.', '#8c6a00', 62, 302, '❀', 'You made someone visible.'],
  ['Window Peak', 'Forgive yourself for one small mistake.', '#a01f2f', 232, 306, '△', 'A new page, without the old weight.'],
];
// A keepsake for each place, and a sealed letter after every third stamp
const KEEPS = { 'Amber Trail': 'A pressed marigold', 'Cloud Harbour': 'A jar of morning cloud', 'Letter Lane': 'A wax seal', 'Mirror Lake': 'A small silver mirror', 'Fern Walk': 'A fern leaf', 'Steam Cove': 'A porcelain cup', 'Small Wonders': 'A sea glass bead', 'Quiet Corner': 'A linen ribbon', 'Ink Bay': 'A drop of blue ink', 'Moon Meadow': 'A sliver of moonlight', 'Golden Square': 'A brass coin', 'Window Peak': 'A paper kite' };
const LETTERS = [
  'You have started noticing things. That is how a life gets bigger without going far.',
  'Some of your best days will look very ordinary. Keep collecting them.',
  'Look back at your first stamp. You were already brave enough to begin.',
  'You are allowed to enjoy small things completely.',
];

const MOODS = ['Calm', 'Glad', 'Brave', 'Curious', 'Tender'];
const RANKS = [[0, 'Newcomer'], [3, 'Explorer'], [7, 'Wanderer'], [14, 'Pathfinder'], [30, 'Luminary']];
const PER_PAGE = 4;
const today = () => new Date().toLocaleDateString('en-CA');
const find = (place) => MISSIONS.find((m) => m[0] === place) || MISSIONS[0];

// Deletes what was saved during testing. Real data is kept under the new "_v3" names.
try {
  ['aurae_passport', 'aurae_holder', 'aurae_opened', 'aurae_swap', 'aurae_passport_v2', 'aurae_holder_v2', 'aurae_opened_v2', 'aurae_swap_v2'].forEach((k) => localStorage.removeItem(k));
} catch { /* storage blocked */ }

function useSaved(key, initial) {
  const [value, setValue] = useState(() => {
    try { return JSON.parse(localStorage.getItem(key)) ?? initial; } catch { return initial; }
  });
  useEffect(() => {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* storage full or blocked */ }
  }, [key, value]);
  return [value, setValue];
}

// Four rubber stamp shapes, each place with its own ink
function Stamp({ s }) {
  const [place, , ink, , , symbol, secret] = find(s.place);
  const shape = MISSIONS.findIndex((m) => m[0] === place) % 4;
  const id = `arc-${s.id || s.date}`;
  return (
    <figure className="la-visa">
      <svg className="la-ink" viewBox="0 0 120 120" style={{ color: s.gold ? '#b8860b' : ink, rotate: `${(Number(s.date.slice(-2)) % 7) * 4 - 12}deg` }} role="img" aria-label={`${place}, ${s.date}`}>
        <g fill="none" stroke="currentColor" strokeWidth="2.5" filter="url(#la-rough)">
          {shape === 0 && <><circle cx="60" cy="60" r="56" /><circle cx="60" cy="60" r="40" strokeWidth="1" /></>}
          {shape === 1 && <><path d="M60 3 110 31v58l-50 28-50-28V31Z" /><path d="M60 12 102 36v48l-42 24-42-24V36Z" strokeWidth="1" /></>}
          {shape === 2 && <><rect x="6" y="18" width="108" height="84" rx="8" /><path d="M6 40h108M6 82h108" strokeWidth="1" /></>}
          {shape === 3 && <><ellipse cx="60" cy="60" rx="57" ry="44" /><ellipse cx="60" cy="60" rx="50" ry="37" strokeDasharray="2 4" /></>}
        </g>
        <g fill="currentColor" textAnchor="middle" filter="url(#la-rough)">
          {shape === 0 ? (<><path id={id} d="M12 60a48 48 0 0 1 96 0" fill="none" /><text className="la-mono"><textPath href={`#${id}`} startOffset="50%">{place.toUpperCase()}</textPath></text></>)
            : <text x="60" y="35" className="la-mono">{place.toUpperCase()}</text>}
          <text x="60" y="69" fontSize="27">{symbol}</text>
          <text x="60" y="92" className="la-mono">{s.date}</text>
        </g>
      </svg>
      {s.gold && <b className="la-gold">★ Golden visa</b>}
      <p className="la-secret">{secret}</p>
      <figcaption>{s.mood && <em>Felt {s.mood.toLowerCase()}. </em>}{s.note}</figcaption>
    </figure>
  );
}

const Emblem = () => (
  <svg viewBox="-50 -50 100 100" width="96" aria-hidden="true" fill="none" stroke="#e9c985" strokeWidth="1.5">
    <circle r="47" /><circle r="43" strokeDasharray="1 4" />
    {[0, 72, 144, 216, 288].map((a) => <path key={a} transform={`rotate(${a})`} d="M0 0C-10-7-26-19-20-31Q-12-38 0-34Q12-38 20-31C26-19 10-7 0 0ZM0-6V-24" />)}
    <path d="M0 0 16-16" /><circle cx="17" cy="-17" r="3" fill="#e9c985" />
  </svg>
);

export default function Adventures() {
  const [passport, setPassport] = useSaved('aurae_passport_v4', []);
  const [holder, setHolder] = useSaved('aurae_holder_v4', { name: '', from: '', motto: '', photo: '', no: `AU${Math.floor(1000000 + Math.random() * 9000000)}` });
  const [opened, setOpened] = useSaved('aurae_opened_v4', '');
  const [swap, setSwap] = useSaved('aurae_swap_v4', '');
  const [book, setBook] = useState(false);
  const [page, setPage] = useState(0);
  const [note, setNote] = useState('');
  const [mood, setMood] = useState('');
  const [light, setLight] = useState(false);
  const [tab, setTab] = useState(0);
  const [letter, setLetter] = useState(null);
  const [burst, setBurst] = useState(0);

  const stamp = passport.find((s) => s.date === today());
  const index = (passport.filter((s) => s.date !== today()).length + (swap === today() ? 1 : 0)) % MISSIONS.length;
  const [place, mission, ink, , , symbol] = stamp ? find(stamp.place) : MISSIONS[index];
  const rank = [...RANKS].reverse().find(([need]) => passport.length >= need)[1];
  const next = RANKS.find(([need]) => passport.length < need);
  const pages = Math.max(1, Math.ceil(passport.length / PER_PAGE));
  const visited = new Set(passport.map((s) => find(s.place)[0]));
  const mrz = (t) => t.toUpperCase().replace(/[^A-Z0-9]+/g, '<').padEnd(36, '<').slice(0, 36);
  const set = (key) => (e) => setHolder({ ...holder, [key]: e.target.value });

  // Shrinks the photo so it fits in browser storage. It never leaves the device.
  async function addPhoto(e) {
    const file = e.target.files[0];
    if (!file) return;
    try {
      const img = await createImageBitmap(file);
      const c = document.createElement('canvas');
      c.width = 240; c.height = 300;
      const s = Math.max(240 / img.width, 300 / img.height);
      c.getContext('2d').drawImage(img, (240 - img.width * s) / 2, (300 - img.height * s) / 2, img.width * s, img.height * s);
      setHolder({ ...holder, photo: c.toDataURL('image/jpeg', 0.8) });
    } catch { /* not a picture */ }
  }

  function finish() {
    setPassport([...passport, { id: Date.now(), date: today(), place, note: note.trim(), mood, gold: (passport.length + 1) % 5 === 0 }]);
    setNote('');
    setMood('');
    setTab(1);
    setBurst(Date.now());
    setBook(true);
    setPage(Math.floor(passport.length / PER_PAGE));
  }

  return (
    <main className="la">
      <Backdrop />
      <nav><Link to="/">AURAE.</Link><Link to="/discover">Discover</Link></nav>
      <header>
        <h1>Little Adventures</h1>
        <p>One quiet journey a day. Go out, notice something, bring it home.</p>
      </header>

      <svg width="0" height="0" aria-hidden="true">
        <filter id="la-rough"><feTurbulence baseFrequency=".8" numOctaves="2" /><feDisplacementMap in="SourceGraphic" scale="2.5" /></filter>
      </svg>
      {!stamp && opened !== today() ? (
        <button className="la-envelope" onClick={() => setOpened(today())}>
          <span className="la-seal">A</span>Today’s ticket is here<small>Break the seal</small>
        </button>
      ) : (
        <section className="la-pass" style={{ '--ink': ink }}>
          <div className="la-main">
            <header><span>AURAE AIR</span><span>BOARDING PASS</span></header>
            <div className="la-route">
              <p><b>NOW</b><small>Where you are</small></p>
              <i aria-hidden="true">✈︎</i>
              <p><b>{place.split(' ').map((w) => w[0]).join('')}{symbol}</b><small>{place}</small></p>
            </div>
            <p className="la-mission">{mission}</p>
            {!stamp && (
              <>
                <div className="la-moods" aria-label="How did it feel?">
                  {MOODS.map((m) => <button key={m} aria-pressed={mood === m} onClick={() => setMood(mood === m ? '' : m)}>{m}</button>)}
                </div>
                <input value={note} maxLength={90} aria-label="A line to remember it by" placeholder="A line to remember it by (optional)" onChange={(e) => setNote(e.target.value)} />
              </>
            )}
          </div>
          <aside>
            <small>DATE</small><b>{today()}</b><small>SEAT</small><b>{passport.length + 1}A</b>
            <span className="la-bars" aria-hidden="true" />
            {stamp ? <p role="status">Arrived. Next ticket tomorrow.</p> : (
              <>
                <button className="la-tear" onClick={finish}>Done. Tear and stamp</button>
                {swap !== today() && <button onClick={() => setSwap(today())}>Change route</button>}
              </>
            )}
          </aside>
        </section>
      )}

      <p className="la-rank"><strong>{rank}</strong> · {passport.length} stamps{next && `. ${next[0] - passport.length} more to become ${next[1]}.`}</p>
      <progress max={next ? next[0] : 1} value={next ? passport.length : 1} aria-label="Progress to next rank" />

      {!book ? (
        <button className="la-cover" onClick={() => { setBook(true); setTab(0); }}>
          <span>PASSPORT</span><Emblem /><span>AURAE</span><small>Open</small>
        </button>
      ) : (
        <>
          <div className="la-tabs">
            {['Map & Identity', 'Visas & Keepsakes'].map((name, i) => <button key={name} aria-pressed={tab === i} onClick={() => setTab(i)}>{name}</button>)}
          </div>
          <section className={`la-book tab-${tab}${light ? ' is-light' : ''}`}>
            <div className="la-page la-map">
              <p className="la-head"><span>The world of AURAE</span><span>{visited.size} / 12</span></p>
              <svg viewBox="0 0 300 345" role="img" aria-label={`Map with ${visited.size} of 12 places visited`}>
                <filter id="la-wash"><feTurbulence baseFrequency=".03" numOctaves="3" /><feDisplacementMap in="SourceGraphic" scale="34" /></filter>
                <g filter="url(#la-wash)" opacity=".6">
                  <ellipse cx="105" cy="85" rx="85" ry="62" fill="#e7a0b4" /><ellipse cx="200" cy="165" rx="92" ry="78" fill="#f0b77e" />
                  <ellipse cx="225" cy="62" rx="55" ry="40" fill="#a8bfe6" /><ellipse cx="90" cy="255" rx="75" ry="62" fill="#c3a6dc" />
                  <ellipse cx="215" cy="285" rx="60" ry="40" fill="#a9cfae" />
                </g>
                <polyline fill="none" stroke="#7a3050" strokeDasharray="3 4" points={passport.slice(-12).map((s) => `${find(s.place)[3]},${find(s.place)[4]}`).join(' ')} />
                {MISSIONS.map(([name, , ink, x, y]) => (
                  <g key={name}>
                    <circle cx={x} cy={y} r={visited.has(name) ? 8 : 4} fill={visited.has(name) ? ink : '#fffaf2'} stroke={ink} strokeWidth="1.5" />
                    {visited.has(name) && <circle cx={x} cy={y} r="3" fill="#fff" />}
                    <text x={x} y={y + 20} textAnchor="middle">{name}</text>
                  </g>
                ))}
              </svg>
              <p className="la-foot">— 2 —</p>
            </div>

            <div className="la-page la-id">
              <p className="la-head"><span>Passport of the curious</span><span>AURAE</span></p>
              <div className="la-person">
                <label className="la-photo">
                  {holder.photo ? <img src={holder.photo} alt="Your passport" /> : <span>Add photo</span>}
                  <input type="file" accept="image/*" onChange={addPhoto} />
                </label>
                <div className="la-fields">
                  <label>Name<input value={holder.name} maxLength={30} placeholder="Your name" onChange={set('name')} /></label>
                  <label>Home<input value={holder.from} maxLength={30} placeholder="Where you belong" onChange={set('from')} /></label>
                  <label>Rank<input value={rank} readOnly /></label>
                </div>
              </div>
              <div className="la-fields">
                <label>Words I travel by<input value={holder.motto} maxLength={45} placeholder="Something you believe" onChange={set('motto')} /></label>
              </div>
              <div className="la-meta">
                <span><small>Passport no.</small>{holder.no}</span>
                <span><small>Issued</small>{passport[0]?.date || today()}</span>
                <span className="la-seal-ink" aria-hidden="true">TRAVEL<br />AURAE</span>
              </div>
              <pre aria-hidden="true">{`P<${mrz(holder.name || 'TRAVELLER')}\n${mrz(`${holder.no} ${holder.from || 'EARTH'}`)}`}</pre>
              <p className="la-foot">— 3 —</p>
            </div>

            <div className="la-page la-visas">
              <h3>Visas</h3>
              <button className="la-lamp" aria-pressed={light} onClick={() => setLight(!light)}>{light ? 'Lights on' : 'Hold to the light'}</button>
              <div>
                {passport.slice(page * PER_PAGE, (page + 1) * PER_PAGE).map((s) => <Stamp key={s.id || s.date} s={s} />)}
                {!passport.length && <p>Your first stamp is one small adventure away.</p>}
              </div>
              <footer>
                <button disabled={page === 0} onClick={() => setPage(page - 1)}>‹ Turn back</button>
                <span>Page {page + 1} of {pages}</span>
                <button disabled={page >= pages - 1} onClick={() => setPage(page + 1)}>Turn page ›</button>
              </footer>
            </div>

            <div className="la-page la-keeps">
              <h3>Cabinet of keepsakes</h3>
              <div className="la-grid">
                {Object.entries(KEEPS).map(([name, keep]) => (
                  <div key={name} className={visited.has(name) ? 'is-found' : ''}>
                    <b>{visited.has(name) ? find(name)[5] : '?'}</b>{visited.has(name) ? keep : 'Undiscovered'}
                  </div>
                ))}
              </div>
              <h3>Sealed letters</h3>
              {LETTERS.map((text, i) => (
                <button key={i} disabled={passport.length < (i + 1) * 3} onClick={() => setLetter(text)}>
                  {passport.length < (i + 1) * 3 ? `Opens at ${(i + 1) * 3} stamps` : `Open letter ${i + 1}`}
                </button>
              ))}
              {letter && <p className="la-note" role="status">{letter}</p>}
            </div>
          </section>
          <button className="la-close" onClick={() => setBook(false)}>Close passport</button>
          <p className="la-private">Your photo and notes stay in this browser.</p>
        </>
      )}
      {burst > 0 && (
        <div key={burst} className="la-burst" aria-hidden="true">
          {Array.from({ length: 30 }, (_, i) => <i key={i} style={{ left: `${(i * 37) % 100}%`, animationDelay: `${(i % 10) * 0.1}s` }} />)}
        </div>
      )}
    </main>
  );
}
