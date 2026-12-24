import React, { useState } from 'react';
import { Play, RefreshCw, Calendar, Mail, Send, ScrollText, Check, BellOff, ChevronRight } from 'lucide-react';
import { Card, Chip, Empty, Button, inputCls } from '../ui.jsx';

const LOG_TONE = {
  success: 'text-emerald-600', telegram: 'text-sky-600', halt: 'text-amber-600', skip: 'text-slate-400', header: 'text-indigo-600 font-semibold', info: 'text-slate-500'
};

export default function Activity({ live, simulatedDate, setSimulatedDate, advanceDays, onRun, isRunning, emailOutbox, telegramFeed, logs, onTelegramAction, onOpenEmail }) {
  const [tab, setTab] = useState('log');
  const tabs = [
    { id: 'log', label: 'Log', icon: ScrollText, n: logs.length },
    { id: 'emails', label: 'Emails', icon: Mail, n: emailOutbox.length },
    { id: 'telegram', label: 'Telegram', icon: Send, n: telegramFeed.length }
  ];
  return (
    <div className="space-y-4">
      <Card className="p-4">
        <div className="flex flex-col sm:flex-row sm:items-end gap-3">
          <div className="flex-1">
            <div className="text-xs font-semibold text-slate-600 mb-1.5 flex items-center gap-1.5"><Calendar className="w-3.5 h-3.5" />Check as of</div>
            <div className="flex gap-2">
              <input type="date" value={simulatedDate} onChange={(e) => setSimulatedDate(e.target.value)} className={inputCls} />
              <Button variant="ghost" onClick={() => advanceDays(7)} className="px-3">+7d</Button>
              <Button variant="ghost" onClick={() => advanceDays(30)} className="px-3">+30d</Button>
            </div>
          </div>
          <Button onClick={onRun} disabled={isRunning}>
            {isRunning ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4 fill-current" />}
            {isRunning ? 'Running…' : live ? 'Preview daily check' : 'Run daily check'}
          </Button>
        </div>
        <p className="text-xs text-slate-400 mt-3">
          {live ? 'Preview only: nothing is sent from here. The real run happens every morning at 8:00 AM Malaysia time.' : 'Sandbox: pick a date, run the check, and see which reminders would go out.'}
        </p>
      </Card>

      <div className="grid grid-cols-3 gap-1.5 p-1 bg-slate-100 rounded-2xl">
        {tabs.map((t) => (
          <button key={t.id} onClick={() => setTab(t.id)} className={`flex items-center justify-center gap-1.5 rounded-xl py-2 text-sm font-semibold transition ${tab === t.id ? 'bg-white text-indigo-700 shadow-sm' : 'text-slate-500'}`}>
            <t.icon className="w-4 h-4" />{t.label}
            {t.n > 0 && <span className="text-[10px] bg-slate-200 text-slate-600 rounded-full px-1.5">{t.n}</span>}
          </button>
        ))}
      </div>

      {tab === 'log' && (
        <Card className="p-4">
          <ul className="space-y-2 font-mono text-xs max-h-[55dvh] overflow-y-auto">
            {logs.map((l, i) => (
              <li key={i} className={`flex gap-3 ${LOG_TONE[l.type] || 'text-slate-500'}`}>
                <span className="text-slate-300 shrink-0 w-16">{l.time}</span>
                <span className="break-words min-w-0">{l.message}</span>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {tab === 'emails' && (
        <Card>
          {emailOutbox.length === 0 ? (
            <Empty icon={Mail} title="No emails yet" text={live ? 'Real emails are sent by the daily job. Use “Send reminder” inside a license to send one now.' : 'Run the daily check to see the emails it would send.'} />
          ) : (
            <ul className="p-2">
              {emailOutbox.map((m) => (
                <li key={m.id}>
                  <button onClick={() => onOpenEmail(m)} className="w-full flex items-center gap-3 p-3 rounded-2xl hover:bg-slate-50 text-left">
                    <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0"><Mail className="w-5 h-5" /></div>
                    <div className="min-w-0 flex-1">
                      <div className="font-semibold text-slate-900 truncate">{m.stage.label}</div>
                      <div className="text-sm text-slate-500 truncate">{m.company} · {m.license_type}</div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-slate-300" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Card>
      )}

      {tab === 'telegram' && (
        <div className="space-y-3">
          {telegramFeed.length === 0 && <Card><Empty icon={Send} title="No Telegram alerts" text="Alerts for the account manager appear here from the 60-day stage onward." /></Card>}
          {telegramFeed.map((a) => (
            <Card key={a.id} className={`p-4 ${a.snoozed ? 'opacity-60' : ''}`}>
              <div className="flex items-center gap-2 flex-wrap">
                <Chip tone={a.stage === '60D' ? 'amber' : a.stage === '30D' ? 'orange' : 'rose'}>{a.stage}</Chip>
                <span className="text-xs text-slate-400">{a.timestamp}</span>
                {a.acknowledged && <Chip tone="emerald"><Check className="w-3 h-3" />Handled</Chip>}
                {a.snoozed && <Chip tone="slate"><BellOff className="w-3 h-3" />Snoozed</Chip>}
              </div>
              <div className="font-semibold text-slate-900 mt-2">{a.company}</div>
              <div className="text-sm text-slate-500">{a.license_type} · {a.authority} · {a.daysLeft} days left</div>
              <div className="text-xs text-slate-400 mt-0.5">Owner {a.manager || 'unassigned'}</div>
              {!a.acknowledged && !a.snoozed && (
                <div className="flex flex-wrap gap-2 mt-3">
                  <Button variant="soft" className="py-2 text-xs" onClick={() => onTelegramAction(a.id, 'IN_PROGRESS', a.license_id)}>Renewal started</Button>
                  <Button variant="soft" className="py-2 text-xs" onClick={() => onTelegramAction(a.id, 'RENEWED', a.license_id)}>Mark renewed</Button>
                  <Button variant="ghost" className="py-2 text-xs" onClick={() => onTelegramAction(a.id, 'SNOOZE', a.license_id)}>Snooze</Button>
                </div>
              )}
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
