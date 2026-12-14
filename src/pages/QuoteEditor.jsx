import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Plus, Save, Send, Trash2, Eye } from 'lucide-react';
import api, { errMsg } from '../api';
import { useToast } from '../context/ToastContext';
import { Button, PageLoader } from '../components/ui';
import QuoteLetterhead from '../components/QuoteLetterhead';
import { lineAmount, money } from '../utils';

const blankLine = () => ({ description: '', quantity: 1, unit: 'nos', rate: 0 });

function totals(items, discountPercent, taxPercent) {
  const subtotal = items.reduce((s, it) => s + lineAmount(it.quantity, it.rate), 0);
  const discountAmount = Math.round(subtotal * (Number(discountPercent) || 0)) / 100;
  const taxable = Math.max(0, subtotal - discountAmount);
  const taxAmount = Math.round(taxable * (Number(taxPercent) || 0)) / 100;
  return {
    subtotal: Math.round(subtotal * 100) / 100,
    discountAmount: Math.round(discountAmount * 100) / 100,
    taxAmount: Math.round(taxAmount * 100) / 100,
    total: Math.round((taxable + taxAmount) * 100) / 100,
  };
}

export default function QuoteEditor() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const enquiryId = params.get('enquiry');
  const isNew = !id || id === 'new';
  const toast = useToast();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [sending, setSending] = useState(false);
  const [form, setForm] = useState(null);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        if (!isNew) {
          const { data } = await api.get(`/quotes/${id}`);
          if (!alive) return;
          setForm({
            ...data,
            company: data.company || null,
            items: data.items?.length ? data.items.map((it) => ({ ...it })) : [blankLine()],
            validUntil: data.validUntil ? data.validUntil.slice(0, 10) : '',
          });
        } else {
          const { data } = await api.get('/quotes/defaults', { params: enquiryId ? { enquiry: enquiryId } : {} });
          if (!alive) return;
          const until = new Date(Date.now() + (data.validDays || 15) * 864e5).toISOString().slice(0, 10);
          setForm({
            enquiry: data.enquiry || enquiryId || null,
            company: data.company || null,
            clientName: data.clientName || '',
            clientEmail: data.clientEmail || '',
            clientPhone: '',
            clientCompany: '',
            clientAddress: '',
            title: data.title || 'Quotation',
            intro: data.intro || '',
            items: [blankLine()],
            currency: data.currency || 'INR',
            discountPercent: 0,
            taxPercent: data.taxPercent ?? 18,
            taxLabel: data.taxLabel || 'GST',
            notes: '',
            terms: data.terms || '',
            validUntil: until,
            status: 'draft',
          });
        }
      } catch (e) {
        toast.error(errMsg(e));
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, enquiryId]);

  const calc = useMemo(
    () => (form ? totals(form.items, form.discountPercent, form.taxPercent) : null),
    [form]
  );

  const set = (key, value) => setForm((f) => ({ ...f, [key]: value }));
  const setItem = (idx, key, value) =>
    setForm((f) => ({
      ...f,
      items: f.items.map((it, i) => (i === idx ? { ...it, [key]: value } : it)),
    }));

  const payload = () => ({
    enquiry: form.enquiry || undefined,
    clientName: form.clientName,
    clientEmail: form.clientEmail,
    clientPhone: form.clientPhone,
    clientCompany: form.clientCompany,
    clientAddress: form.clientAddress,
    title: form.title,
    intro: form.intro,
    items: form.items,
    currency: form.currency,
    discountPercent: Number(form.discountPercent) || 0,
    taxPercent: Number(form.taxPercent) || 0,
    taxLabel: form.taxLabel,
    notes: form.notes,
    terms: form.terms,
    validUntil: form.validUntil || null,
  });

  const save = async ({ andView } = {}) => {
    setSaving(true);
    try {
      const body = payload();
      const { data } = isNew
        ? await api.post('/quotes', body)
        : await api.put(`/quotes/${id}`, body);
      toast.success(isNew ? `Quote ${data.number} created` : 'Quote saved');
      if (andView) navigate(`/quotes/${data._id}/view`);
      else if (isNew) navigate(`/quotes/${data._id}`, { replace: true });
      else setForm({ ...data, items: data.items.map((it) => ({ ...it })), validUntil: data.validUntil ? data.validUntil.slice(0, 10) : '' });
      return data;
    } catch (e) {
      toast.error(errMsg(e));
      return null;
    } finally {
      setSaving(false);
    }
  };

  const send = async () => {
    if (!form.clientEmail) {
      toast.error('Add a client email before sending');
      return;
    }
    setSending(true);
    try {
      const body = payload();
      const { data: saved } = isNew
        ? await api.post('/quotes', body)
        : await api.put(`/quotes/${id}`, body);

      toast.info(`Sending PDF to ${saved.clientEmail}…`);
      const { data } = await api.post(`/quotes/${saved._id}/send`, null, { timeout: 60000 });
      toast.success(`Quotation PDF emailed to ${data.clientEmail}`);
      setForm({
        ...data,
        company: form.company || data.company,
        items: (data.items || []).map((it) => ({ ...it })),
        validUntil: data.validUntil ? data.validUntil.slice(0, 10) : '',
      });
      if (isNew) navigate(`/quotes/${saved._id}`, { replace: true });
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

  if (loading || !form) return <PageLoader label="Loading quotation…" />;

  return (
    <div className="page quote-editor">
      <div className="page-head">
        <div>
          <button className="btn btn-secondary btn-sm" onClick={() => navigate('/quotes')} style={{ marginBottom: 10 }}>
            <ArrowLeft size={14} /> All quotations
          </button>
          <h1>{isNew ? 'New quotation' : form.number}</h1>
          <p className="muted">
            {form.enquiry ? (
              <>Linked to enquiry · <Link to={`/enquiries/${form.enquiry}`}>Open enquiry</Link></>
            ) : (
              'Standalone quotation'
            )}
          </p>
        </div>
        <div className="form-actions" style={{ marginTop: 0 }}>
          {!isNew && (
            <Button icon={Eye} onClick={() => navigate(`/quotes/${id}/view`)}>Preview</Button>
          )}
          <Button icon={Save} loading={saving} onClick={() => save()}>Save</Button>
          <Button variant="primary" icon={Send} loading={sending} onClick={send} disabled={!form.clientEmail}>
            {sending ? 'Sending PDF…' : 'Save & email PDF'}
          </Button>
        </div>
      </div>

      <section className="card settings-card quote-letterhead-card">
        <QuoteLetterhead
          company={form.company}
          meta={
            <div className="qs-meta">
              <em>QUOTATION</em>
              <strong>{isNew ? 'Draft' : form.number}</strong>
            </div>
          }
        />
      </section>

      <section className="card settings-card">
        <h3>Client</h3>
        <div className="form-grid">
          <label className="field"><span>Name</span><div className="input-wrap"><input value={form.clientName} onChange={(e) => set('clientName', e.target.value)} placeholder="Customer name" /></div></label>
          <label className="field"><span>Email</span><div className="input-wrap"><input type="email" value={form.clientEmail} onChange={(e) => set('clientEmail', e.target.value)} placeholder="client@email.com" /></div></label>
          <label className="field"><span>Phone</span><div className="input-wrap"><input value={form.clientPhone} onChange={(e) => set('clientPhone', e.target.value)} /></div></label>
          <label className="field"><span>Company</span><div className="input-wrap"><input value={form.clientCompany} onChange={(e) => set('clientCompany', e.target.value)} /></div></label>
        </div>
        <label className="field"><span>Address</span><textarea rows={2} value={form.clientAddress} onChange={(e) => set('clientAddress', e.target.value)} /></label>
      </section>

      <section className="card settings-card">
        <h3>Quote details</h3>
        <div className="form-grid">
          <label className="field"><span>Title</span><div className="input-wrap"><input value={form.title} onChange={(e) => set('title', e.target.value)} /></div></label>
          <label className="field"><span>Valid until</span><div className="input-wrap"><input type="date" value={form.validUntil} onChange={(e) => set('validUntil', e.target.value)} /></div></label>
        </div>
        <label className="field"><span>Introduction</span><textarea rows={3} value={form.intro} onChange={(e) => set('intro', e.target.value)} /></label>
      </section>

      <section className="card settings-card">
        <div className="row-between" style={{ marginBottom: 16 }}>
          <h3>Line items</h3>
          <Button icon={Plus} onClick={() => setForm((f) => ({ ...f, items: [...f.items, blankLine()] }))}>Add item</Button>
        </div>
        <div className="quote-items">
          <div className="quote-items-head">
            <span>Description</span>
            <span>Qty</span>
            <span>Unit</span>
            <span>Rate</span>
            <span>Amount</span>
            <span />
          </div>
          {form.items.map((it, idx) => (
            <div className="quote-items-row" key={idx}>
              <input placeholder="e.g. Website development — 5 pages" value={it.description} onChange={(e) => setItem(idx, 'description', e.target.value)} />
              <input type="number" min={0} step="0.01" value={it.quantity} onChange={(e) => setItem(idx, 'quantity', e.target.value)} />
              <input value={it.unit} onChange={(e) => setItem(idx, 'unit', e.target.value)} />
              <input type="number" min={0} step="0.01" value={it.rate} onChange={(e) => setItem(idx, 'rate', e.target.value)} />
              <strong>{money(lineAmount(it.quantity, it.rate), form.currency)}</strong>
              <button
                className="icon-btn danger sm"
                disabled={form.items.length === 1}
                onClick={() => setForm((f) => ({ ...f, items: f.items.filter((_, i) => i !== idx) }))}
                aria-label="Remove line"
              >
                <Trash2 size={14} />
              </button>
            </div>
          ))}
        </div>

        <div className="quote-totals">
          <div className="form-grid" style={{ flex: 1 }}>
            <label className="field">
              <span>Discount %</span>
              <div className="input-wrap"><input type="number" min={0} max={100} value={form.discountPercent} onChange={(e) => set('discountPercent', e.target.value)} /></div>
            </label>
            <label className="field">
              <span>{form.taxLabel || 'Tax'} %</span>
              <div className="input-wrap"><input type="number" min={0} max={100} value={form.taxPercent} onChange={(e) => set('taxPercent', e.target.value)} /></div>
            </label>
            <label className="field">
              <span>Currency</span>
              <div className="input-wrap"><input value={form.currency} onChange={(e) => set('currency', e.target.value.toUpperCase())} /></div>
            </label>
            <label className="field">
              <span>Tax label</span>
              <div className="input-wrap"><input value={form.taxLabel} onChange={(e) => set('taxLabel', e.target.value)} /></div>
            </label>
          </div>
          <div className="totals-box">
            <div><span>Subtotal</span><strong>{money(calc.subtotal, form.currency)}</strong></div>
            {calc.discountAmount > 0 && <div><span>Discount</span><strong>-{money(calc.discountAmount, form.currency)}</strong></div>}
            <div><span>{form.taxLabel} ({form.taxPercent}%)</span><strong>{money(calc.taxAmount, form.currency)}</strong></div>
            <div className="grand"><span>Grand total</span><strong>{money(calc.total, form.currency)}</strong></div>
          </div>
        </div>
      </section>

      <section className="card settings-card">
        <div className="form-grid">
          <label className="field"><span>Notes</span><textarea rows={4} value={form.notes} onChange={(e) => set('notes', e.target.value)} placeholder="Optional notes for the client" /></label>
          <label className="field"><span>Terms & conditions</span><textarea rows={4} value={form.terms} onChange={(e) => set('terms', e.target.value)} /></label>
        </div>
        <div className="form-actions">
          <Button icon={Save} loading={saving} onClick={() => save({ andView: true })}>Save & preview</Button>
          <Button variant="primary" icon={Send} loading={sending} onClick={send} disabled={!form.clientEmail}>
            {sending ? 'Sending PDF…' : 'Save & email PDF'}
          </Button>
        </div>
      </section>
    </div>
  );
}
