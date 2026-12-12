import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useParams, useSearchParams, Link } from 'react-router-dom';
import {
  Archive, ArchiveRestore, ArrowLeft, Check, MessagesSquare, Inbox, Mail, MailOpen, Paperclip, RefreshCw,
  FileText, Reply, Search, Send, ShieldAlert, Star, StickyNote, Trash2, X, Code2, Copy, Settings as Cog,
} from 'lucide-react';
import api, { errMsg } from '../api';
import { useStats } from '../context/StatsContext';
import { useToast } from '../context/ToastContext';
import { Avatar, Button, Empty, Modal, PageLoader, Skeleton, StatusBadge } from '../components/ui';
import { bytes, fullDate, money, shortDate, syncSummary } from '../utils';

const TABS = [
  { key: 'inbox', label: 'All' },
  { key: 'new', label: 'Unread' },
  { key: 'replied', label: 'Replied' },
  { key: 'starred', label: 'Starred' },
  { key: 'archived', label: 'Archived' },
];

const LIMIT = 20;

function useDebounced(value, ms = 350) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}

/* ---------------------------------- List ---------------------------------- */

function List({ activeId, onOpen, onChanged, reloadKey, patch }) {
  const toast = useToast();
  const { stats, refresh } = useStats();
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') || 'inbox';
  const [search, setSearch] = useState(params.get('q') || '');
  const q = useDebounced(search);

  const [items, setItems] = useState([]);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [moreLoading, setMoreLoading] = useState(false);
  const [selected, setSelected] = useState(new Set());
  const [syncing, setSyncing] = useState(false);
  const [confirmDel, setConfirmDel] = useState(false);

  const query = useCallback(
    (p) => {
      const qs = { page: p, limit: LIMIT };
      if (tab === 'starred') { qs.starred = 'true'; qs.status = 'inbox'; }
      else if (tab === 'spam') { qs.folder = 'spam'; qs.status = 'inbox'; }
      else qs.status = tab;
      if (q.trim()) qs.q = q.trim();
      return api.get('/enquiries', { params: qs });
    },
    [tab, q]
  );

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setSelected(new Set());
    query(1)
      .then(({ data }) => {
        if (!alive) return;
        setItems(data.items);
        setPage(1);
        setPages(data.pages);
        setTotal(data.total);
      })
      .catch((e) => alive && toast.error(errMsg(e)))
      .finally(() => alive && setLoading(false));
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query, reloadKey]);

  // Apply single-row changes coming from the detail pane without reloading.
  useEffect(() => {
    if (!patch) return;
    const { _id, n, keep, ...fields } = patch; // eslint-disable-line no-unused-vars
    const matches = (i) => {
      if (keep) return true;
      if (tab === 'inbox') return i.status !== 'archived';
      if (tab === 'starred') return i.starred && i.status !== 'archived';
      if (tab === 'spam') return i.folder === 'spam' && i.status !== 'archived';
      return i.status === tab;
    };
    setItems((cur) => cur.map((i) => (i._id === _id ? { ...i, ...fields } : i)).filter(matches));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [patch]);

  const loadMore = async () => {
    setMoreLoading(true);
    try {
      const { data } = await query(page + 1);
      setItems((cur) => [...cur, ...data.items.filter((n) => !cur.some((c) => c._id === n._id))]);
      setPage(page + 1);
      setPages(data.pages);
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setMoreLoading(false);
    }
  };

  const setTab = (key) => {
    const next = new URLSearchParams(params);
    if (key === 'inbox') next.delete('tab'); else next.set('tab', key);
    setParams(next, { replace: true });
  };

  const sync = async () => {
    setSyncing(true);
    try {
      const { data } = await api.post('/settings/sync');
      toast.success(syncSummary(data));
      onChanged();
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setSyncing(false);
    }
  };

  const toggle = (id) =>
    setSelected((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id); else n.add(id);
      return n;
    });

  const allSelected = items.length > 0 && selected.size === items.length;

  const bulk = async (action) => {
    try {
      await api.post('/enquiries/bulk', { ids: [...selected], action });
      toast.success(action === 'delete' ? 'Deleted' : 'Updated');
      setConfirmDel(false);
      setSelected(new Set());
      onChanged();
    } catch (e) {
      toast.error(errMsg(e));
    }
  };

  const counts = stats?.counts;
  const tabCount = {
    inbox: counts ? counts.new + counts.read + counts.replied : null,
    new: counts?.new,
    replied: counts?.replied,
    starred: stats?.starred,
    archived: counts?.archived,
  };

  return (
    <div className="list-pane">
      <div className="list-head">
        <div className="row-between">
          <h2>Enquiries</h2>
          <button className="icon-btn" onClick={sync} disabled={syncing} title="Sync from Gmail" aria-label="Sync from Gmail">
            <RefreshCw size={17} className={syncing ? 'spin' : ''} />
          </button>
        </div>
        <div className="input-wrap search">
          <Search size={16} />
          <input placeholder="Search name, email, subject, message…" value={search} onChange={(e) => setSearch(e.target.value)} />
          {search && (
            <button className="icon-btn sm" onClick={() => setSearch('')} aria-label="Clear search"><X size={14} /></button>
          )}
        </div>
        <div className="tabs">
          {(stats?.includeSpam ? [...TABS.slice(0, 4), { key: 'spam', label: 'Spam' }, TABS[4]] : TABS).map((t) => (
            <button key={t.key} className={`tab ${tab === t.key ? 'active' : ''}`} onClick={() => setTab(t.key)}>
              {t.label}
              {tabCount[t.key] > 0 && <em>{tabCount[t.key]}</em>}
            </button>
          ))}
        </div>
      </div>

      {selected.size > 0 && (
        <div className="bulk-bar">
          <label className="check">
            <input type="checkbox" checked={allSelected} onChange={() => setSelected(allSelected ? new Set() : new Set(items.map((i) => i._id)))} />
            <span>{selected.size} selected</span>
          </label>
          <div className="bulk-actions">
            <button className="icon-btn sm" title="Mark as read" onClick={() => bulk('read')}><MailOpen size={16} /></button>
            <button className="icon-btn sm" title="Mark as unread" onClick={() => bulk('unread')}><Mail size={16} /></button>
            <button className="icon-btn sm" title="Archive" onClick={() => bulk('archive')}><Archive size={16} /></button>
            <button className="icon-btn sm danger" title="Delete" onClick={() => setConfirmDel(true)}><Trash2 size={16} /></button>
          </div>
        </div>
      )}

      <div className="list-scroll">
        {loading ? (
          <div className="list-skel">
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="skel-row">
                <Skeleton h={40} w={40} r={20} />
                <div style={{ flex: 1, display: 'grid', gap: 8 }}>
                  <Skeleton h={12} w="45%" />
                  <Skeleton h={12} w="80%" />
                  <Skeleton h={10} w="60%" />
                </div>
              </div>
            ))}
          </div>
        ) : items.length === 0 ? (
          <Empty title={q ? 'No matches found' : 'No enquiries here'}>
            {q
              ? 'Try a different search term or clear the filters.'
              : stats && !stats.configured
              ? 'Connect your Gmail account to start importing enquiries.'
              : 'New emails to your connected Gmail will show up here.'}
            {stats && !stats.configured && (
              <Link to="/settings" className="btn btn-primary" style={{ marginTop: 16 }}><Cog size={16} /> Open settings</Link>
            )}
          </Empty>
        ) : (
          <>
            {items.map((e) => (
              <div
                key={e._id}
                className={`row ${e.status === 'new' ? 'unread' : ''} ${activeId === e._id ? 'active' : ''}`}
                onClick={() => onOpen(e._id)}
              >
                <label className="check row-check" onClick={(ev) => ev.stopPropagation()}>
                  <input type="checkbox" checked={selected.has(e._id)} onChange={() => toggle(e._id)} />
                </label>
                <Avatar name={e.fromName} email={e.fromEmail} size={40} />
                <div className="row-main">
                  <div className="row-between">
                    <strong className="row-name">{e.fromName || e.fromEmail}</strong>
                    <small className="row-date">{shortDate(e.lastActivityAt || e.receivedAt)}</small>
                  </div>
                  <div className="row-subject">{e.subject}</div>
                  <div className="row-snippet">{e.snippet || 'No preview available'}</div>
                  <div className="row-meta">
                    {e.folder === 'spam' && <span className="badge badge-spam"><ShieldAlert size={11} /> Spam</span>}
                    {e.status !== 'read' && <StatusBadge status={e.status} />}
                    {e.attachments?.length > 0 && <Paperclip size={13} />}
                    {e.starred && <Star size={13} className="star-on" />}
                  </div>
                </div>
              </div>
            ))}
            {page < pages && (
              <div className="load-more">
                <Button onClick={loadMore} loading={moreLoading}>Load more ({total - items.length} remaining)</Button>
              </div>
            )}
          </>
        )}
      </div>

      <Modal
        open={confirmDel}
        onClose={() => setConfirmDel(false)}
        title={`Delete ${selected.size} enquir${selected.size === 1 ? 'y' : 'ies'}?`}
        footer={
          <>
            <Button onClick={() => setConfirmDel(false)}>Cancel</Button>
            <Button variant="danger" icon={Trash2} onClick={() => bulk('delete')}>Delete</Button>
          </>
        }
      >
        This removes them from LeadMail only. Your Gmail messages are not touched.
      </Modal>
    </div>
  );
}

