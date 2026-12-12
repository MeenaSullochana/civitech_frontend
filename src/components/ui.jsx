import { useEffect } from 'react';
import { Inbox, Loader2 } from 'lucide-react';
import { avatarGradient, initials } from '../utils';

export function Logo({ size = 36, text = true }) {
  return (
    <div className="logo">
      <span className="logo-mark" style={{ width: size, height: size }}>
        <svg viewBox="0 0 64 64" width={size * 0.62} height={size * 0.62} fill="none">
          <rect x="10" y="16" width="44" height="32" rx="6" stroke="#fff" strokeWidth="4" />
          <path d="m12 20 20 15 20-15" stroke="#fff" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        <i className="logo-dot" />
      </span>
      {text && (
        <span className="logo-text">
          Lead<b>Mail</b>
        </span>
      )}
    </div>
  );
}

export function Avatar({ name, email, size = 40 }) {
  return (
    <span
      className="avatar"
      style={{ width: size, height: size, fontSize: size * 0.38, background: avatarGradient(email || name) }}
    >
      {initials(name, email)}
    </span>
  );
}

const STATUS_LABEL = { new: 'New', read: 'Read', replied: 'Replied', archived: 'Archived' };
export function StatusBadge({ status }) {
  return <span className={`badge badge-${status}`}>{STATUS_LABEL[status] || status}</span>;
}

export function Spinner({ size = 18 }) {
  return <Loader2 size={size} className="spin" />;
}

export function PageLoader({ label = 'Loading…' }) {
  return (
    <div className="page-loader">
      <Spinner size={26} />
      <span>{label}</span>
    </div>
  );
}

export function Empty({ icon: Icon = Inbox, title, children, action }) {
  return (
    <div className="empty">
      <div className="empty-icon">
        <Icon size={28} />
      </div>
      <h3>{title}</h3>
      {children && <p>{children}</p>}
      {action}
    </div>
  );
}

export function Skeleton({ h = 16, w = '100%', r = 8, style }) {
  return <span className="skeleton" style={{ height: h, width: w, borderRadius: r, ...style }} />;
}

export function Modal({ open, onClose, title, children, footer, width = 440 }) {
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="modal-backdrop" onMouseDown={onClose}>
      <div className="modal" style={{ maxWidth: width }} onMouseDown={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
        <h3>{title}</h3>
        <div className="modal-body">{children}</div>
        {footer && <div className="modal-footer">{footer}</div>}
      </div>
    </div>
  );
}

export function Button({ variant = 'secondary', loading, icon: Icon, children, className = '', ...rest }) {
  return (
    <button className={`btn btn-${variant} ${className}`} disabled={loading || rest.disabled} {...rest}>
      {loading ? <Spinner size={16} /> : Icon ? <Icon size={16} /> : null}
      {children}
    </button>
  );
}
