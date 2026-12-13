import { Link } from 'react-router-dom';
import Logo from '../components/Logo.jsx';

const FEATURES = [
  { title: 'Live editing', text: 'Everyone types in the same note at the same time. No refresh, no copy and paste.', color: '#c6efa3' },
  { title: 'Named cursors', text: 'See who is where. Every collaborator gets a colored cursor and an avatar.', color: '#b9dcf9' },
  { title: 'Share by role', text: 'Invite people as editor or viewer. Access is enforced on the server, and the owner can change it any time.', color: '#fde28a' },
  { title: 'Version history', text: 'Snapshots are saved automatically every 5 minutes. Preview any version and restore it.', color: '#f6b8c8' },
  { title: 'Auto-save', text: 'Every change is stored in the database as you type, so nothing is lost.', color: '#d9ccf5' },
  { title: 'Works anywhere', text: 'Responsive on phones and laptops, and it reconnects by itself if your connection drops.', color: '#ffd6a8' },
];

const STEPS = [
  { n: '1', title: 'Create a note', text: 'Sign up and start a new note in one click.' },
  { n: '2', title: 'Share it', text: 'Add teammates by email and pick editor or viewer.' },
  { n: '3', title: 'Write together', text: 'Watch changes appear live, and roll back if needed.' },
];

const CSS = `
.home{color:#3b2a14;font-family:var(--font-body)}
.home a{text-decoration:none}
.home-nav{position:sticky;top:0;z-index:20;background:#5c3d2a;color:#f6e8c4;box-shadow:0 8px 14px rgba(40,22,5,.4)}
.home-nav::before{content:'';position:absolute;inset:5px;border:2px dashed rgba(233,207,160,.7);border-radius:5px;pointer-events:none}
.home-nav-in{display:flex;align-items:center;gap:1rem;padding:.7rem clamp(1.25rem,4vw,4rem);position:relative}
.home-brand{display:flex;align-items:center;gap:.6rem;font-family:var(--font-head);font-weight:700;font-size:1.2rem;color:#f6e8c4}
.home-spacer{flex:1}
.home-link{color:#f6e8c4;font-weight:600;padding:.35rem .6rem;border-radius:6px}
.home-link:hover{background:rgba(246,232,196,.15)}
.home-wrap{max-width:1560px;margin:0 auto;padding:0 clamp(1.25rem,5vw,4.5rem)}
.home-hero{display:grid;grid-template-columns:1.05fr 1fr;gap:clamp(2rem,5vw,5rem);align-items:center;padding:5rem 0 4rem}
.home-pill{display:inline-block;background:#fffbd0;border:1px dashed rgba(90,60,20,.5);border-radius:999px;padding:.2rem .8rem;font-size:.85rem;font-weight:600;margin-bottom:1rem}
.home h1{font-family:var(--font-head);font-size:clamp(2.2rem,5vw,4.1rem);line-height:1.1;margin:0 0 1rem}
.home-sub{font-size:1.25rem;color:#45301a;margin:0 0 1.8rem;max-width:40rem}
.home-cta{display:flex;gap:.75rem;flex-wrap:wrap}
.home-cta .btn{min-height:48px;padding:.6rem 1.4rem;font-size:1.02rem}
.home-pad{background:#fffbd0;border-radius:8px;box-shadow:2px 10px 22px rgba(60,35,10,.4);transform:rotate(1.5deg);position:relative}
.home-pad::before{content:'';position:absolute;top:-8px;left:50%;width:16px;height:16px;margin-left:-8px;border-radius:50%;background:radial-gradient(circle at 35% 30%,#ff8a7a,#c0281b);box-shadow:1px 3px 4px rgba(0,0,0,.4)}
.home-pad-bar{display:flex;align-items:center;gap:.5rem;padding:.7rem 1rem;border-bottom:1px solid rgba(90,60,20,.25);font-size:.85rem;font-weight:600}
.home-av{width:24px;height:24px;border-radius:50%;color:#fff;display:inline-grid;place-items:center;font-size:.65rem;font-weight:700}
.home-pad-body{padding:1.1rem 1.3rem 1.6rem 3rem;position:relative;min-height:230px;background-image:linear-gradient(90deg,transparent 2.2rem,rgba(201,55,42,.4) 2.2rem 2.28rem,transparent 2.28rem)}
.home-pad-body h4{font-family:var(--font-head);margin:0 0 .8rem;font-size:1.15rem}
.home-line{display:flex;align-items:center;margin:0 0 .85rem;font-size:1.02rem;min-height:1.7rem}
.home-type{display:inline-block;overflow:hidden;white-space:nowrap;width:0;animation:home-type 2.6s steps(30,end) forwards;animation-delay:var(--d)}
.home-flag{display:inline-block;margin-left:2px;padding:1px 7px;border-radius:3px 3px 3px 0;color:#fff;font-size:.68rem;font-weight:700;border-left:2px solid currentColor;animation:home-bob 2.4s ease-in-out infinite}
@keyframes home-type{to{width:var(--w)}}
@keyframes home-bob{50%{transform:translateY(-2px)}}
.home-sec{padding:3rem 0}
.home-sec h2{font-family:var(--font-head);font-size:clamp(1.6rem,3vw,2.2rem);text-align:center;margin:0 0 .4rem;color:#45301a}
.home-sec-sub{text-align:center;margin:0 0 2.2rem;color:#45301a}
.home-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:1.6rem}
.home-note{position:relative;padding:1.4rem 1.2rem 1.2rem;border-radius:4px;box-shadow:2px 8px 16px rgba(60,35,10,.3);transition:transform .2s ease}
.home-note:nth-child(odd){transform:rotate(-1.2deg)}
.home-note:nth-child(even){transform:rotate(1deg)}
.home-note:hover{transform:rotate(0) translateY(-4px)}
.home-note::before{content:'';position:absolute;top:-7px;left:50%;width:14px;height:14px;margin-left:-7px;border-radius:50%;background:radial-gradient(circle at 35% 30%,#ff8a7a,#c0281b);box-shadow:1px 3px 4px rgba(0,0,0,.4)}
.home-note h3{font-family:var(--font-head);margin:0 0 .4rem;font-size:1.15rem}
.home-note p{margin:0;font-size:.98rem}
.home-steps{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:1.4rem}
.home-step{background:#fffbd0;border:1px dashed rgba(90,60,20,.45);border-radius:8px;padding:1.3rem;text-align:center}
.home-step b{display:inline-grid;place-items:center;width:38px;height:38px;border-radius:50%;background:#c9372a;color:#fff;font-family:var(--font-head);margin-bottom:.5rem}
.home-step h3{font-family:var(--font-head);margin:0 0 .3rem}
.home-step p{margin:0}
.home-band{background:#5c3d2a;color:#f6e8c4;text-align:center;padding:3rem 1.25rem;margin-top:2rem;box-shadow:0 -6px 14px rgba(40,22,5,.35)}
.home-band h2{color:#f6e8c4;font-family:var(--font-head);margin:0 0 1.2rem;font-size:clamp(1.5rem,3vw,2.1rem)}
.home-foot{background:#4a2f1d;color:rgba(246,232,196,.8);padding:1.2rem clamp(1.25rem,4vw,4rem);display:flex;align-items:center;gap:.7rem;font-size:.9rem;flex-wrap:wrap}
@media(max-width:980px){.home-grid{grid-template-columns:repeat(2,1fr)}}
@media(max-width:600px){.home-grid{grid-template-columns:1fr}}
@media(max-width:860px){.home-hero{grid-template-columns:1fr;padding-top:2.5rem}.home-pad{transform:none}}
@media(prefers-reduced-motion:reduce){.home-type{animation:none;width:var(--w)}.home-flag{animation:none}.home-note,.home-note:hover{transition:none}}
`;