/* --------------------------------- Detail --------------------------------- */

function HtmlFrame({ html }) {
  const ref = useRef(null);
  const doc = `<!doctype html><html><head><meta charset="utf-8"><base target="_blank"><style>
    body{margin:0;font:15px/1.65 Inter,system-ui,sans-serif;color:#1f2937;word-wrap:break-word}
    a{color:#4f46e5} blockquote{margin:8px 0;padding-left:12px;border-left:3px solid #e5e7eb;color:#6b7280}
    table{border-collapse:collapse;max-width:100%} td,th{padding:4px 8px;border:1px solid #e5e7eb}
  </style></head><body>${html}</body></html>`;
  const fit = () => {
    const d = ref.current?.contentDocument;
    if (d?.body) ref.current.style.height = `${d.documentElement.scrollHeight + 4}px`;
  };
  return <iframe ref={ref} className="html-frame" title="Email content" sandbox="allow-same-origin allow-popups" srcDoc={doc} onLoad={fit} />;
}

function Detail({ id, onBack, onChanged, onDeleted }) {
  const toast = useToast();
  const [e, setE] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [view, setView] = useState('text');
  const [reply, setReply] = useState('');
  const [sending, setSending] = useState(false);
  const [note, setNote] = useState('');
  const [noteDirty, setNoteDirty] = useState(false);
  const [confirmDel, setConfirmDel] = useState(false);
  const [quotes, setQuotes] = useState([]);
  const replyRef = useRef(null);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setError('');
    setReply('');
    setView('text');
    setQuotes([]);
    api
      .get(`/enquiries/${id}`)
      .then(({ data }) => {
        if (!alive) return;
        setE(data);
        setNote(data.note || '');
        setNoteDirty(false);
        onChanged({ patch: { _id: data._id, status: data.status, keep: true } });
      })
      .catch((err) => alive && setError(errMsg(err)))
      .finally(() => alive && setLoading(false));
    api
      .get('/quotes', { params: { enquiry: id, limit: 10 } })
      .then(({ data }) => alive && setQuotes(data.items || []))
      .catch(() => {});
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const patch = async (body, msg) => {
    try {
      const { data } = await api.patch(`/enquiries/${id}`, body);
      setE(data);
      onChanged({ patch: { _id: data._id, status: data.status, starred: data.starred } });
      if (msg) toast.success(msg);
    } catch (err) {
      toast.error(errMsg(err));
    }
  };

  const send = async () => {
    setSending(true);
    try {
      const { data } = await api.post(`/enquiries/${id}/reply`, { message: reply });
      setE(data);
      setReply('');
      toast.success(`Reply sent to ${data.fromEmail}`);
      onChanged({ patch: { _id: data._id, status: data.status } });
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setSending(false);
    }
  };

  const remove = async () => {
    try {
      await api.delete(`/enquiries/${id}`);
      toast.success('Enquiry deleted');
      setConfirmDel(false);
      onDeleted(id);
    } catch (err) {
      toast.error(errMsg(err));
    }
  };

  if (loading) return <PageLoader label="Opening enquiry…" />;
  if (error || !e) {
    return (
      <div className="detail-empty">
        <Empty title="Couldn’t open this enquiry">{error || 'It may have been deleted.'}</Empty>
      </div>
    );
  }

  const archived = e.status === 'archived';

  return (
    <div className="detail">
      <div className="detail-bar">
        <button className="icon-btn only-narrow" onClick={onBack} aria-label="Back to list"><ArrowLeft size={18} /></button>
        <StatusBadge status={e.status} />
        <span style={{ flex: 1 }} />
        <button className={`icon-btn ${e.starred ? 'on' : ''}`} onClick={() => patch({ starred: !e.starred })} title={e.starred ? 'Remove star' : 'Star'}>
          <Star size={17} className={e.starred ? 'star-on' : ''} />
        </button>
        <button className="icon-btn" onClick={() => patch({ status: 'new' }, 'Marked as unread')} title="Mark as unread"><Mail size={17} /></button>
        <button className="icon-btn" onClick={() => patch({ status: archived ? 'read' : 'archived' }, archived ? 'Restored to inbox' : 'Archived')} title={archived ? 'Restore' : 'Archive'}>
          {archived ? <ArchiveRestore size={17} /> : <Archive size={17} />}
        </button>
        <button className="icon-btn danger" onClick={() => setConfirmDel(true)} title="Delete"><Trash2 size={17} /></button>
      </div>

      <div className="detail-scroll">
        {e.folder === 'spam' && (
          <div className="alert alert-warn">
            <ShieldAlert size={18} />
            <span>Gmail marked this message as <b>spam</b>. Treat links and attachments with caution before replying.</span>
          </div>
        )}
        <h2 className="detail-subject">{e.subject}</h2>

        <div className="sender-card">
          <Avatar name={e.fromName} email={e.fromEmail} size={48} />
          <div className="sender-info">
            <strong>{e.fromName || e.fromEmail}</strong>
            <a href={`mailto:${e.fromEmail}`}>{e.fromEmail}</a>
            <small>{fullDate(e.receivedAt)}</small>
          </div>
          <div className="sender-actions">
            <button className="btn btn-secondary btn-sm" onClick={() => { navigator.clipboard?.writeText(e.fromEmail); toast.info('Email copied'); }}>
              <Copy size={14} /> Copy email
            </button>
            <button className="btn btn-secondary btn-sm" onClick={() => replyRef.current?.focus()}>
              <Reply size={14} /> Reply
            </button>
            <Link className="btn btn-primary btn-sm" to={`/quotes/new?enquiry=${e._id}`}>
              <FileText size={14} /> Create quotation
            </Link>
          </div>
        </div>

        <div className="message card-flat">
          {e.html && (
            <div className="seg">
              <button className={view === 'text' ? 'active' : ''} onClick={() => setView('text')}><FileText size={13} /> Plain</button>
              <button className={view === 'html' ? 'active' : ''} onClick={() => setView('html')}><Code2 size={13} /> Formatted</button>
            </div>
          )}
          {view === 'html' && e.html ? (
            <HtmlFrame html={e.html} />
          ) : (
            <div className="message-text">{e.text || <em className="muted">This email has no text content.</em>}</div>
          )}
        </div>

        {e.attachments?.length > 0 && (
          <div className="attachments">
            <h4><Paperclip size={14} /> {e.attachments.length} attachment{e.attachments.length > 1 ? 's' : ''}</h4>
            <div className="attach-list">
              {e.attachments.map((a, i) => (
                <span key={i} className="attach"><FileText size={14} />{a.filename}<small>{bytes(a.size)}</small></span>
              ))}
            </div>
            <small className="muted">Attachments stay in Gmail — open the original message there to download them.</small>
          </div>
        )}

        {e.replies?.length > 0 && (
          <div className="thread">
            <h4><MessagesSquare size={14} /> Conversation · {e.replies.length} {e.replies.length === 1 ? 'message' : 'messages'}</h4>
            {e.replies.map((r) =>
              r.direction === 'in' ? (
                <div key={r._id} className="msg-in">
                  <Avatar name={r.fromName || e.fromName} email={r.fromEmail || e.fromEmail} size={34} />
                  <div className="msg-in-bubble">
                    <div className="row-between"><strong>{r.fromName || e.fromName || r.fromEmail}</strong><small>{fullDate(r.sentAt)}</small></div>
                    <p>{r.text || <em className="muted">(no text)</em>}</p>
                    {r.attachments?.length > 0 && (
                      <div className="attach-list">
                        {r.attachments.map((a, i) => (
                          <span key={i} className="attach"><Paperclip size={13} />{a.filename}<small>{bytes(a.size)}</small></span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                <div key={r._id} className="reply-bubble">
                  <div className="row-between"><strong>{r.sentBy || 'You'}</strong><small>{fullDate(r.sentAt)}</small></div>
                  <p>{r.text}</p>
                </div>
              )
            )}
          </div>
        )}

        {quotes.length > 0 && (
          <div className="card-flat">
            <div className="composer-head"><FileText size={16} /> Quotations for this enquiry</div>
            <ul className="quote-mini">
              {quotes.map((q) => (
                <li key={q._id}>
                  <Link to={`/quotes/${q._id}/view`}>
                    <strong>{q.number}</strong>
                    <span className={`badge badge-${q.status === 'sent' ? 'new' : q.status === 'accepted' ? 'replied' : 'read'}`}>{q.status}</span>
                  </Link>
                  <em>{money(q.total, q.currency)}</em>
                  <Link className="btn btn-secondary btn-sm" to={`/quotes/${q._id}`}>Edit</Link>
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="composer card-flat">
          <div className="composer-head"><Reply size={16} /> Reply to <b>{e.fromName || e.fromEmail}</b></div>
          <textarea
            ref={replyRef}
            rows={5}
            placeholder={`Write your reply — it will be sent from your connected Gmail.`}
            value={reply}
            onChange={(ev) => setReply(ev.target.value)}
            onKeyDown={(ev) => { if ((ev.ctrlKey || ev.metaKey) && ev.key === 'Enter' && reply.trim()) send(); }}
          />
          <div className="composer-foot">
            <small className="muted">Ctrl + Enter to send</small>
            <Button variant="primary" icon={Send} loading={sending} disabled={!reply.trim()} onClick={send}>Send reply</Button>
          </div>
        </div>

        <div className="note card-flat">
          <div className="composer-head"><StickyNote size={16} /> Internal note <small className="muted">(only visible to you)</small></div>
          <textarea
            rows={3}
            placeholder="Add context, follow-up reminders, lead details…"
            value={note}
            onChange={(ev) => { setNote(ev.target.value); setNoteDirty(true); }}
          />
          <div className="composer-foot">
            <span />
            <Button icon={Check} disabled={!noteDirty} onClick={() => patch({ note }, 'Note saved').then(() => setNoteDirty(false))}>Save note</Button>
          </div>
        </div>
      </div>

      <Modal
        open={confirmDel}
        onClose={() => setConfirmDel(false)}
        title="Delete this enquiry?"
        footer={
          <>
            <Button onClick={() => setConfirmDel(false)}>Cancel</Button>
            <Button variant="danger" icon={Trash2} onClick={remove}>Delete</Button>
          </>
        }
      >
        It will be removed from LeadMail. The original email stays in your Gmail, and may be re-imported if you run a full re-sync.
      </Modal>
    </div>
  );
}

/* ---------------------------------- Page ---------------------------------- */

export default function Enquiries() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { refresh } = useStats();
  const [reloadKey, setReloadKey] = useState(0);
  const [patch, setPatch] = useState(null);

  const search = params.toString() ? `?${params.toString()}` : '';
  const open = (eid) => navigate(`/enquiries/${eid}${search}`);
  const back = () => navigate(`/enquiries${search}`);

  // `patch` updates one row in place (no list flicker); without it the list reloads.
  const onChanged = ({ patch: p } = {}) => {
    refresh();
    if (p) setPatch({ ...p, n: Date.now() });
    else setReloadKey((k) => k + 1);
  };

  return (
    <div className={`split ${id ? 'has-detail' : ''}`}>
      <List activeId={id} onOpen={open} onChanged={onChanged} reloadKey={reloadKey} patch={patch} />
      <section className="detail-pane">
        {id ? (
          <Detail
            key={id}
            id={id}
            onBack={back}
            onChanged={onChanged}
            onDeleted={() => { refresh(); setReloadKey((k) => k + 1); back(); }}
          />
        ) : (
          <div className="detail-empty">
            <Empty icon={Inbox} title="Select an enquiry">Choose a message from the list to read it and reply.</Empty>
          </div>
        )}
      </section>
    </div>
  );
}
