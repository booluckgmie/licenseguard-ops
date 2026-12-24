import React, { useState } from 'react';
import { Play, RefreshCw, Calendar, ScrollText, History, Mail, Send } from 'lucide-react';
import { Card, Chip, Empty, Button, inputCls } from '../ui.jsx';

const LOG_TONE = {
  success: 'text-emerald-600', halt: 'text-amber-600', skip: 'text-slate-400', header: 'text-indigo-600 font-semibold', info: 'text-slate-500'
};
const STATUS_TONE = { SENT: 'emerald', FAILED: 'rose', SKIPPED_NO_CREDENTIALS: 'amber' };

export default function Activity({ asOf, setAsOf, advanceDays, onRun, isRunning, history, logs }) {
  const [tab, setTab] = useState('history');
  const tabs = [
    { id: 'history', label: 'Sent', icon: History, n: history.length },
    { id: 'log', label: 'Preview', icon: ScrollText, n: logs.length }
  ];
  return (
    <div className="space-y-4">
      <Card className="p-4">
        <div className="flex flex-col sm:flex-row sm:items-end gap-3">
          <div className="flex-1">
            <div className="text-xs font-semibold text-slate-600 mb-1.5 flex items-center gap-1.5"><Calendar className="w-3.5 h-3.5" />Preview as of</div>
            <div className="flex gap-2">
              <input type="date" value={asOf} onChange={(e) => setAsOf(e.target.value)} className={inputCls} />
              <Button variant="ghost" onClick={() => advanceDays(7)} className="px-3">+7d</Button>
              <Button variant="ghost" onClick={() => advanceDays(30)} className="px-3">+30d</Button>
            </div>
          </div>
          <Button onClick={() => { onRun(); setTab('log'); }} disabled={isRunning}>
            {isRunning ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4 fill-current" />}
            {isRunning ? 'Checking…' : 'Preview daily check'}
          </Button>
        </div>
        <p className="text-xs text-slate-400 mt-3">Preview only: shows which reminders the daily job would send on that date. Nothing is sent from here. The real run is every morning at 8:00 AM Malaysia time.</p>
      </Card>

      <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 rounded-2xl">
        {tabs.map((t) => (
          <button key={t.id} onClick={() => setTab(t.id)} className={`flex items-center justify-center gap-1.5 rounded-xl py-2 text-sm font-semibold transition ${tab === t.id ? 'bg-white text-indigo-700 shadow-sm' : 'text-slate-500'}`}>
            <t.icon className="w-4 h-4" />{t.label}
            {t.n > 0 && <span className="text-[10px] bg-slate-200 text-slate-600 rounded-full px-1.5">{t.n}</span>}
          </button>
        ))}
      </div>

      {tab === 'history' && (
        <Card>
          {history.length === 0 ? (
            <Empty icon={Mail} title="Nothing sent yet" text="Every email and Telegram message the app sends is listed here, newest first." />
          ) : (
            <ul className="p-2 divide-y divide-slate-100">
              {history.map((h) => (
                <li key={h.id} className="flex items-center gap-3 p-3">
                  <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
                    {h.channel === 'EMAIL' ? <Mail className="w-5 h-5" /> : <Send className="w-5 h-5" />}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="font-semibold text-slate-900 truncate">{h.company_name}</div>
                    <div className="text-sm text-slate-500 truncate">{h.license_type} · {h.stage}</div>
                    <div className="text-xs text-slate-400">
                      {new Date(h.created_at).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })}
                      {h.detail?.startsWith('MANUAL') ? ' · manual' : ''}
                    </div>
                    {h.status === 'FAILED' && h.detail && <div className="text-xs text-rose-600 mt-0.5 break-words">{h.detail}</div>}
                  </div>
                  <Chip tone={STATUS_TONE[h.status] || 'slate'}>{h.status === 'SKIPPED_NO_CREDENTIALS' ? 'Not set up' : h.status.toLowerCase()}</Chip>
                </li>
              ))}
            </ul>
          )}
        </Card>
      )}

      {tab === 'log' && (
        <Card className="p-4">
          {logs.length === 0 ? (
            <Empty icon={ScrollText} title="No preview yet" text="Press Preview daily check to see what would be sent." />
          ) : (
            <ul className="space-y-2 font-mono text-xs max-h-[55dvh] overflow-y-auto">
              {logs.map((l, i) => (
                <li key={i} className={`flex gap-3 ${LOG_TONE[l.type] || 'text-slate-500'}`}>
                  <span className="text-slate-300 shrink-0 w-16">{l.time}</span>
                  <span className="break-words min-w-0">{l.message}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      )}
    </div>
  );
}
