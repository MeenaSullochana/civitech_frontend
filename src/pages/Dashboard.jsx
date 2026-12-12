import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { format } from 'date-fns';
import { Inbox, MailPlus, Reply, TrendingUp, RefreshCw, Star, ArrowRight, PlugZap } from 'lucide-react';
import api, { errMsg } from '../api';
import { useAuth } from '../context/AuthContext';
import { useStats } from '../context/StatsContext';
import { useToast } from '../context/ToastContext';
import { Avatar, Button, Empty, Skeleton, StatusBadge } from '../components/ui';
import { ago, shortDate, syncSummary } from '../utils';

function StatCard({ icon: Icon, label, value, hint, tone }) {
  return (
    <div className={`card stat tone-${tone}`}>
      <div className="stat-icon"><Icon size={20} /></div>
      <div>
        <span className="stat-label">{label}</span>
        <strong className="stat-value">{value}</strong>
        <small className="stat-hint">{hint}</small>
      </div>
    </div>
  );
}

function AreaChart({ data }) {
  const W = 720;
  const H = 220;
  const pad = { l: 28, r: 12, t: 16, b: 28 };
  const max = Math.max(4, ...data.map((d) => d.count));
  const x = (i) => pad.l + (i * (W - pad.l - pad.r)) / (data.length - 1);
  const y = (v) => pad.t + (1 - v / max) * (H - pad.t - pad.b);
  const pts = data.map((d, i) => [x(i), y(d.count)]);
  const clampY = (v) => Math.min(H - pad.b, Math.max(pad.t, v));

  // smooth line (catmull-rom -> bezier)
  const line = pts.reduce((acc, p, i, a) => {
    if (i === 0) return `M${p[0]},${p[1]}`;
    const p0 = a[i - 2] || a[i - 1];
    const p1 = a[i - 1];
    const p3 = a[i + 1] || p;
    const c1 = [p1[0] + (p[0] - p0[0]) / 6, clampY(p1[1] + (p[1] - p0[1]) / 6)];
    const c2 = [p[0] - (p3[0] - p1[0]) / 6, clampY(p[1] - (p3[1] - p1[1]) / 6)];
    return `${acc} C${c1[0]},${c1[1]} ${c2[0]},${c2[1]} ${p[0]},${p[1]}`;
  }, '');
  const area = `${line} L${x(data.length - 1)},${H - pad.b} L${x(0)},${H - pad.b} Z`;
  const ticks = [0, 0.5, 1].map((t) => Math.round(max * t));
  const [hover, setHover] = useState(null);

  return (
    <div className="chart">
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" onMouseLeave={() => setHover(null)}>
        <defs>
          <linearGradient id="areaFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="var(--primary)" stopOpacity="0.28" />
            <stop offset="1" stopColor="var(--primary)" stopOpacity="0" />
          </linearGradient>
        </defs>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={pad.l} x2={W - pad.r} y1={y(t)} y2={y(t)} className="grid-line" />
            <text x={pad.l - 8} y={y(t) + 4} textAnchor="end" className="axis">{t}</text>
          </g>
        ))}
        <path d={area} fill="url(#areaFill)" />
        <path d={line} fill="none" stroke="var(--primary)" strokeWidth="2.5" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
        {data.map((d, i) => (
          <g key={d.date}>
            {(i % 2 === 0 || i === data.length - 1) && (
              <text x={x(i)} y={H - 8} textAnchor="middle" className="axis">{format(new Date(`${d.date}T00:00:00`), 'MMM d')}</text>
            )}
            <rect x={x(i) - 18} y={0} width={36} height={H} fill="transparent" onMouseEnter={() => setHover(i)} />
          </g>
        ))}
        {hover !== null && (
          <g>
            <line x1={x(hover)} x2={x(hover)} y1={pad.t} y2={H - pad.b} className="hover-line" />
            <circle cx={x(hover)} cy={y(data[hover].count)} r="5" className="hover-dot" />
          </g>
        )}
      </svg>
      {hover !== null && (
        <div className="chart-tip" style={{ left: `${(x(hover) / W) * 100}%` }}>
          <strong>{data[hover].count}</strong> {data[hover].count === 1 ? 'enquiry' : 'enquiries'}
          <small>{format(new Date(`${data[hover].date}T00:00:00`), 'EEE, MMM d')}</small>
        </div>
      )}
    </div>
  );
}

