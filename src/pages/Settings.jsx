import { useEffect, useState } from 'react';
import {
  AtSign, Building2, CheckCircle2, ExternalLink, Eye, EyeOff, KeyRound, Lock, PlugZap, RefreshCw, Save, ShieldCheck,
  SlidersHorizontal, User, XCircle, Clock, RotateCcw,
} from 'lucide-react';
import api, { errMsg } from '../api';
import { useAuth } from '../context/AuthContext';
import { useStats } from '../context/StatsContext';
import { useToast } from '../context/ToastContext';
import { Button, Modal, PageLoader } from '../components/ui';
import { ago, syncSummary } from '../utils';

const AI_PRESETS = ['ChatGPT', 'OpenAI', 'Grok', 'Gemini', 'Claude', 'Anthropic', 'Copilot', 'Perplexity', 'Midjourney', 'Cursor'];

function Section({ icon: Icon, title, desc, children, aside }) {
  return (
    <section className="card settings-card">
      <div className="settings-head">
        <div className="settings-icon"><Icon size={20} /></div>
        <div>
          <h3>{title}</h3>
          <p className="muted">{desc}</p>
        </div>
        {aside}
      </div>
      {children}
    </section>
  );
}

function Toggle({ checked, onChange, label, hint }) {
  return (
    <label className="toggle-row">
      <div>
        <strong>{label}</strong>
        {hint && <small>{hint}</small>}
      </div>
      <span className={`switch ${checked ? 'on' : ''}`}>
        <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
        <i />
      </span>
    </label>
  );
}

