import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { FileText, Plus, Search, Trash2 } from 'lucide-react';
import api, { errMsg } from '../api';
import { useToast } from '../context/ToastContext';
import { Button, Empty, Modal, PageLoader, Skeleton } from '../components/ui';
import { money, shortDate } from '../utils';

const TABS = [
  { key: '', label: 'All' },
  { key: 'draft', label: 'Draft' },
  { key: 'sent', label: 'Sent' },
  { key: 'accepted', label: 'Accepted' },
  { key: 'rejected', label: 'Rejected' },
];

const STATUS_CLASS = {
  draft: 'badge-read',
  sent: 'badge-new',
  accepted: 'badge-replied',
  rejected: 'badge-spam',
  expired: 'badge-archived',
};

export default function Quotes() {
  const toast = useToast();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const status = params.get('status') || '';
  const [q, setQ] = useState('');
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [delId, setDelId] = useState(null);

  const load = async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/quotes', { params: { status: status || undefined, q: q.trim() || undefined, limit: 50 } });
      setItems(data.items);
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status]);

  const setStatus = (key) => {
    const next = new URLSearchParams(params);
    if (key) next.set('status', key);
    else next.delete('status');
    setParams(next, { replace: true });
  };

  const remove = async () => {
    try {
      await api.delete(`/quotes/${delId}`);
      toast.success('Quote deleted');
      setDelId(null);
      load();
    } catch (e) {
      toast.error(errMsg(e));
    }
  };

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1>Quotations</h1>
          <p className="muted">Prepare quotes from enquiries and send them to customers.</p>
        </div>
        <Button variant="primary" icon={Plus} onClick={() => navigate('/quotes/new')}>New quotation</Button>
      </div>

      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        <div className="list-head" style={{ borderBottom: '1px solid var(--border)' }}>
          <div className="input-wrap search">
            <Search size={16} />
            <input
              placeholder="Search number, client, title…"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && load()}
            />
          </div>
          <div className="tabs">
            {TABS.map((t) => (
              <button key={t.key || 'all'} className={`tab ${status === t.key ? 'active' : ''}`} onClick={() => setStatus(t.key)}>
                {t.label}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div style={{ padding: 20, display: 'grid', gap: 12 }}>
            {[0, 1, 2, 3].map((i) => <Skeleton key={i} h={56} r={12} />)}
          </div>
        ) : items.length === 0 ? (
          <Empty icon={FileText} title="No quotations yet">
            Open an enquiry and click “Create quotation”, or start a blank quote.
            <Button variant="primary" icon={Plus} onClick={() => navigate('/quotes/new')} style={{ marginTop: 16 }}>Create quotation</Button>
          </Empty>
        ) : (
          <ul className="quote-list">
            {items.map((qitem) => (
              <li key={qitem._id} onClick={() => navigate(`/quotes/${qitem._id}`)}>
                <div className="quote-list-main">
                  <div className="row-between">
                    <strong>{qitem.number}</strong>
                    <span className={`badge ${STATUS_CLASS[qitem.status] || 'badge-read'}`}>{qitem.status}</span>
                  </div>
                  <span className="quote-client">{qitem.clientName || qitem.clientEmail || 'No client'}</span>
                  <small className="muted clamp">{qitem.title}</small>
                </div>
                <div className="quote-list-meta">
                  <strong>{money(qitem.total, qitem.currency)}</strong>
                  <small>{shortDate(qitem.createdAt)}</small>
                  <button
                    className="icon-btn sm danger"
                    title="Delete"
                    onClick={(e) => { e.stopPropagation(); setDelId(qitem._id); }}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      <Modal
        open={Boolean(delId)}
        onClose={() => setDelId(null)}
        title="Delete this quotation?"
        footer={
          <>
            <Button onClick={() => setDelId(null)}>Cancel</Button>
            <Button variant="danger" icon={Trash2} onClick={remove}>Delete</Button>
          </>
        }
      >
        This cannot be undone. The related enquiry is not affected.
      </Modal>
    </div>
  );
}
