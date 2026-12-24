import React, { useState } from 'react';
import { CheckCircle2, Circle, UserPlus, FilePlus2, Upload, ChevronDown } from 'lucide-react';
import { Card, Button, Chip, inputCls } from '../ui.jsx';
import { ESCALATION_STAGES } from '../escalation.js';

// Rows pasted from Google Sheets are tab-separated; plain CSV also works.
export function parseRows(text, headerWord) {
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const rows = lines.map((l) => (l.includes('\t') ? l.split('\t') : l.split(',')).map((c) => c.trim()));
  if (rows.length && new RegExp(headerWord, 'i').test(rows[0][0])) rows.shift();
  return rows;
}

const stageTone = { low: 'sky', medium: 'amber', high: 'orange', critical: 'rose', expired: 'rose' };

export default function Setup({ steps, config, onAddClient, onAddLicense, onImport, importing }) {
  const [clientText, setClientText] = useState('');
  const [licenseText, setLicenseText] = useState('');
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
        {config?.dryRun && <p className="text-xs text-amber-700 bg-amber-50 rounded-xl px-3 py-2 mt-4">Daily job is in dry-run mode. Set DRY_RUN to false in Vercel to send for real.</p>}
      </Card>

      <Card className="p-4 md:p-5">
        <button className="w-full flex items-center gap-3 text-left" onClick={() => setShowCsv((v) => !v)}>
          <div className="w-10 h-10 rounded-xl bg-violet-50 text-violet-600 flex items-center justify-center"><Upload className="w-5 h-5" /></div>
          <div className="flex-1">
            <div className="font-bold text-slate-900">Import from the Google Sheet</div>
            <div className="text-sm text-slate-500">Paste rows your team filled in</div>
          </div>
          <ChevronDown className={`w-5 h-5 text-slate-400 transition ${showCsv ? 'rotate-180' : ''}`} />
        </button>
        {showCsv && (
          <div className="mt-4 space-y-5 animate-rise">
            <p className="text-xs text-slate-500">
              Fill the team Google Sheet, then select the rows (without the header, or with it) and paste here. Import clients first, then licenses.
            </p>
            <div className="space-y-2">
              <div className="text-sm font-semibold text-slate-800">1. Clients</div>
              <div className="text-xs text-slate-400">Columns: company, contact person, contact email, plan, account manager</div>
              <textarea rows={5} className={`${inputCls} font-mono text-xs`} placeholder={'Apex Logistics Sdn Bhd\tSarah Lim\tsarah@example.com\tPRO\t@amir_ops'} value={clientText} onChange={(e) => setClientText(e.target.value)} />
              <Button disabled={importing || !clientText.trim()} onClick={async () => { if (await onImport('clients', parseRows(clientText, 'company'))) setClientText(''); }}>
                {importing ? 'Importing…' : 'Import clients'}
              </Button>
            </div>
            <div className="space-y-2">
              <div className="text-sm font-semibold text-slate-800">2. Licenses</div>
              <div className="text-xs text-slate-400">Columns: company, license name, authority, license number, expiry date (YYYY-MM-DD)</div>
              <textarea rows={5} className={`${inputCls} font-mono text-xs`} placeholder={'Apex Logistics Sdn Bhd\tOperating & Fleet Permit\tAPAD\tAPAD-2025-88921\t2027-02-06'} value={licenseText} onChange={(e) => setLicenseText(e.target.value)} />
              <Button disabled={importing || !licenseText.trim()} onClick={async () => { if (await onImport('licenses', parseRows(licenseText, 'company'))) setLicenseText(''); }}>
                {importing ? 'Importing…' : 'Import licenses'}
              </Button>
            </div>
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
