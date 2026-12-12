import { format, formatDistanceToNowStrict, isToday, isYesterday, isThisYear } from 'date-fns';

export function initials(name, email) {
  const src = (name || email || '?').trim();
  const parts = src.replace(/@.*/, '').split(/[\s._-]+/).filter(Boolean);
  return ((parts[0]?.[0] || '?') + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase();
}

const PALETTE = [
  ['#6366f1', '#8b5cf6'],
  ['#0ea5e9', '#6366f1'],
  ['#10b981', '#0ea5e9'],
  ['#f59e0b', '#ef4444'],
  ['#ec4899', '#8b5cf6'],
  ['#14b8a6', '#22c55e'],
];

export function avatarGradient(seed = '') {
  let h = 0;
  for (let i = 0; i < seed.length; i += 1) h = (h * 31 + seed.charCodeAt(i)) >>> 0;
  const [a, b] = PALETTE[h % PALETTE.length];
  return `linear-gradient(135deg, ${a}, ${b})`;
}

export function shortDate(d) {
  const date = new Date(d);
  if (isToday(date)) return format(date, 'h:mm a');
  if (isYesterday(date)) return 'Yesterday';
  return isThisYear(date) ? format(date, 'MMM d') : format(date, 'MMM d, yyyy');
}

export const fullDate = (d) => format(new Date(d), "EEE, MMM d, yyyy 'at' h:mm a");
export const ago = (d) => (d ? `${formatDistanceToNowStrict(new Date(d))} ago` : 'never');

export function money(amount, currency = 'INR') {
  try {
    return new Intl.NumberFormat('en-IN', { style: 'currency', currency, maximumFractionDigits: 2 }).format(Number(amount) || 0);
  } catch {
    return `${currency} ${Number(amount || 0).toFixed(2)}`;
  }
}

export function lineAmount(qty, rate) {
  return Math.round((Number(qty) || 0) * (Number(rate) || 0) * 100) / 100;
}

/** Human message for the result of a sync. */
export function syncSummary(d = {}) {
  const parts = [];
  if (d.imported) parts.push(`${d.imported} new ${d.imported === 1 ? 'enquiry' : 'enquiries'}`);
  if (d.newReplies) parts.push(`${d.newReplies} customer ${d.newReplies === 1 ? 'reply' : 'replies'}`);
  return parts.length ? `${parts.join(' and ')} received` : 'Inbox is up to date';
}

export function bytes(n = 0) {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / 1024 / 1024).toFixed(1)} MB`;
}
