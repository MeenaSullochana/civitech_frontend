import { useState } from 'react';
import { Eye, EyeOff, Lock, Mail, ShieldCheck, Zap, MailCheck, ArrowRight } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { errMsg } from '../api';
import { Button, Logo } from '../components/ui';

const FEATURES = [
  { icon: MailCheck, title: 'One inbox, zero noise', text: 'Only enquiries from your chosen Gmail land here.' },
  { icon: Zap, title: 'Automatic sync', text: 'New messages are fetched in the background.' },
  { icon: ShieldCheck, title: 'Secure by design', text: 'Credentials are encrypted at rest with AES-256.' },
];

export default function Login() {
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await login(email, password);
    } catch (err) {
      setError(errMsg(err, 'Unable to sign in'));
      setBusy(false);
    }
  };

  return (
    <div className="login">
      <section className="login-hero">
        <div className="hero-glow g1" />
        <div className="hero-glow g2" />
        <Logo size={42} />
        <div className="hero-copy">
          <span className="eyebrow">Enquiry management</span>
          <h1>
            Every customer enquiry,
            <br />
            beautifully organised.
          </h1>
          <p>
            Connect a Gmail address once and LeadMail turns its incoming mail into a clean, searchable enquiry inbox
            for your team.
          </p>
          <ul className="hero-features">
            {FEATURES.map(({ icon: Icon, title, text }) => (
              <li key={title}>
                <span><Icon size={18} /></span>
                <div>
                  <strong>{title}</strong>
                  <small>{text}</small>
                </div>
              </li>
            ))}
          </ul>
        </div>
        <small className="hero-foot">© {new Date().getFullYear()} LeadMail. All rights reserved.</small>
      </section>

      <section className="login-panel">
        <form className="login-card" onSubmit={submit}>
          <div className="only-mobile" style={{ marginBottom: 24 }}><Logo /></div>
          <h2>Welcome back</h2>
          <p className="muted">Sign in to your admin panel to manage enquiries.</p>

          {error && <div className="alert alert-error">{error}</div>}

          <label className="field">
            <span>Email address</span>
            <div className="input-wrap">
              <Mail size={17} />
              <input type="email" autoFocus required placeholder="you@company.com" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="username" />
            </div>
          </label>

          <label className="field">
            <span>Password</span>
            <div className="input-wrap">
              <Lock size={17} />
              <input type={show ? 'text' : 'password'} required placeholder="••••••••" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" />
              <button type="button" className="icon-btn sm" onClick={() => setShow((s) => !s)} aria-label="Toggle password visibility">
                {show ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </label>

          <Button variant="primary" type="submit" loading={busy} className="btn-lg block">
            Sign in {!busy && <ArrowRight size={16} />}
          </Button>
        </form>
      </section>
    </div>
  );
}
