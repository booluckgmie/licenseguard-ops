import React, { useState } from 'react';
import { CheckCircle2, Circle, UserPlus, FilePlus2, Upload, ChevronDown } from 'lucide-react';
import { Card, Button, Chip, inputCls } from '../ui.jsx';
import { ESCALATION_STAGES } from '../escalation.js';

const CSV_HEADER = 'client_id,license_type,authority,license_number,expiry_date';

export function parseCsv(text) {
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  if (lines.length === 0) return [];
  const first = lines[0].toLowerCase().replace(/\s/g, '');
  const rows = first === CSV_HEADER ? lines.slice(1) : lines;
  return rows.map((line) => {
    const [client_id, license_type, authority, license_number, expiry_date] = line.split(',').map((c) => c.trim());
    return { client_id, license_type, authority, license_number, expiry_date };
  });
}

const stageTone = { low: 'sky', medium: 'amber', high: 'orange', critical: 'rose', expired: 'rose' };

export default function Setup({ steps, live, config, onAddClient, onAddLicense, onImport, importing }) {
  const [csv, setCsv] = useState('');
  const [showCsv, setShowCsv] = useState(false);
  const [showStages, setShowStages] = useState(false);
  const actions = { client: onAddClient, license: onAddLicense };

  return (
    <div className="space-y-5">
      <Card className="p-4 md:p-5">
        <h2 className="font-bold text-slate-900">Get started</h2>
        <p className="text-sm text-slate-500 mt-0.5">Work down the list. Each step turns green when it is done.</p>
        <ol className="mt-4 space-y-3">
          {steps.map((s, i) => (
            <li key={s.id} className={`flex gap-3 rounded-2xl p-3 ${s.done ? 'bg-emerald-50/60' : 'bg-slate-50'}`}>
              {s.done ? <CheckCircle2 className="w-6 h-6 text-emerald-500 shrink-0" /> : <Circle className="w-6 h-6 text-slate-300 shrink-0" />}
              <div className="min-w-0 flex-1">
                <div className="font-semibold text-slate-900 flex items-center gap-2 flex-wrap">
                  {i + 1}. {s.title}
                  {s.optional && <Chip tone="slate">Optional</Chip>}
                </div>
                <p className="text-sm text-slate-500 mt-0.5">{s.text}</p>
                {s.vars && !s.done && (
                  <p className="text-xs text-slate-500 mt-1.5">
                    Add in Vercel (Settings, Environment Variables):{' '}
                    {s.vars.map((v) => <code key={v} className="bg-white border border-slate-200 rounded px-1.5 py-0.5 mr-1 text-[11px]">{v}</code>)}
                  </p>
                )}
                {s.action && !s.done && (
                  <Button variant="soft" className="mt-2 py-2 text-xs" onClick={actions[s.action]}>
                    {s.action === 'client' ? <UserPlus className="w-4 h-4" /> : <FilePlus2 className="w-4 h-4" />}
                    {s.actionLabel}
                  </Button>
                )}
              </div>
            </li>
          ))}
        </ol>
        {!live && <p className="text-xs text-amber-700 bg-amber-50 rounded-xl px-3 py-2 mt-4">Sandbox mode: entries live in memory and disappear on refresh. Connect the database to keep them.</p>}
        {live && config?.dryRun && <p className="text-xs text-amber-700 bg-amber-50 rounded-xl px-3 py-2 mt-4">Daily job is in dry-run mode. Set DRY_RUN to false in Vercel to send for real.</p>}
      </Card>

      <Card className="p-4 md:p-5">
        <button className="w-full flex items-center gap-3 text-left" onClick={() => setShowCsv((v) => !v)}>
          <div className="w-10 h-10 rounded-xl bg-violet-50 text-violet-600 flex items-center justify-center"><Upload className="w-5 h-5" /></div>
          <div className="flex-1">
            <div className="font-bold text-slate-900">Bulk import licenses</div>
            <div className="text-sm text-slate-500">Paste many rows from a spreadsheet at once</div>
          </div>
          <ChevronDown className={`w-5 h-5 text-slate-400 transition ${showCsv ? 'rotate-180' : ''}`} />
        </button>
        {showCsv && (
          <div className="mt-4 space-y-3 animate-rise">
            <p className="text-xs text-slate-500">
              One license per line: <code className="bg-slate-100 rounded px-1">{CSV_HEADER}</code>. Add clients first and copy their client ID from the client’s popup.
            </p>
            <textarea rows={6} className={`${inputCls} font-mono text-xs`} placeholder={`${CSV_HEADER}\nCL-ABC123,Fire Certificate,BOMBA,BMB-1234,2027-03-31`} value={csv} onChange={(e) => setCsv(e.target.value)} />
            <Button disabled={importing || !csv.trim()} onClick={async () => { if (await onImport(parseCsv(csv))) setCsv(''); }}>
              {importing ? 'Importing…' : 'Import'}
            </Button>
          </div>
        )}
      </Card>

      <Card className="p-4 md:p-5">
        <button className="w-full flex items-center gap-3 text-left" onClick={() => setShowStages((v) => !v)}>
          <div className="flex-1">
            <div className="font-bold text-slate-900">Reminder schedule</div>
            <div className="text-sm text-slate-500">Six steps between 90 days out and expiry</div>
          </div>
          <ChevronDown className={`w-5 h-5 text-slate-400 transition ${showStages ? 'rotate-180' : ''}`} />
        </button>
        {showStages && (
          <ul className="mt-4 space-y-2 animate-rise">
            {ESCALATION_STAGES.map((s) => (
              <li key={s.code} className="flex gap-3 items-start rounded-xl bg-slate-50 p-3">
                <Chip tone={stageTone[s.urgency]} className="shrink-0">{s.code}</Chip>
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-slate-800">{s.label}</div>
                  <div className="text-xs text-slate-500">{s.description}</div>
                  <div className="text-xs text-slate-400 mt-1">Email{s.sendTelegram ? ' + Telegram' : ''}{s.haltOnInProgress ? ' · email paused while renewal is in progress' : ''}</div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