export default function Settings() {
  const toast = useToast();
  const { admin, setAdmin } = useAuth();
  const { refresh } = useStats();

  const [s, setS] = useState(null);
  const [email, setEmail] = useState('');
  const [pass, setPass] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState(null);
  const [savingMail, setSavingMail] = useState(false);

  const [autoSync, setAutoSync] = useState(true);
  const [includeSpam, setIncludeSpam] = useState(false);
  const [interval, setIntervalMin] = useState(2);
  const [importDays, setImportDays] = useState(30);
  const [keywords, setKeywords] = useState('');
  const [blocked, setBlocked] = useState('');
  const [exclude, setExclude] = useState('');
  const [savingSync, setSavingSync] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [confirmFull, setConfirmFull] = useState(false);

  const [company, setCompany] = useState({
    companyName: '', companyEmail: '', companyPhone: '', companyAddress: '', companyGstin: '', companyWebsite: '',
    companyLogo: '', defaultTaxPercent: 18, defaultTaxLabel: 'GST', defaultCurrency: 'INR', defaultTerms: '', quoteIntro: '',
  });
  const [savingCompany, setSavingCompany] = useState(false);

  const [name, setName] = useState(admin?.name || '');
  const [cur, setCur] = useState('');
  const [next, setNext] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPw, setSavingPw] = useState(false);

  const hydrate = (d) => {
    setS(d);
    setEmail(d.enquiryEmail);
    setAutoSync(d.autoSync);
    setIncludeSpam(Boolean(d.includeSpam));
    setIntervalMin(d.syncIntervalMin);
    setImportDays(d.importDays);
    setKeywords((d.subjectKeywords || []).join(', '));
    setBlocked((d.blockedSenders || []).join(', '));
    setExclude((d.excludeKeywords || []).join(', '));
    setCompany({
      companyName: d.companyName || '',
      companyEmail: d.companyEmail || '',
      companyPhone: d.companyPhone || '',
      companyAddress: d.companyAddress || '',
      companyGstin: d.companyGstin || '',
      companyWebsite: d.companyWebsite || '',
      companyLogo: d.companyLogo || '',
      defaultTaxPercent: d.defaultTaxPercent ?? 18,
      defaultTaxLabel: d.defaultTaxLabel || 'GST',
      defaultCurrency: d.defaultCurrency || 'INR',
      defaultTerms: d.defaultTerms || '',
      quoteIntro: d.quoteIntro || '',
    });
  };

  const setCo = (key, value) => setCompany((c) => ({ ...c, [key]: value }));

  const excludeList = exclude.split(',').map((x) => x.trim()).filter(Boolean);
  const toggleExclude = (word) => {
    const has = excludeList.some((x) => x.toLowerCase() === word.toLowerCase());
    const next = has ? excludeList.filter((x) => x.toLowerCase() !== word.toLowerCase()) : [...excludeList, word];
    setExclude(next.join(', '));
  };

  useEffect(() => {
    api.get('/settings').then(({ data }) => hydrate(data)).catch((e) => toast.error(errMsg(e)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!s) return <PageLoader label="Loading settings…" />;

  const mailDirty = email.trim().toLowerCase() !== s.enquiryEmail || pass.length > 0;
  const mailChangeWarn = s.enquiryEmail && email.trim().toLowerCase() !== s.enquiryEmail;

  const test = async () => {
    setTesting(true);
    setTestResult(null);
    try {
      const { data } = await api.post('/settings/test', { enquiryEmail: email, appPassword: pass || undefined });
      setTestResult({ ok: true, message: data.message });
    } catch (e) {
      setTestResult({ ok: false, message: errMsg(e) });
    } finally {
      setTesting(false);
    }
  };

  const saveMail = async (e) => {
    e.preventDefault();
    setSavingMail(true);
    try {
      const { data } = await api.put('/settings', { enquiryEmail: email, appPassword: pass || undefined });
      hydrate(data);
      setPass('');
      toast.success('Enquiry email saved. Fetching enquiries…');
      refresh();
      api.post('/settings/sync')
        .then(({ data: r }) => {
          toast.success(r.imported ? `${r.imported} enquiries imported` : 'Connected — no matching emails yet');
          return Promise.all([api.get('/settings').then((x) => hydrate(x.data)), refresh()]);
        })
        .catch((err) => { toast.error(errMsg(err)); refresh(); api.get('/settings').then((x) => hydrate(x.data)); });
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setSavingMail(false);
    }
  };

  const saveSync = async (e) => {
    e.preventDefault();
    setSavingSync(true);
    try {
      const { data } = await api.put('/settings', {
        autoSync, includeSpam, syncIntervalMin: interval, importDays, subjectKeywords: keywords, excludeKeywords: exclude, blockedSenders: blocked,
      });
      hydrate(data);
      refresh();
      if (data.filtersChanged) {
        toast.success(`Filters saved${data.removed ? ` — ${data.removed} non-matching enquiries removed` : ''}. Re-scanning Gmail…`);
        await syncNow(false);
      } else {
        toast.success('Sync preferences saved');
      }
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setSavingSync(false);
    }
  };

  const syncNow = async (full = false) => {
    setSyncing(true);
    setConfirmFull(false);
    try {
      const { data } = await api.post('/settings/sync', { full });
      toast.success(syncSummary(data));
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      const { data } = await api.get('/settings');
      hydrate(data);
      refresh();
      setSyncing(false);
    }
  };

  const saveProfile = async (e) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const { data } = await api.put('/auth/profile', { name });
      setAdmin(data.admin);
      toast.success('Profile updated');
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setSavingProfile(false);
    }
  };

  const savePw = async (e) => {
    e.preventDefault();
    setSavingPw(true);
    try {
      await api.put('/auth/password', { currentPassword: cur, newPassword: next });
      setCur(''); setNext('');
      toast.success('Password changed');
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setSavingPw(false);
    }
  };

  const statusTone = s.lastSyncStatus === 'success' ? 'ok' : s.lastSyncStatus === 'error' ? 'bad' : 'idle';

  return (
    <div className="page narrow">
      <div className="page-head">
        <div>
          <h1>Settings</h1>
          <p className="muted">Choose which Gmail address feeds your enquiry inbox and how it syncs.</p>
        </div>
      </div>

      <Section
        icon={AtSign}
        title="Enquiry email"
        desc="Only emails that arrive in this Gmail account are imported as enquiries."
        aside={s.enquiryEmail && s.hasPassword && <span className="chip chip-ok"><CheckCircle2 size={13} /> Connected</span>}
      >
        <form onSubmit={saveMail}>
          <div className="form-grid">
            <label className="field">
              <span>Gmail address</span>
              <div className="input-wrap">
                <AtSign size={17} />
                <input type="email" required placeholder="enquiries@gmail.com" value={email} onChange={(e) => { setEmail(e.target.value); setTestResult(null); }} />
              </div>
            </label>
            <label className="field">
              <span>Google App Password</span>
              <div className="input-wrap">
                <KeyRound size={17} />
                <input
                  type={showPass ? 'text' : 'password'}
                  placeholder={s.hasPassword ? '•••• •••• •••• •••• saved' : 'xxxx xxxx xxxx xxxx'}
                  value={pass}
                  required={!s.hasPassword}
                  onChange={(e) => { setPass(e.target.value); setTestResult(null); }}
                  autoComplete="new-password"
                />
                <button type="button" className="icon-btn sm" onClick={() => setShowPass((v) => !v)} aria-label="Toggle visibility">
                  {showPass ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
              {s.hasPassword && <small className="hint">A password is already saved — leave blank to keep it.</small>}
            </label>
          </div>

          {mailChangeWarn && (
            <div className="alert alert-warn">
              Switching to a different Gmail starts a fresh import. Enquiries from <b>{s.enquiryEmail}</b> are kept in the database but hidden while another inbox is connected.
            </div>
          )}

          {testResult && (
            <div className={`alert ${testResult.ok ? 'alert-ok' : 'alert-error'}`}>
              {testResult.ok ? <CheckCircle2 size={16} /> : <XCircle size={16} />} {testResult.message}
            </div>
          )}

          <div className="form-actions">
            <Button type="button" icon={PlugZap} loading={testing} onClick={test} disabled={!email || (!pass && !s.hasPassword)}>Test connection</Button>
            <Button type="submit" variant="primary" icon={Save} loading={savingMail} disabled={!mailDirty}>Save & fetch enquiries</Button>
          </div>
        </form>

        <details className="guide">
          <summary><ShieldCheck size={16} /> How do I get an App Password?</summary>
          <ol>
            <li>Turn on <b>2-Step Verification</b> for the Gmail account in your Google Account security settings.</li>
            <li>Open <a href="https://myaccount.google.com/apppasswords" target="_blank" rel="noreferrer">myaccount.google.com/apppasswords <ExternalLink size={12} /></a> and create a password named “LeadMail”.</li>
            <li>Copy the 16-character code and paste it above (spaces are fine).</li>
            <li>Make sure <b>IMAP</b> is enabled: Gmail → Settings → Forwarding and POP/IMAP → Enable IMAP.</li>
          </ol>
          <p className="muted small">Your password is encrypted (AES-256-GCM) before it is stored and is never sent back to the browser.</p>
        </details>
      </Section>

      <Section
        icon={SlidersHorizontal}
        title="Sync & filters"
        desc="Control how often mail is fetched and which messages become enquiries."
        aside={
          <span className={`chip chip-${statusTone}`}>
            <i className={`dot ${statusTone}`} />
            {s.lastSyncStatus === 'success' ? 'Healthy' : s.lastSyncStatus === 'error' ? 'Failed' : 'Not synced'}
          </span>
        }
      >
        <div className="sync-status">
          <div>
            <Clock size={15} />
            <span>Last sync <b>{ago(s.lastSyncAt)}</b>{s.lastSyncStatus === 'success' && <> · {s.lastSyncImported} imported</>}</span>
          </div>
          <div className="sync-btns">
            <Button icon={RefreshCw} loading={syncing} onClick={() => syncNow(false)} disabled={!s.hasPassword}>Sync now</Button>
            <Button icon={RotateCcw} onClick={() => setConfirmFull(true)} disabled={!s.hasPassword || syncing}>Full re-sync</Button>
          </div>
        </div>
        {s.lastSyncStatus === 'error' && s.lastSyncError && <div className="alert alert-error">{s.lastSyncError}</div>}

        <form onSubmit={saveSync}>
          <Toggle checked={autoSync} onChange={setAutoSync} label="Automatic sync" hint="Check Gmail for new enquiries in the background." />
          <Toggle
            checked={includeSpam}
            onChange={setIncludeSpam}
            label="Also import from the Spam folder"
            hint="Gmail sometimes files real enquiries as spam. They are imported with a “Spam” label — be careful with links and attachments."
          />
          <div className="form-grid">
            <label className="field">
              <span>Check every (minutes)</span>
              <div className="input-wrap">
                <input type="number" min={1} max={1440} value={interval} onChange={(e) => setIntervalMin(e.target.value)} disabled={!autoSync} />
              </div>
            </label>
            <label className="field">
              <span>First import window (days)</span>
              <div className="input-wrap">
                <input type="number" min={1} max={3650} value={importDays} onChange={(e) => setImportDays(e.target.value)} />
              </div>
              <small className="hint">How far back to look the first time. Applies to the next full sync.</small>
            </label>
          </div>
          <label className="field">
            <span>Only import emails containing <small className="muted">(optional, comma separated — checks subject and full message)</small></span>
            <div className="input-wrap"><input placeholder="app development, quote, website" value={keywords} onChange={(e) => setKeywords(e.target.value)} /></div>
          </label>
          <label className="field">
            <span>Block emails containing <small className="muted">(optional — skips any email whose subject, message or sender has these words)</small></span>
            <div className="input-wrap"><input placeholder="chatgpt, openai, grok, newsletter" value={exclude} onChange={(e) => setExclude(e.target.value)} /></div>
            <div className="chip-row" onClick={(e) => e.preventDefault()}>
              <small className="muted">Quick add:</small>
              {AI_PRESETS.map((w) => {
                const on = excludeList.some((x) => x.toLowerCase() === w.toLowerCase());
                return (
                  <button type="button" key={w} className={`pill ${on ? 'on' : ''}`} onClick={() => toggleExclude(w)}>
                    {on ? '✓ ' : '+ '}{w}
                  </button>
                );
              })}
            </div>
          </label>
          <label className="field">
            <span>Ignore senders <small className="muted">(optional — addresses or domains)</small></span>
            <div className="input-wrap"><input placeholder="newsletter@shop.com, spam-domain.com" value={blocked} onChange={(e) => setBlocked(e.target.value)} /></div>
          </label>
          <div className="form-actions">
            <Button type="submit" variant="primary" icon={Save} loading={savingSync}>Save preferences</Button>
          </div>
        </form>
      </Section>

      <Section
        icon={Building2}
        title="Company profile"
        desc="Shown on every quotation you create. Fill this in once."
      >
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            setSavingCompany(true);
            try {
              const { data } = await api.put('/settings', company);
              hydrate(data);
              toast.success('Company profile saved');
            } catch (err) {
              toast.error(errMsg(err));
            } finally {
              setSavingCompany(false);
            }
          }}
        >
          <div className="form-grid">
            <label className="field"><span>Company name</span><div className="input-wrap"><input value={company.companyName} onChange={(e) => setCo('companyName', e.target.value)} placeholder="Civitech India Pvt Ltd" /></div></label>
            <label className="field"><span>Company email</span><div className="input-wrap"><input value={company.companyEmail} onChange={(e) => setCo('companyEmail', e.target.value)} placeholder="civitechin@gmail.com" /></div></label>
            <label className="field"><span>Phone</span><div className="input-wrap"><input value={company.companyPhone} onChange={(e) => setCo('companyPhone', e.target.value)} placeholder="+91 9840098890 / 8056013267" /></div></label>
            <label className="field"><span>GSTIN</span><div className="input-wrap"><input value={company.companyGstin} onChange={(e) => setCo('companyGstin', e.target.value)} /></div></label>
            <label className="field"><span>Website</span><div className="input-wrap"><input value={company.companyWebsite} onChange={(e) => setCo('companyWebsite', e.target.value)} placeholder="https://www.civitechindia.net/" /></div></label>
            <label className="field"><span>Logo URL</span><div className="input-wrap"><input value={company.companyLogo} onChange={(e) => setCo('companyLogo', e.target.value)} placeholder="https://www.civitechindia.net/img/logo.jpg" /></div></label>
            <label className="field"><span>Default currency</span><div className="input-wrap"><input value={company.defaultCurrency} onChange={(e) => setCo('defaultCurrency', e.target.value.toUpperCase())} /></div></label>
            <label className="field"><span>Default tax %</span><div className="input-wrap"><input type="number" min={0} max={100} value={company.defaultTaxPercent} onChange={(e) => setCo('defaultTaxPercent', e.target.value)} /></div></label>
            <label className="field"><span>Tax label</span><div className="input-wrap"><input value={company.defaultTaxLabel} onChange={(e) => setCo('defaultTaxLabel', e.target.value)} /></div></label>
          </div>
          {company.companyLogo && (
            <div className="company-logo-preview">
              <img src={company.companyLogo} alt="Company logo preview" />
            </div>
          )}
          <label className="field"><span>Address</span><textarea rows={2} value={company.companyAddress} onChange={(e) => setCo('companyAddress', e.target.value)} placeholder="#7, Inner Circular Road, Near JJ Indoor Stadium, Kilpauk Garden, Chennai - 600 010." /></label>
          <div className="form-actions" style={{ marginTop: 0, marginBottom: 12 }}>
            <Button
              type="button"
              onClick={() => setCompany((c) => ({
                ...c,
                companyName: 'Civitech India Pvt Ltd',
                companyEmail: 'civitechin@gmail.com',
                companyPhone: '+91 9840098890 / 8056013267 | Ph: 044-2660 2359',
                companyAddress: '#7, Inner Circular Road, Near JJ Indoor Stadium, Kilpauk Garden, Chennai - 600 010.',
                companyWebsite: 'https://www.civitechindia.net/',
                companyLogo: 'https://www.civitechindia.net/img/logo.jpg',
              }))}
            >
              Fill from civitechindia.net
            </Button>
          </div>
          <label className="field"><span>Default quote introduction</span><textarea rows={2} value={company.quoteIntro} onChange={(e) => setCo('quoteIntro', e.target.value)} /></label>
          <label className="field"><span>Default terms & conditions</span><textarea rows={4} value={company.defaultTerms} onChange={(e) => setCo('defaultTerms', e.target.value)} /></label>
          <div className="form-actions">
            <Button type="submit" variant="primary" icon={Save} loading={savingCompany}>Save company profile</Button>
          </div>
        </form>
      </Section>

      <div className="grid-2">
        <Section icon={User} title="Profile" desc="How you appear in the admin panel.">
          <form onSubmit={saveProfile}>
            <label className="field">
              <span>Display name</span>
              <div className="input-wrap"><input value={name} onChange={(e) => setName(e.target.value)} required /></div>
            </label>
            <label className="field">
              <span>Login email</span>
              <div className="input-wrap"><input value={admin?.email || ''} disabled /></div>
            </label>
            <div className="form-actions"><Button type="submit" icon={Save} loading={savingProfile} disabled={!name.trim() || name === admin?.name}>Save</Button></div>
          </form>
        </Section>

        <Section icon={Lock} title="Password" desc="Use at least 8 characters.">
          <form onSubmit={savePw}>
            <label className="field">
              <span>Current password</span>
              <div className="input-wrap"><input type="password" value={cur} onChange={(e) => setCur(e.target.value)} required autoComplete="current-password" /></div>
            </label>
            <label className="field">
              <span>New password</span>
              <div className="input-wrap"><input type="password" minLength={8} value={next} onChange={(e) => setNext(e.target.value)} required autoComplete="new-password" /></div>
            </label>
            <div className="form-actions"><Button type="submit" icon={Save} loading={savingPw} disabled={!cur || next.length < 8}>Update password</Button></div>
          </form>
        </Section>
      </div>

      <Modal
        open={confirmFull}
        onClose={() => setConfirmFull(false)}
        title="Run a full re-sync?"
        footer={
          <>
            <Button onClick={() => setConfirmFull(false)}>Cancel</Button>
            <Button variant="primary" icon={RotateCcw} onClick={() => syncNow(true)}>Re-sync</Button>
          </>
        }
      >
        LeadMail will scan the last {s.importDays} days of the mailbox again. Existing enquiries are never duplicated, but ones you deleted will come back.
      </Modal>
    </div>
  );
}
