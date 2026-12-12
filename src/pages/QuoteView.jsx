import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Edit3, Printer, Send } from 'lucide-react';
import api, { errMsg } from '../api';
import { useToast } from '../context/ToastContext';
import { Button, PageLoader } from '../components/ui';
import { fullDate, money } from '../utils';

export default function QuoteView() {
  const { id } = useParams();
  const toast = useToast();
  const navigate = useNavigate();
  const [q, setQ] = useState(null);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);

  useEffect(() => {
    api
      .get(`/quotes/${id}`)
      .then(({ data }) => setQ(data))
      .catch((e) => toast.error(errMsg(e)))
      .finally(() => setLoading(false));
  }, [id, toast]);

  const send = async () => {
    setSending(true);
    try {
      const { data } = await api.post(`/quotes/${id}/send`);
      setQ(data);
      toast.success(`Quote emailed to ${data.clientEmail}`);
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setSending(false);
    }
  };

  if (loading || !q) return <PageLoader label="Opening quotation…" />;
  const company = q.company || {};

  return (
    <div className="page quote-view-page">
      <div className="page-head no-print">
        <div>
          <button className="btn btn-secondary btn-sm" onClick={() => navigate('/quotes')} style={{ marginBottom: 10 }}>
            <ArrowLeft size={14} /> All quotations
          </button>
          <h1>{q.number}</h1>
          <p className="muted">
            Status: <b style={{ textTransform: 'capitalize' }}>{q.status}</b>
            {q.enquiry && <> · <Link to={`/enquiries/${q.enquiry}`}>Linked enquiry</Link></>}
          </p>
        </div>
        <div className="form-actions" style={{ marginTop: 0 }}>
          <Button icon={Edit3} onClick={() => navigate(`/quotes/${id}`)}>Edit</Button>
          <Button icon={Printer} onClick={() => window.print()}>Print / PDF</Button>
          <Button variant="primary" icon={Send} loading={sending} onClick={send} disabled={!q.clientEmail}>Email client</Button>
        </div>
      </div>

      <article className="quote-sheet">
        <header className="qs-top">
          <div>
            <div className="qs-brand">{company.name || 'Your Company'}</div>
            <div className="qs-company muted">
              {company.address && <div>{company.address}</div>}
              {(company.email || company.phone) && (
                <div>{[company.email, company.phone].filter(Boolean).join(' · ')}</div>
              )}
              {company.gstin && <div>GSTIN: {company.gstin}</div>}
              {company.website && <div>{company.website}</div>}
            </div>
          </div>
          <div className="qs-meta">
            <em>QUOTATION</em>
            <strong>{q.number}</strong>
            <small>Date: {fullDate(q.createdAt).replace(/ at .*/, '')}</small>
            {q.validUntil && <small>Valid until: {fullDate(q.validUntil).replace(/ at .*/, '')}</small>}
          </div>
        </header>

        <section className="qs-parties">
          <div>
            <span className="qs-label">Bill to</span>
            <strong>{q.clientName || q.clientEmail || 'Client'}</strong>
            {q.clientCompany && <div>{q.clientCompany}</div>}
            {q.clientEmail && <div>{q.clientEmail}</div>}
            {q.clientPhone && <div>{q.clientPhone}</div>}
            {q.clientAddress && <div className="muted">{q.clientAddress}</div>}
          </div>
          <div>
            <span className="qs-label">Regarding</span>
            <strong>{q.title}</strong>
          </div>
        </section>

        {q.intro && <p className="qs-intro">{q.intro}</p>}

        <table className="qs-table">
          <thead>
            <tr>
              <th>#</th>
              <th>Description</th>
              <th>Qty</th>
              <th>Unit</th>
              <th>Rate</th>
              <th>Amount</th>
            </tr>
          </thead>
          <tbody>
            {q.items.map((it, i) => (
              <tr key={it._id || i}>
                <td>{i + 1}</td>
                <td>{it.description}</td>
                <td>{it.quantity}</td>
                <td>{it.unit}</td>
                <td>{money(it.rate, q.currency)}</td>
                <td>{money(it.amount ?? it.quantity * it.rate, q.currency)}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="qs-summary">
          <div>
            {q.notes && (
              <>
                <span className="qs-label">Notes</span>
                <p className="pre">{q.notes}</p>
              </>
            )}
            {q.terms && (
              <>
                <span className="qs-label">Terms & conditions</span>
                <p className="pre">{q.terms}</p>
              </>
            )}
          </div>
          <div className="qs-amounts">
            <div><span>Subtotal</span><strong>{money(q.subtotal, q.currency)}</strong></div>
            {q.discountAmount > 0 && (
              <div><span>Discount ({q.discountPercent}%)</span><strong>-{money(q.discountAmount, q.currency)}</strong></div>
            )}
            <div><span>{q.taxLabel} ({q.taxPercent}%)</span><strong>{money(q.taxAmount, q.currency)}</strong></div>
            <div className="grand"><span>Total</span><strong>{money(q.total, q.currency)}</strong></div>
          </div>
        </div>

        <footer className="qs-foot">
          <div>Prepared by {q.createdBy || 'Admin'}</div>
          <div className="muted">Thank you for your business.</div>
        </footer>
      </article>
    </div>
  );
}
