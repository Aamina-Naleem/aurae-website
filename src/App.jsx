import { useState, useEffect } from 'react';
import './App.css';
import World from './World';
import { Routes, Route, Link, Navigate, useLocation } from 'react-router-dom';
import { supabase } from './lib/supabase';

import Register from './pages/Register';
import Login from './pages/Login';
import OpenWall from './pages/OpenWall';
import Journal from './pages/Journal';
import Flower from './pages/Flower';
import NightJar from './pages/NightJar';
import Discover from './pages/Discover';
import Adventures from './pages/Adventures';

// Art direction: one serif voice, lots of space, and the flower as the only loud thing.
const STYLE = `
@import url('https://fonts.googleapis.com/css2?family=DM+Sans:opsz,wght@9..40,400;9..40,500&family=Fraunces:ital,opsz,wght@0,9..144,350;1,9..144,350&display=swap');

body{margin:0;background:#0e0713}
:root{color-scheme:dark}

.aurae-world{--edge:clamp(1.5rem,4.5vw,6rem);--ink:#f7ecef;--soft:#cdb6c6;--lilac:#e5c3ec;
  --serif:'Fraunces',Georgia,serif;--sans:'DM Sans',system-ui,sans-serif;
  position:relative;box-sizing:border-box;width:100%;height:100svh;min-height:560px;overflow:hidden;
  color:var(--ink);font-family:var(--sans)}
.aurae-world a{color:inherit;text-decoration:none}
.aurae-world :focus-visible{outline:2px solid var(--lilac);outline-offset:4px}
.aurae-world .world-background{position:absolute;inset:0}

/* Top bar: brand on the left, Sign in on the right */
.aurae-world .world-nav{position:absolute;top:2rem;left:var(--edge);right:var(--edge);width:auto;margin:0;padding:0;
  display:flex;justify-content:space-between;align-items:center;background:none;border:0;z-index:10}
.aurae-world .world-brand{display:grid;gap:.5rem}
.aurae-world .world-logo{font:350 1.75rem/1 var(--serif);letter-spacing:.3em;margin:0}
.aurae-world .world-logo span{color:var(--lilac)}
.aurae-world .world-logo b{font-weight:inherit;color:#e8385f;
  text-shadow:0 0 8px rgba(255,86,110,.85),0 0 22px rgba(232,40,90,.6),0 0 40px rgba(255,140,60,.35)}
.aurae-world .world-tagline{font:italic 350 .95rem/1 var(--serif);color:var(--soft)}
.aurae-world .nav-signin{padding:.7rem 1.6rem;border:1px solid rgba(247,236,239,.55);border-radius:99px;
  font-size:.95rem;font-weight:500;transition:background .3s,color .3s,border-color .3s}
.aurae-world .nav-signin:hover{background:var(--ink);border-color:var(--ink);color:#2a0d26}

/* Hero */
.aurae-world .world-hero{position:absolute;left:var(--edge);top:50%;transform:translateY(-45%);
  margin:0;padding:0;text-align:left;z-index:2}
.aurae-world .world-hero h1{margin:0;font:350 clamp(2.6rem,4.7vw,5.8rem)/1.04 var(--serif);
  letter-spacing:-.025em;color:var(--ink)}
.aurae-world .world-description{max-width:27rem;margin:1.75rem 0 2rem;font-size:1.05rem;line-height:1.75;color:var(--soft)}
.aurae-world .world-cta{display:inline-block;margin:0;padding:1rem 1.8rem;border-radius:99px;
  background:var(--ink);color:#2a0d26;font-weight:500;transition:background .3s}
.aurae-world .world-cta:hover{background:var(--lilac)}

/* "dreams & reality." soft rose glow, brighter when clicked, dips when pressed */
.aurae-world .dream-glow{background:none;border:0;padding:0;cursor:pointer;
  font:inherit;font-style:italic;letter-spacing:inherit;color:#f6c1d0;
  pointer-events:auto;-webkit-tap-highlight-color:transparent;
  text-shadow:0 0 10px rgba(244,143,177,.55),0 0 28px rgba(232,100,145,.35);
  transition:color .6s,text-shadow .6s,transform .15s}
.aurae-world .dream-glow:hover{
  text-shadow:0 0 12px rgba(244,143,177,.75),0 0 34px rgba(232,100,145,.5)}
.aurae-world .dream-glow:active{transform:translateY(3px) scale(.98)}
.aurae-world .dream-glow.is-lit{color:#ffe3ec;
  text-shadow:0 0 8px #ffb3c9,0 0 24px rgba(244,120,165,.9),
    0 0 55px rgba(232,80,135,.7),0 0 90px rgba(232,80,135,.4)}

/* Bottom right: petals on top, caption below, with no overlap */
.aurae-world .world-caption{position:absolute;left:auto;right:var(--edge);bottom:1.5rem;width:auto;margin:0;padding:0;z-index:6}
.aurae-world .world-caption span{font:italic 350 1rem var(--serif);letter-spacing:.02em;text-transform:none;color:var(--soft)}

/* Calmer garden and petal box */
.aurae-world .hb-shoot{display:none}
.aurae-world .hb-moon{box-shadow:none}
.aurae-world .hb-panel{right:var(--edge);bottom:4.5rem}
.aurae-world .hb-bar{background:none;backdrop-filter:none;padding:0}
.aurae-world .hb-hint{font:italic 350 1rem var(--serif)}
.aurae-world .hb-card{border:0;border-top:1px solid rgba(229,195,236,.5);border-radius:0;background:rgba(24,8,24,.6)}
.aurae-world .hb-card h2{font-family:var(--serif);font-weight:350}

@keyframes hb-out{to{opacity:0;visibility:hidden}}

/* Phones: words on top, flower underneath */
@media(max-width:819px){
  .aurae-world{min-height:max(100svh,50rem)}
  .aurae-world .world-nav{top:1.25rem}
  .aurae-world .world-logo{font-size:1.4rem}
  .aurae-world .nav-signin{padding:.55rem 1.1rem}
  .aurae-world .world-caption{display:none}
  .aurae-world .world-hero{top:7rem;right:var(--edge);transform:none;pointer-events:none}
  .aurae-world .world-hero h1{font-size:2.4rem}
  .aurae-world .world-description{font-size:.95rem;line-height:1.6;margin:1rem 0 1.25rem}
  .aurae-world .world-cta{pointer-events:auto}
  /* Only the 3D flower moves down; the night sky still fills the screen */
  .aurae-world .hb>div:not(.hb-sky):not(.hb-panel){position:absolute!important;left:0;
    top:22rem!important;height:calc(100% - 26rem)!important}
  /* The message fades out so it never hides the blooming bud */
  .aurae-world .hb-card{padding:.8rem 1rem;
    animation:hb-in .6s ease both,hb-out .8s ease 3s forwards}
  .aurae-world .hb-moon{left:50%;top:70%}
  .aurae-world .hb-panel{left:1rem;right:1rem;bottom:1rem}
}
`;

