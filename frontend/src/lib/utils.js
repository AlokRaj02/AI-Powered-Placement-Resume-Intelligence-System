import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs) {
  return twMerge(clsx(inputs));
}

/** Maps a 0–100 score to a semantic tone used by badges, rings and bars. */
export function scoreTone(score) {
  const s = Number(score) || 0;
  if (s >= 75) return 'success';
  if (s >= 50) return 'warning';
  return 'destructive';
}

export function initials(value = '') {
  const parts = String(value).split(/[\s@._-]+/).filter(Boolean);
  if (parts.length === 0) return '?';
  return (parts[0][0] + (parts[1]?.[0] || '')).toUpperCase();
}

/** "ONLINE_TEST" -> "Online test" */
export function humanize(value = '') {
  const s = String(value).replace(/_/g, ' ').toLowerCase();
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export function formatDate(value, opts = { dateStyle: 'medium' }) {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return new Intl.DateTimeFormat(undefined, opts).format(d);
}
