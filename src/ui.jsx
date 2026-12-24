import React, { useEffect } from 'react';
import { X, Check, AlertTriangle } from 'lucide-react';

export const fmtDate = (d) =>
  new Date(d + 'T00:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

// Full class names so Tailwind keeps them.
export const TONES = {
  emerald: { chip: 'bg-emerald-100 text-emerald-700', soft: 'bg-emerald-50 text-emerald-700', solid: 'bg-emerald-500', dot: 'bg-emerald-500' },
  sky: { chip: 'bg-sky-100 text-sky-700', soft: 'bg-sky-50 text-sky-700', solid: 'bg-sky-500', dot: 'bg-sky-500' },
  amber: { chip: 'bg-amber-100 text-amber-800', soft: 'bg-amber-50 text-amber-700', solid: 'bg-amber-500', dot: 'bg-amber-500' },
  orange: { chip: 'bg-orange-100 text-orange-700', soft: 'bg-orange-50 text-orange-700', solid: 'bg-orange-500', dot: 'bg-orange-500' },
  rose: { chip: 'bg-rose-100 text-rose-700', soft: 'bg-rose-50 text-rose-700', solid: 'bg-rose-500', dot: 'bg-rose-500' },
  slate: { chip: 'bg-slate-100 text-slate-600', soft: 'bg-slate-50 text-slate-600', solid: 'bg-slate-400', dot: 'bg-slate-400' },
  indigo: { chip: 'bg-indigo-100 text-indigo-700', soft: 'bg-indigo-50 text-indigo-700', solid: 'bg-indigo-500', dot: 'bg-indigo-500' }
};

// Colour + short status text for an enriched license.
export function statusOf(l) {
  if (l.renewal_status === 'RENEWED') return { tone: 'emerald', label: 'Renewed' };
  if (l.client?.subscription_status !== 'ACTIVE') return { tone: 'slate', label: 'Paused' };
  if (l.daysLeft < 0) return { tone: 'rose', label: 'Expired' };
  if (l.daysLeft <= 14) return { tone: 'rose', label: 'Critical' };
  if (l.daysLeft <= 30) return { tone: 'orange', label: 'Urgent' };
  if (l.daysLeft <= 60) return { tone: 'amber', label: 'Soon' };
  if (l.daysLeft <= 90) return { tone: 'sky', label: 'Upcoming' };
  return { tone: 'emerald', label: 'On track' };
}

export function Chip({ tone = 'slate', children, className = '' }) {
  return <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${TONES[tone].chip} ${className}`}>{children}</span>;
}

export function DaysBadge({ lic, size = 'md' }) {
  const st = statusOf(lic);
  const big = size === 'lg';
  const box = big ? 'w-20 h-20 rounded-3xl' : 'w-14 h-14 rounded-2xl';
  return (
    <div className={`${box} ${TONES[st.tone].soft} shrink-0 flex flex-col items-center justify-center leading-none`}>
      {lic.renewal_status === 'RENEWED' ? (
        <Check className={big ? 'w-9 h-9' : 'w-6 h-6'} strokeWidth={3} />
      ) : (
        <>
          <span className={`${big ? 'text-3xl' : 'text-xl'} font-extrabold tabular-nums`}>{Math.abs(lic.daysLeft)}</span>
          <span className="text-[10px] font-semibold uppercase tracking-wide mt-1 opacity-80">{lic.daysLeft < 0 ? 'days late' : lic.daysLeft === 1 ? 'day' : 'days'}</span>
        </>
      )}
    </div>
  );
}

export function Modal({ title, onClose, children, wide }) {
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-50 flex items-end md:items-center justify-center animate-fade-in" role="dialog" aria-modal="true">
      <div className="absolute inset-0 bg-slate-900/50 backdrop-blur-sm" onClick={onClose} />
      <div
        className={`relative w-full ${wide ? 'md:max-w-2xl' : 'md:max-w-lg'} bg-white rounded-t-3xl md:rounded-3xl shadow-2xl max-h-[92dvh] flex flex-col animate-slide-up md:animate-pop`}
      >
        <div className="flex items-center justify-between gap-3 px-5 pt-4 pb-3 border-b border-slate-100">
          <div className="md:hidden absolute top-1.5 left-1/2 -translate-x-1/2 w-10 h-1 rounded-full bg-slate-200" />
          <h2 className="font-bold text-slate-900 text-base truncate pt-1">{title}</h2>
          <button onClick={onClose} aria-label="Close" className="p-2 -mr-2 rounded-full hover:bg-slate-100 text-slate-500">
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="overflow-y-auto px-5 py-4 pb-[max(1.25rem,env(safe-area-inset-bottom))]">{children}</div>
      </div>
    </div>
  );
}

export const inputCls =
  'w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/40 focus:border-indigo-500 transition';

export function Field({ label, hint, children }) {
  return (
    <label className="block">
      <span className="block text-xs font-semibold text-slate-600 mb-1.5">{label}</span>
      {children}
      {hint && <span className="block text-xs text-slate-400 mt-1">{hint}</span>}
    </label>
  );
}

export function Button({ variant = 'primary', className = '', ...p }) {
  const v = {
    primary: 'bg-gradient-to-r from-indigo-600 to-violet-600 text-white shadow-md shadow-indigo-500/25 hover:brightness-110',
    soft: 'bg-indigo-50 text-indigo-700 hover:bg-indigo-100',
    ghost: 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50',
    danger: 'bg-rose-50 text-rose-700 hover:bg-rose-100'
  }[variant];
  return (
    <button
      {...p}
      className={`inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition active:scale-[.98] disabled:opacity-60 disabled:cursor-not-allowed ${v} ${className}`}
    />
  );
}

export function Card({ className = '', ...p }) {
  return <div {...p} className={`bg-white rounded-2xl border border-slate-100 shadow-sm ${className}`} />;
}

export function Empty({ icon: Icon, title, text, action }) {
  return (
    <div className="text-center py-10 px-4">
      <div className="mx-auto w-14 h-14 rounded-2xl bg-indigo-50 text-indigo-500 flex items-center justify-center mb-3">
        <Icon className="w-7 h-7" />
      </div>
      <div className="font-bold text-slate-800">{title}</div>
      <p className="text-sm text-slate-500 mt-1 max-w-xs mx-auto">{text}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function Toast({ toast }) {
  if (!toast) return null;
  const ok = toast.ok !== false;
  return (
    <div className="fixed left-1/2 -translate-x-1/2 bottom-24 md:bottom-8 z-[60] animate-rise px-4 w-full max-w-md pointer-events-none">
      <div className={`flex items-start gap-2 rounded-2xl px-4 py-3 text-sm font-medium shadow-xl text-white ${ok ? 'bg-slate-900' : 'bg-rose-600'}`}>
        {ok ? <Check className="w-4 h-4 mt-0.5 shrink-0 text-emerald-400" /> : <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />}
        <span>{toast.text}</span>
      </div>
    </div>
  );
}