function Home() {
  const [signedIn, setSignedIn] = useState(false);
  const [glow, setGlow] = useState(false);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSignedIn(!!data.session));
    const { data } = supabase.auth.onAuthStateChange((_event, session) => setSignedIn(!!session));
    return () => data.subscription.unsubscribe();
  }, []);

  return (
    <main className="aurae-world">
      <style>{STYLE}</style>

      <div className="world-background">
        <World />
      </div>

      <nav className="world-nav">
        <div className="world-brand">
          <Link className="world-logo" to="/" aria-label="AURAE home">
            <b>A</b>UR<b>A</b>E<span>.</span>
          </Link>

          <span className="world-tagline">A world of your own</span>
        </div>

        {!signedIn && <Link className="nav-signin" to="/login">Sign in</Link>}
      </nav>

      <section className="world-hero">
        <h1>
          Somewhere between
          <br />
          <button
            type="button"
            className={`dream-glow ${glow ? 'is-lit' : ''}`}
            onClick={() => setGlow(!glow)}
            aria-pressed={glow}
          >
            dreams &amp; reality.
          </button>
        </h1>

        <p className="world-description">
          A little universe to express yourself, discover new things
          and let your inner garden grow.
        </p>

        {/* Signed-in people go straight inside; everyone else signs in first */}
        <Link className="world-cta" to={signedIn ? '/discover' : '/login'}>
          Step into your world
        </Link>
      </section>

      <div className="world-caption">
        <span>Grow. Dream. Repeat.</span>
      </div>
    </main>
  );
}

// Only signed-in people can see the page inside; others go to sign in first
function Private({ children }) {
  const { pathname } = useLocation();
  const [session, setSession] = useState(undefined); // undefined = still checking

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((_event, next) => setSession(next));
    return () => data.subscription.unsubscribe();
  }, []);

  if (session === undefined) return null;
  if (!session) return <Navigate to="/login" replace state={{ from: pathname }} />;
  return children;
}

function App() {
  return (
    <Routes>
      <Route path="/register" element={<Register />} />
      <Route path="/login" element={<Login />} />
      <Route path="/open-wall" element={<OpenWall />} />
      <Route path="/journal" element={<Private><Journal /></Private>} />
      <Route path="/flower" element={<Private><Flower /></Private>} />
      <Route path="/night-jar" element={<Private><NightJar /></Private>} />
      <Route path="/discover" element={<Private><Discover /></Private>} />
      <Route path="/adventures" element={<Private><Adventures /></Private>} />
      <Route path="*" element={<Home />} />
    </Routes>
  );
}

export default App;