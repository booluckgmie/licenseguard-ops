import React, { useState } from 'react';
import { Trash2, Mail, Building2, Calendar, Hash, Landmark, Send, UserPlus, FilePlus2, Upload, Copy, ChevronRight } from 'lucide-react';
import { Modal, Field, Button, Chip, DaysBadge, statusOf, fmtDate, inputCls, TONES } from './ui.jsx';
import { ESCALATION_STAGES } from './escalation.js';
import { api } from './api.js';

const RENEWAL = [
  { id: 'PENDING', label: 'Pending' },
  { id: 'RENEWAL_IN_PROGRESS', label: 'In progress' },
  { id: 'RENEWED', label: 'Renewed' }
];

function Row({ icon: Icon, label, children }) {
  return (
    <div className="flex items-start gap-3 py-2.5">
      <Icon className="w-4 h-4 text-slate-400 mt-0.5 shrink-0" />
      <div className="min-w-0">
        <div className="text-xs text-slate-400">{label}</div>
        <div className="text-sm font-medium text-slate-800 break-words">{children}</div>
      </div>
    </div>
  );
}

export function LicenseModal({ lic, onClose, onRenewal, onOpenClient, toast, onDelete }) {
  const st = statusOf(lic);
  const [testTo, setTestTo] = useState(() => localStorage.getItem('lg_test_email') || '');
  const [busy, setBusy] = useState(false);

  const send = async (toClient) => {
    if (toClient && !window.confirm(`Send the reminder now to ${lic.client.contact_email}?`)) return;
    if (!toClient) localStorage.setItem('lg_test_email', testTo);
    setBusy(true);
    try {
      const body = { license_id: lic.license_id, channel: 'email', stage: lic.stage?.code || '90D' };
      if (!toClient) body.email_to = testTo;
      const out = await api('/api/send-now', { method: 'POST', body });
      const r = out.results.email;
      if (r.status === 'SENT') toast(`Email sent to ${r.to}`);
      else if (r.status === 'SKIPPED_NO_CREDENTIALS') toast('Email is not set up yet. Add GMAIL_USER and GMAIL_APP_PASSWORD in Vercel.', false);
      else toast(r.detail || 'Email failed', false);
    } catch (e) {
      toast(e.message, false);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal title="License details" onClose={onClose}>
      <div className="flex items-center gap-4">
        <DaysBadge lic={lic} size="lg" />
        <div className="min-w-0">
          <div className="font-extrabold text-lg text-slate-900 leading-snug">{lic.license_type}</div>
          <div className="mt-1.5 flex gap-1.5 flex-wrap">
            <Chip tone={st.tone}>{st.label}</Chip>
            {lic.client?.subscription_status !== 'ACTIVE' && <Chip tone="slate">Client paused</Chip>}
          </div>
        </div>
      </div>

      <div className="mt-4 divide-y divide-slate-100 rounded-2xl bg-slate-50 px-4">
        <Row icon={Building2} label="Client">
          <button onClick={() => onOpenClient(lic.client_id)} className="text-indigo-600 hover:underline inline-flex items-center gap-1">{lic.client?.company_name}<ChevronRight className="w-3.5 h-3.5" /></button>
        </Row>
        <Row icon={Landmark} label="Authority">{lic.authority}</Row>
        <Row icon={Hash} label="License number">{lic.license_number}</Row>
        <Row icon={Calendar} label="Expires">{fmtDate(lic.expiry_date)}</Row>
      </div>

      <div className="mt-5">
        <div className="text-xs font-semibold text-slate-600 mb-2">Reminders sent</div>
        <div className="grid grid-cols-6 gap-1.5">
          {[...ESCALATION_STAGES].map((s) => {
            const sent = lic.alerts_sent.includes(s.code);
            const current = lic.stage?.code === s.code;
            return (
              <div key={s.code} className={`rounded-xl py-2 text-center text-[11px] font-bold transition ${sent ? `${TONES.emerald.solid} text-white` : current ? 'bg-indigo-100 text-indigo-700 ring-2 ring-indigo-400' : 'bg-slate-100 text-slate-400'}`}>
                {s.code}
              </div>
            );
          })}
        </div>
        <p className="text-xs text-slate-400 mt-1.5">Green is sent. The outlined box is the stage this license is in today.</p>
      </div>

      <div className="mt-5">
        <div className="text-xs font-semibold text-slate-600 mb-2">Renewal status</div>
        <div className="grid grid-cols-3 gap-1.5 p-1 bg-slate-100 rounded-2xl">
          {RENEWAL.map((r) => (
            <button key={r.id} onClick={() => onRenewal(lic.license_id, r.id)} className={`rounded-xl py-2 text-sm font-semibold transition ${lic.renewal_status === r.id ? 'bg-white text-indigo-700 shadow-sm' : 'text-slate-500'}`}>
              {r.label}
            </button>
          ))}
        </div>
        <p className="text-xs text-slate-400 mt-1.5">Marking renewed stops all further reminders. In progress pauses the early client emails.</p>
      </div>

      {(
        <div className="mt-5 rounded-2xl border border-slate-200 p-4 space-y-3">
          <div className="text-sm font-bold text-slate-900 flex items-center gap-2"><Send className="w-4 h-4 text-indigo-500" />Send reminder now</div>
          <Field label="Send a test copy to">
            <input type="email" className={inputCls} placeholder="you@company.com" value={testTo} onChange={(e) => setTestTo(e.target.value)} />
          </Field>
          <div className="flex flex-wrap gap-2">
            <Button disabled={busy || !testTo} onClick={() => send(false)}>{busy ? 'Sending…' : 'Send test'}</Button>
            <Button variant="ghost" disabled={busy} onClick={() => send(true)}>Send to client</Button>
          </div>
        </div>
      )}
      <DeleteButton label="Delete license" confirmText={`Delete "${lic.license_type}"? This cannot be undone.`} onConfirm={() => onDelete(lic.license_id)} toast={toast} />
    </Modal>
  );
}

function DeleteButton({ label, confirmText, onConfirm, toast }) {
  const [busy, setBusy] = useState(false);
  return (
    <Button
      variant="danger"
      className="w-full mt-5"
      disabled={busy}
      onClick={async () => {
        if (!window.confirm(confirmText)) return;
        setBusy(true);
        try { await onConfirm(); } catch (e) { toast(e.message, false); setBusy(false); }
      }}
    >
      <Trash2 className="w-4 h-4" />{busy ? 'Deleting…' : label}
    </Button>
  );
}

export function ClientModal({ client, licenses, onClose, onToggle, onOpenLicense, onAddLicense, toast, onDelete }) {
  const active = client.subscription_status === 'ACTIVE';
  return (
    <Modal title={client.company_name} onClose={onClose}>
      <div className="divide-y divide-slate-100 rounded-2xl bg-slate-50 px-4">
        <Row icon={Building2} label="Contact">{client.contact_name}</Row>
        <Row icon={Mail} label="Email"><a className="text-indigo-600 hover:underline" href={`mailto:${client.contact_email}`}>{client.contact_email}</a></Row>
        <Row icon={Send} label="Account manager (Telegram)">{client.account_manager_tg || 'Not set'}</Row>
        <Row icon={Hash} label="Client ID">
          <button className="inline-flex items-center gap-1.5 font-mono text-xs" onClick={() => { navigator.clipboard?.writeText(client.client_id); toast('Client ID copied'); }}>
            {client.client_id}<Copy className="w-3.5 h-3.5 text-slate-400" />
          </button>
        </Row>
      </div>

      <div className="mt-4 flex items-center justify-between rounded-2xl border border-slate-200 p-4">
        <div>
          <div className="text-sm font-bold text-slate-900">Reminders {active ? 'on' : 'paused'}</div>
          <div className="text-xs text-slate-500">{client.subscription_tier} plan. Paused clients get no emails.</div>
        </div>
        <button
          role="switch"
          aria-checked={active}
          onClick={() => onToggle(client.client_id)}
          className={`relative w-12 h-7 rounded-full transition ${active ? 'bg-emerald-500' : 'bg-slate-300'}`}
        >
          <span className={`absolute top-0.5 left-0.5 w-6 h-6 rounded-full bg-white shadow transition-transform ${active ? 'translate-x-5' : ''}`} />
        </button>
      </div>

      <div className="mt-5 flex items-center justify-between">
        <div className="text-sm font-bold text-slate-900">Licenses ({licenses.length})</div>
        <Button variant="soft" className="py-1.5 text-xs" onClick={() => onAddLicense(client.client_id)}><FilePlus2 className="w-4 h-4" />Add</Button>
      </div>
      <ul className="mt-2 space-y-1">
        {licenses.length === 0 && <li className="text-sm text-slate-400 py-3">No licenses yet.</li>}
        {licenses.map((l) => (
          <li key={l.license_id}>
            <button onClick={() => onOpenLicense(l.license_id)} className="w-full flex items-center gap-3 p-2 rounded-2xl hover:bg-slate-50 text-left">
              <DaysBadge lic={l} />
              <div className="min-w-0 flex-1">
                <div className="font-semibold text-slate-900 truncate">{l.license_type}</div>
                <div className="text-xs text-slate-500">{l.authority} · {fmtDate(l.expiry_date)}</div>
              </div>
              <ChevronRight className="w-4 h-4 text-slate-300" />
            </button>
          </li>
        ))}
      </ul>
      <DeleteButton
        label="Delete client"
        confirmText={`Delete ${client.company_name} and its ${licenses.length} license${licenses.length === 1 ? '' : 's'}? This cannot be undone.`}
        onConfirm={() => onDelete(client.client_id)}
        toast={toast}
      />
    </Modal>
  );
}

export function AddClientModal({ onClose, onSubmit }) {
  const [c, setC] = useState({ company_name: '', contact_name: '', contact_email: '', subscription_tier: 'BASIC', account_manager_tg: '' });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const set = (k) => (e) => setC({ ...c, [k]: e.target.value });
  return (
    <Modal title="Add client" onClose={onClose}>
      <form
        className="space-y-4"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setErr('');
          try { await onSubmit(c); } catch (x) { setErr([x.message, ...(x.details || [])].join(' ')); setBusy(false); }
        }}
      >
        <Field label="Company name"><input required autoFocus className={inputCls} value={c.company_name} onChange={set('company_name')} /></Field>
        <div className="grid sm:grid-cols-2 gap-4">
          <Field label="Contact person"><input required className={inputCls} value={c.contact_name} onChange={set('contact_name')} /></Field>
          <Field label="Contact email" hint="Reminders go here"><input required type="email" className={inputCls} value={c.contact_email} onChange={set('contact_email')} /></Field>
        </div>
        <div className="grid sm:grid-cols-2 gap-4">
          <Field label="Plan">
            <select className={inputCls} value={c.subscription_tier} onChange={set('subscription_tier')}><option>BASIC</option><option>PRO</option><option>ENTERPRISE</option></select>
          </Field>
          <Field label="Account manager" hint="Telegram handle, optional"><input className={inputCls} placeholder="@handle" value={c.account_manager_tg} onChange={set('account_manager_tg')} /></Field>
        </div>
        {err && <p className="text-sm text-rose-600 bg-rose-50 rounded-xl px-3 py-2">{err}</p>}
        <Button disabled={busy} className="w-full">{busy ? 'Saving…' : 'Add client'}</Button>
      </form>
    </Modal>
  );
}

