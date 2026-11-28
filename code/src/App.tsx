import { useEffect, useMemo, useState } from 'react';
import { ArrowDownToLine, ArrowLeft, Box, FileImage, FileText, FolderOpen, Home, LogOut, Save, Search, ShieldCheck, Sparkles, Trash2, Upload, User } from 'lucide-react';
import { calculate, defaults, download, fmt, toCsv, toDxf, toSvg, type Fitting, type Inputs, type Result } from './lib/geometry';
import { supabase } from './lib/supabase';
import { FittingDiagram, Thumb, type ThumbKind } from './components/Diagrams';

type Page = 'home' | 'calc' | 'projects' | 'ai' | 'profile';
type Field = { k: keyof Inputs; label: string };

const FIELDS: Record<Fitting, Field[]> = {
  straight: [{ k: 'D', label: 'D' }, { k: 'd', label: 'd' }, { k: 'h', label: 'h' }, { k: 'E', label: 'E' }],
  inclined: [{ k: 'D', label: 'D' }, { k: 'd', label: 'd' }, { k: 'h', label: 'h' }, { k: 'alpha', label: 'α' }, { k: 'E', label: 'E' }],
  rect: [{ k: 'D', label: 'D' }, { k: 'h', label: 'h' }, { k: 'A', label: 'A' }, { k: 'B', label: 'B' }, { k: 'E', label: 'E' }],
};
const TITLES: Record<Fitting, [string, string]> = {
  straight: ['Wolf mouth', 'straight'], inclined: ['Wolf mouth', 'inclined'], rect: ['Rectangle', 'round rectangle'],
};
const HINTS: Record<Fitting, string> = {
  straight: 'D main pipe OD · d branch OD · h height from main axis to branch top · E wall thickness · Nº of parts must be even',
  inclined: 'D main pipe OD · d branch OD · h vertical height from main axis to centre of branch end · α angle from main axis · E wall thickness',
  rect: 'D round OD · h transition height · A × B rectangle outside size · E wall thickness · Nº of parts must be a multiple of 4',
};

type Card = { name: string; thumb: ThumbKind; kind?: Fitting };
const CATALOGUE: { title: string; cards: Card[] }[] = [
  { title: 'Free', cards: [{ name: 'Chinese hat', thumb: 'hat' }, { name: 'Flange Drilling', thumb: 'flange' }, { name: 'Wolf mouth', thumb: 'tee', kind: 'straight' }] },
  { title: 'Intersections', cards: [{ name: 'Wolf mouth', thumb: 'tee', kind: 'straight' }, { name: 'Wolf Mouth inclined', thumb: 'inclined', kind: 'inclined' }, { name: 'Eccentric wolf', thumb: 'eccwolf' }] },
  { title: 'Transitions', cards: [{ name: 'Round Rectangle', thumb: 'rect', kind: 'rect' }, { name: 'Eccentric Round Rectangle', thumb: 'eccrect' }, { name: 'Rectangle round shifted', thumb: 'shift' }] },
  { title: 'Curves', cards: [{ name: 'Elbow', thumb: 'elbow' }] },
  { title: 'Cone', cards: [{ name: 'Cone frustum', thumb: 'cone' }, { name: 'Chinese hat', thumb: 'hat' }] },
  { title: 'Bifurcations', cards: [{ name: 'Bifurcation', thumb: 'bif' }] },
];

type Saved = { id: string; name: string; fitting_type: Fitting; inputs: Inputs; created_at: string };
const toStrings = (i: Inputs) => Object.fromEntries(Object.entries(i).map(([k, v]) => [k, String(v)])) as Record<keyof Inputs, string>;
const readSaved = (): Saved[] => { try { return JSON.parse(localStorage.getItem('fabricai_projects') || '[]'); } catch { return []; } };