export default function Dashboard() {
  const { admin } = useAuth();
  const { stats, refresh } = useStats();
  const toast = useToast();
  const navigate = useNavigate();
  const [syncing, setSyncing] = useState(false);

  const sync = async () => {
    setSyncing(true);
    try {
      const { data } = await api.post('/settings/sync');
      toast.success(syncSummary(data));
      await refresh();
    } catch (e) {
      toast.error(errMsg(e));
      refresh();
    } finally {
      setSyncing(false);
    }
  };

  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';

  if (!stats) {
    return (
      <div className="page">
        <Skeleton h={34} w={280} />
        <div className="grid-4" style={{ marginTop: 24 }}>
          {[0, 1, 2, 3].map((i) => <Skeleton key={i} h={110} r={16} />)}
        </div>
        <Skeleton h={300} r={16} style={{ marginTop: 20 }} />
      </div>
    );
  }

  const first = admin?.name?.split(' ')[0] || 'there';
  const weekTotal = stats.series.slice(-7).reduce((a, b) => a + b.count, 0);

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1>{greeting}, {first} 👋</h1>
          <p className="muted">
            {stats.configured
              ? <>Here's what's happening in <b>{stats.enquiryEmail}</b>.</>
              : 'Connect a Gmail address to start receiving enquiries.'}
          </p>
        </div>
        {stats.configured && (
          <Button variant="primary" icon={RefreshCw} loading={syncing} onClick={sync}>Sync now</Button>
        )}
      </div>

      {!stats.configured && (
        <div className="card onboarding">
          <div className="onboarding-icon"><PlugZap size={26} /></div>
          <div>
            <h3>Connect your enquiry inbox</h3>
            <p>
              Add the Gmail address that receives your customer enquiries together with a Google App Password.
              LeadMail will pull in only the mail arriving in that account.
            </p>
          </div>
          <Button variant="primary" onClick={() => navigate('/settings')}>Set up Gmail <ArrowRight size={16} /></Button>
        </div>
      )}

      {stats.lastSyncStatus === 'error' && (
        <div className="alert alert-error">
          The last sync failed. <Link to="/settings">Check your Gmail settings</Link>.
        </div>
      )}

      <div className="grid-4">
        <StatCard icon={Inbox} tone="indigo" label="Total enquiries" value={stats.total} hint={`${weekTotal} in the last 7 days`} />
        <StatCard icon={MailPlus} tone="amber" label="Unread" value={stats.counts.new} hint="Awaiting your attention" />
        <StatCard icon={Reply} tone="green" label="Replied" value={stats.counts.replied} hint={`${stats.starred} starred`} />
        <StatCard icon={TrendingUp} tone="violet" label="Response rate" value={`${stats.responseRate}%`} hint="Enquiries answered" />
      </div>

      <div className="grid-main">
        <div className="card">
          <div className="card-head">
            <div>
              <h3>Enquiry volume</h3>
              <small className="muted">Last 14 days</small>
            </div>
            <span className="chip">{stats.series.reduce((a, b) => a + b.count, 0)} total</span>
          </div>
          <AreaChart data={stats.series} />
        </div>

        <div className="card">
          <div className="card-head"><h3>Top senders</h3></div>
          {stats.topSenders.length === 0 ? (
            <p className="muted small">No senders yet.</p>
          ) : (
            <ul className="sender-list">
              {stats.topSenders.map((s) => (
                <li key={s.email}>
                  <Avatar name={s.name} email={s.email} size={36} />
                  <div>
                    <strong>{s.name || s.email}</strong>
                    <small>{s.name ? s.email : `Last ${ago(s.last)}`}</small>
                  </div>
                  <span className="chip">{s.count}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <div className="card">
        <div className="card-head">
          <h3>Recent enquiries</h3>
          <Link to="/enquiries" className="link">View all <ArrowRight size={14} /></Link>
        </div>
        {stats.recent.length === 0 ? (
          <Empty title="No enquiries yet">
            {stats.configured ? 'Send a test email to your connected Gmail and press “Sync now”.' : 'Connect Gmail to start importing.'}
          </Empty>
        ) : (
          <ul className="recent-list">
            {stats.recent.map((e) => (
              <li key={e._id} onClick={() => navigate(`/enquiries/${e._id}`)} className={e.status === 'new' ? 'unread' : ''}>
                <Avatar name={e.fromName} email={e.fromEmail} size={40} />
                <div className="recent-main">
                  <div className="row-between">
                    <strong>{e.fromName || e.fromEmail}</strong>
                    <small>{shortDate(e.lastActivityAt || e.receivedAt)}</small>
                  </div>
                  <span className="recent-subject">{e.starred && <Star size={12} className="star-on" />} {e.subject}</span>
                  <small className="muted clamp">{e.snippet}</small>
                </div>
                <StatusBadge status={e.status} />
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
