import React, { useState } from 'react';
import { UserPlus, FilePlus2, Upload } from 'lucide-react';

const field = 'w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500';
const label = 'block text-[11px] font-medium text-slate-400 mb-1';
const CSV_HEADER = 'client_id,license_type,authority,license_number,expiry_date';

function parseCsv(text) {
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  if (lines.length === 0) return [];
  const first = lines[0].toLowerCase().replace(/\s/g, '');
  const rows = first === CSV_HEADER ? lines.slice(1) : lines;
  return rows.map((line) => {
    const [client_id, license_type, authority, license_number, expiry_date] = line.split(',').map((c) => c.trim());
    return { client_id, license_type, authority, license_number, expiry_date };
  });
}

export default function DataTab({ clients, live, onAddClient, onAddLicenses }) {
  const [c, setC] = useState({ company_name: '', contact_name: '', contact_email: '', subscription_tier: 'BASIC', account_manager_tg: '' });
  const [l, setL] = useState({ client_id: '', license_type: '', authority: '', license_number: '', expiry_date: '' });
  const [csv, setCsv] = useState('');
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);

  const run = async (fn, ok) => {
    setBusy(true);
    setMsg(null);
    try {
      await fn();
      setMsg({ ok: true, text: ok });
    } catch (e) {
      setMsg({ ok: false, text: [e.message, ...(e.details || [])].join(' ') });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      {!live && (
        <div className="text-xs text-amber-300 bg-amber-500/10 border border-amber-500/30 rounded-lg px-4 py-3">
          No database connected: entries here are kept in memory and disappear on refresh.
        </div>
      )}
      {msg && (
        <div className={`text-xs rounded-lg px-4 py-3 border ${msg.ok ? 'text-emerald-300 bg-emerald-500/10 border-emerald-500/30' : 'text-rose-300 bg-rose-500/10 border-rose-500/30'}`}>
          {msg.text}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <form
          className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            run(async () => {
              await onAddClient(c);
              setC({ ...c, company_name: '', contact_name: '', contact_email: '', account_manager_tg: '' });
            }, 'Client added.');
          }}
        >
          <h3 className="text-sm font-bold text-white flex items-center gap-2"><UserPlus className="w-4 h-4 text-indigo-400" />Add client</h3>
          <div><label className={label}>Company name</label><input required className={field} value={c.company_name} onChange={(e) => setC({ ...c, company_name: e.target.value })} /></div>
          <div className="grid grid-cols-2 gap-3">
            <div><label className={label}>Contact name</label><input required className={field} value={c.contact_name} onChange={(e) => setC({ ...c, contact_name: e.target.value })} /></div>
            <div><label className={label}>Contact email</label><input required type="email" className={field} value={c.contact_email} onChange={(e) => setC({ ...c, contact_email: e.target.value })} /></div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={label}>Tier</label>
              <select className={field} value={c.subscription_tier} onChange={(e) => setC({ ...c, subscription_tier: e.target.value })}>
                <option>BASIC</option><option>PRO</option><option>ENTERPRISE</option>
              </select>
            </div>
            <div><label className={label}>Account manager (Telegram)</label><input className={field} placeholder="@handle" value={c.account_manager_tg} onChange={(e) => setC({ ...c, account_manager_tg: e.target.value })} /></div>
          </div>
          <button disabled={busy} className="bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-white text-xs font-semibold px-4 py-2 rounded-lg cursor-pointer">Add client</button>
        </form>

        <form
          className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            run(async () => {
              await onAddLicenses([l]);
              setL({ ...l, license_type: '', license_number: '', expiry_date: '' });
            }, 'License added.');
          }}
        >
          <h3 className="text-sm font-bold text-white flex items-center gap-2"><FilePlus2 className="w-4 h-4 text-indigo-400" />Add license</h3>
          <div>
            <label className={label}>Client</label>
            <select required className={field} value={l.client_id} onChange={(e) => setL({ ...l, client_id: e.target.value })}>
              <option value="">Select a client…</option>
              {clients.map((cl) => <option key={cl.client_id} value={cl.client_id}>{cl.company_name} ({cl.client_id})</option>)}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div><label className={label}>License type</label><input required className={field} value={l.license_type} onChange={(e) => setL({ ...l, license_type: e.target.value })} /></div>
            <div><label className={label}>Authority</label><input required className={field} placeholder="e.g. DOSH" value={l.authority} onChange={(e) => setL({ ...l, authority: e.target.value })} /></div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div><label className={label}>License number</label><input required className={field} value={l.license_number} onChange={(e) => setL({ ...l, license_number: e.target.value })} /></div>
            <div><label className={label}>Expiry date</label><input required type="date" className={field} value={l.expiry_date} onChange={(e) => setL({ ...l, expiry_date: e.target.value })} /></div>
          </div>
          <button disabled={busy} className="bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-white text-xs font-semibold px-4 py-2 rounded-lg cursor-pointer">Add license</button>
        </form>
      </div>

      <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-3">
        <h3 className="text-sm font-bold text-white flex items-center gap-2"><Upload className="w-4 h-4 text-indigo-400" />Bulk import licenses (CSV)</h3>
        <p className="text-xs text-slate-400">
          One license per line, columns: <code className="bg-slate-800 px-1 rounded">{CSV_HEADER}</code>. Paste from a spreadsheet saved as CSV. Add clients first and use their client ID (shown in the client dropdown above).
        </p>
        <textarea rows={6} className={`${field} font-mono`} placeholder={`${CSV_HEADER}\nCL-ABC123,Fire Certificate,BOMBA,BMB-1234,2027-03-31`} value={csv} onChange={(e) => setCsv(e.target.value)} />
        <button
          disabled={busy || !csv.trim()}
          onClick={() => run(async () => { const rows = parseCsv(csv); await onAddLicenses(rows); setCsv(''); }, 'Licenses imported.')}
          className="bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-white text-xs font-semibold px-4 py-2 rounded-lg cursor-pointer"
        >
          Import
        </button>
      </div>
    </div>
  );
}
