import React from 'react';
import { Play, RefreshCw, Users, FileText, Hourglass, Flame, ChevronRight, CheckCircle2, Circle, Sparkles } from 'lucide-react';
import { Card, DaysBadge, Chip, statusOf, Empty } from '../ui.jsx';

function Stat({ icon: Icon, label, value, tone, onClick, delay }) {
  return (
    <button
      onClick={onClick}
      style={{ animationDelay: `${delay}ms` }}
      className="animate-rise text-left bg-white rounded-2xl border border-slate-100 shadow-sm p-4 hover:shadow-md hover:-translate-y-0.5 transition"
    >
      <div className={`w-9 h-9 rounded-xl flex items-center justify-center mb-3 ${tone}`}>
        <Icon className="w-5 h-5" />
      </div>
      <div className="text-3xl font-extrabold text-slate-900 tabular-nums leading-none">{value}</div>
      <div className="text-xs font-medium text-slate-500 mt-1.5">{label}</div>
    </button>
  );
}

export default function Overview({ items, clients, steps, onGo, onOpenLicense, onRun, isRunning, dueCount, onAdd }) {
  const active = clients.filter((c) => c.subscription_status === 'ACTIVE').length;
  const open = items.filter((l) => l.renewal_status !== 'RENEWED' && l.client?.subscription_status === 'ACTIVE');
  const soon = open.filter((l) => l.daysLeft <= 30).length;
  const critical = open.filter((l) => l.daysLeft <= 14).length;
  const attention = [...open].sort((a, b) => a.daysLeft - b.daysLeft).slice(0, 6);
  const todo = steps.filter((s) => !s.done);

  return (
    <div className="space-y-5">
      <div className="animate-rise relative overflow-hidden rounded-3xl bg-gradient-to-br from-indigo-600 via-violet-600 to-fuchsia-500 text-white p-5 md:p-7 shadow-lg shadow-indigo-500/20">
        <div className="absolute -right-10 -top-10 w-44 h-44 rounded-full bg-white/10" />
        <div className="absolute right-16 -bottom-14 w-32 h-32 rounded-full bg-white/10" />
        <div className="relative">
          <div className="text-sm font-medium text-white/80">
            {items.length === 0 ? 'Welcome' : critical > 0 ? 'Needs your attention' : 'Looking good'}
          </div>
          <h2 className="text-2xl md:text-3xl font-extrabold mt-1 leading-tight">
            {items.length === 0
              ? 'Let’s add your first client'
              : critical > 0
                ? `${critical} license${critical > 1 ? 's' : ''} expiring within 14 days`
                : soon > 0
                  ? `${soon} license${soon > 1 ? 's' : ''} expiring within 30 days`
                  : 'No licenses expiring soon'}
          </h2>
          <p className="text-sm text-white/80 mt-1.5 max-w-lg">
            {items.length === 0
              ? 'Add a client, then their licenses. Reminders go out automatically every morning.'
              : 'Reminders go out automatically at 8:00 AM Malaysia time. You can also run the check yourself.'}
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            {items.length === 0 ? (
              <button onClick={onAdd} className="rounded-xl bg-white text-indigo-700 font-semibold text-sm px-4 py-2.5 hover:bg-indigo-50 active:scale-[.98] transition">
                Add client
              </button>
            ) : (
              <button
                onClick={onRun}
                disabled={isRunning}
                className="inline-flex items-center gap-2 rounded-xl bg-white text-indigo-700 font-semibold text-sm px-4 py-2.5 hover:bg-indigo-50 active:scale-[.98] disabled:opacity-80 transition"
              >
                {isRunning ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4 fill-current" />}
                {isRunning ? 'Running…' : 'Run daily check'}
                {dueCount > 0 && !isRunning && <span className="bg-indigo-600 text-white text-xs rounded-full px-1.5 py-0.5">{dueCount}</span>}
              </button>
            )}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Stat delay={50} icon={Users} label="Active clients" value={active} tone="bg-indigo-50 text-indigo-600" onClick={() => onGo('clients')} />
        <Stat delay={100} icon={FileText} label="Licenses tracked" value={items.length} tone="bg-sky-50 text-sky-600" onClick={() => onGo('licenses')} />
        <Stat delay={150} icon={Hourglass} label="Expiring in 30 days" value={soon} tone="bg-amber-50 text-amber-600" onClick={() => onGo('licenses', 'soon')} />
        <Stat delay={200} icon={Flame} label="Critical (14 days)" value={critical} tone="bg-rose-50 text-rose-600" onClick={() => onGo('licenses', 'soon')} />
      </div>

      {todo.length > 0 && (
        <Card className="p-4 md:p-5 animate-rise">
          <div className="flex items-center gap-2 font-bold text-slate-900">
            <Sparkles className="w-4 h-4 text-violet-500" /> Finish setting up
            <span className="ml-auto text-xs font-semibold text-slate-400">{steps.length - todo.length}/{steps.length} done</span>
          </div>
          <div className="mt-3 h-1.5 rounded-full bg-slate-100 overflow-hidden">
            <div className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-fuchsia-500 transition-all" style={{ width: `${((steps.length - todo.length) / steps.length) * 100}%` }} />
          </div>
          <ul className="mt-3 divide-y divide-slate-100">
            {steps.slice(0, 4).map((s) => (
              <li key={s.id}>
                <button onClick={() => onGo('setup')} className="w-full flex items-center gap-3 py-2.5 text-left">
                  {s.done ? <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0" /> : <Circle className="w-5 h-5 text-slate-300 shrink-0" />}
                  <span className={`text-sm ${s.done ? 'text-slate-400 line-through' : 'text-slate-700 font-medium'}`}>{s.title}</span>
                  {!s.done && <ChevronRight className="w-4 h-4 ml-auto text-slate-300" />}
                </button>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <Card className="animate-rise">
        <div className="flex items-center justify-between px-4 md:px-5 pt-4">
          <h3 className="font-bold text-slate-900">Needs attention</h3>
          {items.length > 0 && (
            <button onClick={() => onGo('licenses')} className="text-xs font-semibold text-indigo-600 hover:underline">See all</button>
          )}
        </div>
        {attention.length === 0 ? (
          <Empty icon={FileText} title="Nothing to chase" text={items.length ? 'Every license is renewed or belongs to a paused client.' : 'Licenses you add will show up here, soonest expiry first.'} />
        ) : (
          <ul className="p-2 md:p-3">
            {attention.map((l) => {
              const st = statusOf(l);
              return (
                <li key={l.license_id}>
                  <button onClick={() => onOpenLicense(l.license_id)} className="w-full flex items-center gap-3 p-2 rounded-2xl hover:bg-slate-50 text-left transition">
                    <DaysBadge lic={l} />
                    <div className="min-w-0 flex-1">
                      <div className="font-semibold text-slate-900 truncate">{l.license_type}</div>
                      <div className="text-sm text-slate-500 truncate">{l.client?.company_name} · {l.authority}</div>
                    </div>
                    <Chip tone={st.tone} className="hidden sm:inline-flex">{st.label}</Chip>
                    <ChevronRight className="w-4 h-4 text-slate-300 shrink-0" />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </div>
  );
}