export default function Home() {
  return (
    <div className="home">
      <style>{CSS}</style>

      <header className="home-nav">
        <div className="home-nav-in">
          <Link to="/" className="home-brand">
            <Logo size={32} />
            CollabNotes
          </Link>
          <span className="home-spacer" />
          <a href="#features" className="home-link">Features</a>
          <a href="#how" className="home-link">How it works</a>
          <Link to="/login" className="home-link">Sign in</Link>
        </div>
      </header>

      <div className="home-wrap">
        <section className="home-hero">
          <div>
            <span className="home-pill">Real-time collaborative notes</span>
            <h1>Write together, in real time.</h1>
            <p className="home-sub">
              Shared notes with live cursors, role-based sharing, and version history you can
              restore. Open a note, invite a friend, and start typing.
            </p>
            <div className="home-cta">
              <Link to="/register" className="btn btn-primary">Create free account</Link>
              <Link to="/login" className="btn btn-secondary">Sign in</Link>
            </div>
          </div>

          <div className="home-pad" aria-hidden="true">
            <div className="home-pad-bar">
              <span style={{ flex: 1 }}>Launch week plan</span>
              <span className="home-av" style={{ background: '#c9372a' }}>M</span>
              <span className="home-av" style={{ background: '#2e8b57', marginLeft: -8 }}>S</span>
            </div>
            <div className="home-pad-body">
              <h4>Launch week plan</h4>
              <p className="home-line">
                <span className="home-type" style={{ '--w': '27ch', '--d': '0.4s' }}>Ideas for the launch week</span>
                <span className="home-flag" style={{ background: '#c9372a', color: '#c9372a' }}>
                  <span style={{ color: '#fff' }}>Maya</span>
                </span>
              </p>
              <p className="home-line">
                <span className="home-type" style={{ '--w': '29ch', '--d': '1.8s' }}>Draft the announcement post</span>
                <span className="home-flag" style={{ background: '#2e8b57', color: '#2e8b57' }}>
                  <span style={{ color: '#fff' }}>Sam</span>
                </span>
              </p>
              <p className="home-line">
                <span className="home-type" style={{ '--w': '26ch', '--d': '3.2s' }}>Review notes on Friday</span>
                <span className="home-flag" style={{ background: '#c9372a', color: '#c9372a' }}>
                  <span style={{ color: '#fff' }}>Maya</span>
                </span>
              </p>
            </div>
          </div>
        </section>

        <section className="home-sec" id="features">
          <h2>Everything you need to write together</h2>
          <p className="home-sec-sub">Simple, fast, and built for teams of any size.</p>
          <div className="home-grid">
            {FEATURES.map((f) => (
              <article key={f.title} className="home-note" style={{ background: f.color }}>
                <h3>{f.title}</h3>
                <p>{f.text}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="home-sec" id="how">
          <h2>How it works</h2>
          <p className="home-sec-sub">From sign-up to writing together in under a minute.</p>
          <div className="home-steps">
            {STEPS.map((s) => (
              <div key={s.n} className="home-step">
                <b>{s.n}</b>
                <h3>{s.title}</h3>
                <p>{s.text}</p>
              </div>
            ))}
          </div>
        </section>
      </div>

      <section className="home-band">
        <h2>Ready to write together?</h2>
        <div className="home-cta" style={{ justifyContent: 'center' }}>
          <Link to="/register" className="btn btn-primary">Start writing</Link>
        </div>
      </section>

      <footer className="home-foot">
        <Logo size={24} />
        <span>CollabNotes &copy; {new Date().getFullYear()}</span>
      </footer>
    </div>
  );
}