export default function App() {
  const [page, setPage] = useState<Page>('home');
  const [kind, setKind] = useState<Fitting>('straight');
  const [vals, setVals] = useState(toStrings(defaults.straight));
  const [res, setRes] = useState<Result | null>(null);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');
  const [query, setQuery] = useState('');
  const [name, setName] = useState('');
  const [user, setUser] = useState<{ email?: string; id: string } | null>(null);
  const [guest, setGuest] = useState(false);
  const [email, setEmail] = useState(''); const [password, setPassword] = useState(''); const [authMode, setAuthMode] = useState<'login' | 'signup'>('login');
  const [authMsg, setAuthMsg] = useState('');
  const [saved, setSaved] = useState<Saved[]>(readSaved);
  const [fileName, setFileName] = useState('');

  useEffect(() => {
    if (supabase) {
      supabase.auth.getUser().then(({ data }) => setUser(data.user ? { id: data.user.id, email: data.user.email } : null));
      const { data: { subscription } } = supabase.auth.onAuthStateChange((_e, s) => setUser(s?.user ? { id: s.user.id, email: s.user.email } : null));
      return () => subscription.unsubscribe();
    }
    const u = localStorage.getItem('fabricai_demo_user'); if (u) setUser({ email: u, id: 'demo' });
  }, []);

  const hello = user?.email ? user.email.split('@')[0].replace(/[._-]+/g, ' ').replace(/\b\w/g, c => c.toUpperCase()) : 'there';
  const pattern = useMemo(() => (res ? toSvg(res.drawing, 640) : ''), [res]);

  function open(k: Fitting) {
    setKind(k); setVals(toStrings(defaults[k])); setRes(null); setError(''); setMsg(''); setName(''); setPage('calc');
    window.scrollTo?.(0, 0);
  }
  function run(k = kind, v = vals) {
    const nums = Object.fromEntries(Object.entries(v).map(([key, s]) => [key, s.trim() === '' ? NaN : Number(s)])) as unknown as Inputs;
    try { setError(''); setMsg(''); setRes(calculate(k, nums)); }
    catch (e) { setRes(null); setError(e instanceof Error ? e.message : 'Calculation failed'); }
  }
  const numeric = () => Object.fromEntries(Object.entries(vals).map(([k, s]) => [k, Number(s)])) as unknown as Inputs;

  async function authenticate() {
    if (!email || !password) { setAuthMsg('Enter email and password.'); return; }
    if (supabase) {
      const r = authMode === 'signup' ? await supabase.auth.signUp({ email, password }) : await supabase.auth.signInWithPassword({ email, password });
      if (r.error) { setAuthMsg(r.error.message); return; }
      if (r.data.user) setUser({ id: r.data.user.id, email: r.data.user.email });
      if (authMode === 'signup' && !r.data.session) setAuthMsg('Check your email to confirm the account, then sign in.');
    } else { localStorage.setItem('fabricai_demo_user', email); setUser({ email, id: 'demo' }); }
  }
  async function logout() { if (supabase) await supabase.auth.signOut(); localStorage.removeItem('fabricai_demo_user'); setUser(null); setGuest(false); }

  async function loadProjects() {
    if (supabase && user && user.id !== 'demo') {
      const { data, error: er } = await supabase.from('projects').select('*').order('created_at', { ascending: false });
      if (!er && data) setSaved(data as Saved[]);
    } else setSaved(readSaved());
  }
  async function saveProject() {
    if (!res) { setMsg('Calculate a pattern before saving.'); return; }
    const title = name.trim() || `${TITLES[kind].join(' ')} ${new Date().toLocaleDateString()}`;
    const inputs = numeric(), summary = { P: res.P, sets: res.sets.map(s => ({ n: s.n, A: s.A, vals: s.vals })) };
    if (supabase && user && user.id !== 'demo') {
      const { error: er } = await supabase.from('projects').insert({ user_id: user.id, name: title, fitting_type: kind, inputs, result: summary });
      if (er) { setMsg(er.message); return; }
    } else {
      const next = [{ id: crypto.randomUUID(), name: title, fitting_type: kind, inputs, created_at: new Date().toISOString() }, ...readSaved()];
      localStorage.setItem('fabricai_projects', JSON.stringify(next)); setSaved(next);
    }
    setMsg('Project saved to My projects.');
  }
  function removeProject(p: Saved) {
    if (supabase && user && user.id !== 'demo') supabase.from('projects').delete().eq('id', p.id).then(() => loadProjects());
    else { const next = readSaved().filter(x => x.id !== p.id); localStorage.setItem('fabricai_projects', JSON.stringify(next)); setSaved(next); }
  }
  function openProject(p: Saved) {
    const v = toStrings(p.inputs); setKind(p.fitting_type); setVals(v); setName(p.name); setPage('calc'); setMsg(''); run(p.fitting_type, v);
  }

  const q = query.trim().toLowerCase();
  const groups = CATALOGUE.map(g => ({ ...g, cards: g.cards.filter(c => !q || c.name.toLowerCase().includes(q) || g.title.toLowerCase().includes(q)) })).filter(g => g.cards.length);
  const [t1, t2] = TITLES[kind];

  return <div className="app">
    <nav className="tabs" aria-label="Main">
      <div className="brand"><div className="brandmark">F</div><div><b>FabricAI</b><small>SKETCH TO CNC</small></div></div>
      {([['home', Home, 'Home'], ['projects', FolderOpen, 'Projects'], ['ai', Sparkles, 'AI sketch'], ['profile', User, 'Profile']] as const).map(([p, Icon, label]) =>
        <button key={p} className={(page === p || (p === 'home' && page === 'calc')) ? 'tab active' : 'tab'} onClick={() => { setPage(p); if (p === 'projects') loadProjects(); }}><Icon size={22} /><span>{label}</span></button>)}
    </nav>

    <main className="main">
      {page === 'home' && <>
        <header className="hello"><div className="avatar">{(user?.email ? hello : 'Guest')[0]}</div><h1>Hello {hello}</h1>
          <label className="search"><Search size={20} /><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search shapes" aria-label="Search shapes" /></label></header>
        {groups.map(g => <section key={g.title} className="group"><h2>{g.title}</h2>
          <div className="row">{g.cards.map(c => <button key={c.name} className={c.kind ? 'card' : 'card soon'} disabled={!c.kind} onClick={() => c.kind && open(c.kind)}>
            <div className="thumbbox"><Thumb kind={c.thumb} />{!c.kind && <span className="badge">Soon</span>}</div><span className="cname">{c.name}</span></button>)}</div></section>)}
        {!groups.length && <p className="muted">No shape matches “{query}”.</p>}
        <p className="fineprint">Wolf mouth and Round Rectangle are live. Greyed shapes are planned modules.</p>
      </>}

      {page === 'calc' && <>
        <header className="appbar"><button className="back" onClick={() => setPage('home')} aria-label="Back"><ArrowLeft size={26} /></button><div><h1>{t1}</h1><span>{t2}</span></div></header>
        <div className="calc">
          <section>
            <form className="fields" onSubmit={e => { e.preventDefault(); run(); }}>
              {FIELDS[kind].map(f => <label key={f.k} className="of"><input type="number" step="any" inputMode="decimal" value={vals[f.k]} placeholder=" " onChange={e => setVals(o => ({ ...o, [f.k]: e.target.value }))} /><span>{f.label}</span></label>)}
              <label className="of wide"><input type="number" step="1" inputMode="numeric" value={vals.N} placeholder=" " onChange={e => setVals(o => ({ ...o, N: e.target.value }))} /><span>Nº of parts</span></label>
              <button type="submit" className="calcbtn">CALCULATE</button>
            </form>
            <p className="hint">{HINTS[kind]}. All values in mm.</p>
            {error && <div className="error" role="alert">{error}</div>}
          </section>
          <section><FittingDiagram kind={kind} /></section>
        </div>

        {res && <section className="planning">
          <h2>Planning</h2>
          <div className="pattern" dangerouslySetInnerHTML={{ __html: pattern }} />
          {res.sets.map(s => <div key={s.n} className="set"><h3>{s.n} divisions</h3>
            <div className="kv"><span>P = {fmt(res.P)}</span><span>A = {fmt(s.A)}</span>{s.vals.map((v, i) => <span key={i}>{i + 1} = {fmt(v)}</span>)}</div></div>)}
          {res.extra.length > 0 && <div className="set"><h3>Lengths (mm)</h3>
            <div className="kv one"><span>Circle perimeter P = {fmt(res.P)}</span>{res.extra.map(e => <span key={e.label}>{e.label} = {fmt(e.value)}</span>)}</div></div>}
          <div className="exports">
            <button onClick={() => download(`fabricai-${kind}.svg`, toSvg(res.drawing), 'image/svg+xml')}><FileImage size={16} /> SVG</button>
            <button onClick={() => download(`fabricai-${kind}.dxf`, toDxf(res.drawing), 'application/dxf')}><Box size={16} /> DXF</button>
            <button onClick={() => download(`fabricai-${kind}.csv`, toCsv(res), 'text/csv')}><ArrowDownToLine size={16} /> CSV</button>
            <button onClick={() => window.print()}><FileText size={16} /> Print / PDF</button>
          </div>
          <div className="savebar"><input value={name} onChange={e => setName(e.target.value)} placeholder="Project name" aria-label="Project name" /><button className="primary" onClick={saveProject}><Save size={16} /> Save</button></div>
          {msg && <p className="ok">{msg}</p>}
          <div className="notice"><ShieldCheck size={20} /><p>{res.note} Results are calculation outputs — verify dimensions and scale in CAD before cutting. DXF is 1:1 in mm; SVG is a scaled preview. Kerf and weld gap are not applied.</p></div>
        </section>}
      </>}

      {page === 'projects' && <>
        <header className="appbar"><div><h1>My projects</h1><span>saved calculations</span></div></header>
        <section className="list">{saved.length === 0 ? <p className="muted">No saved projects yet. Calculate a pattern and press Save.</p> : saved.map(p =>
          <div className="prow" key={p.id}><div className="pico"><FileText size={20} /></div><div className="pinfo"><b>{p.name}</b><small>{TITLES[p.fitting_type].join(' · ')} · {new Date(p.created_at).toLocaleString()}</small></div>
            <button className="ghost" onClick={() => openProject(p)}>Open</button><button className="ghost" onClick={() => removeProject(p)} aria-label="Delete project"><Trash2 size={16} /></button></div>)}</section>
      </>}

      {page === 'ai' && <>
        <header className="appbar"><div><h1>AI sketch assistant</h1><span>sketch to dimensions</span></div></header>
        <section className="list"><p>Upload a hand sketch or drawing. Automatic dimension extraction needs a secure server-side vision function, which is not connected in this build.</p>
          <label className="upload"><Upload size={24} /><b>{fileName || 'Choose a sketch image'}</b><span>PNG, JPG or WEBP</span><input type="file" accept="image/png,image/jpeg,image/webp" onChange={e => setFileName(e.target.files?.[0]?.name || '')} /></label>
          <div className="notice"><ShieldCheck size={20} /><p>Never put an AI provider secret key in frontend code — add a Supabase Edge Function or other server endpoint.</p></div></section>
      </>}

      {page === 'profile' && <>
        <header className="appbar"><div><h1>Profile</h1><span>{supabase ? 'Supabase authentication' : 'local demo mode'}</span></div></header>
        <section className="list"><div className="prow"><div className="avatar">{hello[0]}</div><div className="pinfo"><b>{user?.email || 'Guest'}</b><small>{user ? 'Signed in' : 'Not signed in'}</small></div>
          {user ? <button className="ghost" onClick={logout}><LogOut size={16} /> Sign out</button> : <button className="ghost" onClick={() => setGuest(false)}>Sign in</button>}</div>
          {!supabase && <p className="hint">Demo mode: accounts and projects live in this browser only. Add Supabase keys in <code>.env</code> for real accounts.</p>}</section>
      </>}
    </main>

    {!user && !guest && <div className="auth"><div className="authcard">
      <div className="brand"><div className="brandmark">F</div><div><b>FabricAI</b><small>YOUR FABRICATION WORKSPACE</small></div></div>
      <h2>{authMode === 'login' ? 'Welcome back' : 'Create your workspace'}</h2>
      <p className="muted">{supabase ? 'Sign in to access your private projects.' : 'Demo mode: no server needed. Add Supabase keys for secure accounts.'}</p>
      <label className="of"><input type="email" value={email} placeholder=" " onChange={e => setEmail(e.target.value)} /><span>Email</span></label>
      <label className="of"><input type="password" value={password} placeholder=" " onChange={e => setPassword(e.target.value)} onKeyDown={e => e.key === 'Enter' && authenticate()} /><span>Password</span></label>
      <button className="calcbtn" onClick={authenticate}>{authMode === 'login' ? 'SIGN IN' : 'CREATE ACCOUNT'}</button>
      <button className="link" onClick={() => setAuthMode(authMode === 'login' ? 'signup' : 'login')}>{authMode === 'login' ? 'Create a new account' : 'Already have an account? Sign in'}</button>
      <button className="link" onClick={() => setGuest(true)}>Continue as guest</button>
      {authMsg && <p className="hint">{authMsg}</p>}
    </div></div>}
  </div>;
}