export function AddLicenseModal({ clients, presetClient, onClose, onSubmit }) {
  const [l, setL] = useState({ client_id: presetClient || '', license_type: '', authority: '', license_number: '', expiry_date: '' });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const set = (k) => (e) => setL({ ...l, [k]: e.target.value });
  return (
    <Modal title="Add license" onClose={onClose}>
      <form
        className="space-y-4"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setErr('');
          try { await onSubmit(l); } catch (x) { setErr([x.message, ...(x.details || [])].join(' ')); setBusy(false); }
        }}
      >
        <Field label="Client">
          <select required className={inputCls} value={l.client_id} onChange={set('client_id')}>
            <option value="">Choose a client…</option>
            {clients.map((c) => <option key={c.client_id} value={c.client_id}>{c.company_name}</option>)}
          </select>
        </Field>
        <Field label="License name"><input required className={inputCls} placeholder="e.g. Fire Safety Certificate" value={l.license_type} onChange={set('license_type')} /></Field>
        <div className="grid sm:grid-cols-2 gap-4">
          <Field label="Authority"><input required className={inputCls} placeholder="e.g. BOMBA" value={l.authority} onChange={set('authority')} /></Field>
          <Field label="License number"><input required className={inputCls} value={l.license_number} onChange={set('license_number')} /></Field>
        </div>
        <Field label="Expiry date"><input required type="date" className={inputCls} value={l.expiry_date} onChange={set('expiry_date')} /></Field>
        {err && <p className="text-sm text-rose-600 bg-rose-50 rounded-xl px-3 py-2">{err}</p>}
        <Button disabled={busy} className="w-full">{busy ? 'Saving…' : 'Add license'}</Button>
      </form>
    </Modal>
  );
}

export function AddMenuModal({ onClose, onClient, onLicense, onImport }) {
  const opts = [
    { icon: UserPlus, title: 'Client', text: 'A company you manage licenses for', fn: onClient },
    { icon: FilePlus2, title: 'License', text: 'One license with its expiry date', fn: onLicense },
    { icon: Upload, title: 'Import many', text: 'Paste rows from a spreadsheet', fn: onImport }
  ];
  return (
    <Modal title="Add new" onClose={onClose}>
      <ul className="space-y-2">
        {opts.map((o) => (
          <li key={o.title}>
            <button onClick={o.fn} className="w-full flex items-center gap-3 p-3 rounded-2xl border border-slate-200 hover:border-indigo-300 hover:bg-indigo-50/40 text-left transition">
              <div className="w-11 h-11 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center"><o.icon className="w-5 h-5" /></div>
              <div><div className="font-bold text-slate-900">{o.title}</div><div className="text-sm text-slate-500">{o.text}</div></div>
              <ChevronRight className="w-4 h-4 text-slate-300 ml-auto" />
            </button>
          </li>
        ))}
      </ul>
    </Modal>
  );
}
