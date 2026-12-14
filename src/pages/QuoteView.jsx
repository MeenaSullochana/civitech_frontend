import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Edit3, Printer, Send } from 'lucide-react';
import api, { errMsg } from '../api';
import { useToast } from '../context/ToastContext';
import { Button, PageLoader } from '../components/ui';
import QuoteLetterhead from '../components/QuoteLetterhead';
import { fullDate, money } from '../utils';

const shortDate = (d) => fullDate(d).replace(/ at .*/, '');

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
    if (!q?.clientEmail) {
      toast.error('Add a client email before sending');
      return;
    }
    setSending(true);
    try {
      toast.info(`Sending PDF to ${q.clientEmail}…`);
      const { data } = await api.post(`/quotes/${id}/send`, null, { timeout: 60000 });
      setQ(data);
      toast.success(`Quotation PDF emailed to ${data.clientEmail}`);
    } catch (e) {
      const msg =
        e?.code === 'ECONNABORTED'
          ? 'Email send timed out. Check Gmail app password in Settings, then try again.'
          : errMsg(e);
      toast.error(msg);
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
          <Button variant="primary" icon={Send} loading={sending} onClick={send} disabled={!q.clientEmail}>
            {sending ? 'Sending PDF…' : 'Email PDF'}
          </Button>
        </div>
      </div>

      <article className="quote-sheet">
        <QuoteLetterhead
          company={company}
          meta={
            <div className="qs-meta">
              <em>QUOTATION</em>
              <strong>{q.number}</strong>
              <small>Date: {shortDate(q.createdAt)}</small>
              {q.validUntil && <small>Valid until: {shortDate(q.validUntil)}</small>}
            </div>
          }
        />

        <section className="qs-parties">
          <div className="qs-party">
            <span className="qs-label">Bill to</span>
            <dl className="qs-details">
              <div>
                <dt>Name</dt>
                <dd>{q.clientName || q.clientEmail || 'Client'}</dd>
              </div>
              {q.clientCompany && (
                <div>
                  <dt>Company</dt>
                  <dd>{q.clientCompany}</dd>
                </div>
              )}
              {q.clientEmail && (
                <div>
                  <dt>Email</dt>
                  <dd>{q.clientEmail}</dd>
                </div>
              )}
              {q.clientPhone && (
                <div>
                  <dt>Phone</dt>
                  <dd>{q.clientPhone}</dd>
                </div>
              )}
              {q.clientAddress && (
                <div>
                  <dt>Address</dt>
                  <dd className="qs-address">{q.clientAddress}</dd>
                </div>
              )}
            </dl>
          </div>
          <div className="qs-party">
            <span className="qs-label">Regarding</span>
            <strong className="qs-regarding-title">{q.title}</strong>
            {q.intro && <p className="qs-intro">{q.intro}</p>}
          </div>
        </section>

        <table className="qs-table">
          <thead>
            <tr>
              <th className="col-num">#</th>
              <th>Description</th>
              <th className="col-qty">Qty</th>
              <th className="col-unit">Unit</th>
              <th className="col-money">Rate</th>
              <th className="col-money">Amount</th>
            </tr>
          </thead>
          <tbody>
            {q.items.map((it, i) => (
              <tr key={it._id || i}>
                <td className="col-num">{i + 1}</td>
                <td>{it.description}</td>
                <td className="col-qty">{it.quantity}</td>
                <td className="col-unit">{it.unit}</td>
                <td className="col-money">{money(it.rate, q.currency)}</td>
                <td className="col-money">{money(it.amount ?? it.quantity * it.rate, q.currency)}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="qs-summary">
          <div className="qs-notes">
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
          <div>
            <div className="qs-sign-label">Authorized signatory</div>
            <div className="qs-sign-line" />
            <div>Prepared by {q.createdBy || 'Admin'}</div>
          </div>
          <div className="qs-thanks">Thank you for your business.</div>
        </footer>
      </article>
    </div>
  );
}
