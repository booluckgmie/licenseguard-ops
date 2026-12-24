import React, { useState, useMemo, useEffect } from 'react';
import { ShieldCheck, LayoutDashboard, FileText, Building2, Bell, Rocket, Plus, RefreshCw } from 'lucide-react';
import { ESCALATION_STAGES, calculateDaysRemaining, getStageForDays } from './escalation.js';
import { api, getPassword, setPassword } from './api.js';
import { Toast, Chip, Button, inputCls } from './ui.jsx';
import Overview from './views/Overview.jsx';
import Licenses from './views/Licenses.jsx';
import Clients from './views/Clients.jsx';
import Activity from './views/Activity.jsx';
import Setup from './views/Setup.jsx';
import { LicenseModal, ClientModal, AddClientModal, AddLicenseModal, AddMenuModal } from './Modals.jsx';

const TABS = [
  { id: 'home', label: 'Overview', icon: LayoutDashboard },
  { id: 'licenses', label: 'Licenses', icon: FileText },
  { id: 'clients', label: 'Clients', icon: Building2 },
  { id: 'activity', label: 'Activity', icon: Bell },
  { id: 'setup', label: 'Setup', icon: Rocket }
];

const todayKL = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kuala_Lumpur' });

export default function App() {
  const [asOf, setAsOf] = useState(todayKL());
  const [clients, setClients] = useState([]);
  const [licenses, setLicenses] = useState([]);
  const [history, setHistory] = useState([]);
  const [executionLogs, setExecutionLogs] = useState([]);

  const [tab, setTab] = useState('home');
  const [licFilter, setLicFilter] = useState('all');
  const [modal, setModal] = useState(null); // { type, id?, client? }
  const [toastState, setToastState] = useState(null);
  const [config, setConfig] = useState(null);
  const [importing, setImporting] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isRunning, setIsRunning] = useState(false);

  // 'loading' | 'live' | 'locked' (needs password) | 'error' (server or database problem)
  const [mode, setMode] = useState('loading');
  const [loadError, setLoadError] = useState('');
  const [loadCode, setLoadCode] = useState('');
  const [creating, setCreating] = useState(false);
  const [pwInput, setPwInput] = useState('');
  const [authError, setAuthError] = useState('');
  const live = mode === 'live';

  const logLine = (type, message) =>
    setExecutionLogs((prev) => [{ time: new Date().toLocaleTimeString(), type, message }, ...prev]);

  const loadLive = async () => {
    try {
      const data = await api('/api/data');
      setClients(data.clients);
      setLicenses(data.licenses);
      setHistory(data.history || []);
      setConfig(data.config || null);
      setMode('live');
    } catch (e) {
      if (e.code === 'UNAUTH') {
        setAuthError(getPassword() ? 'Wrong password.' : '');
        setMode('locked');
      } else {
        setLoadError(e.code === 'NO_API' ? 'The server did not answer. If you opened this from Vercel, check that Deployment Protection is not blocking it.' : e.message);
        setLoadCode(e.code || '');
        setMode('error');
      }
    }
  };

  useEffect(() => {
    loadLive();
  }, []);

  const enrichedLicenses = useMemo(
    () =>
      licenses.map((lic) => {
        const client = clients.find((c) => c.client_id === lic.client_id);
        const daysLeft = calculateDaysRemaining(lic.expiry_date, asOf);
        const stage = getStageForDays(daysLeft);
        let eligibility = 'DUE_FOR_ALERT';
        if (client?.subscription_status !== 'ACTIVE') eligibility = 'SKIPPED_INACTIVE_SUB';
        else if (lic.renewal_status === 'RENEWED') eligibility = 'COMPLETED';
        else if (!stage) eligibility = 'OUTSIDE_WINDOW';
        else if (lic.alerts_sent.includes(stage.code)) eligibility = 'ALREADY_NOTIFIED';
        return { ...lic, client, daysLeft, stage, eligibility };
      }),
    [licenses, clients, asOf]
  );

  // Dry-run against the database: shows what the daily job would do, sends nothing.
  const handleRunCron = async () => {
    setIsRunning(true);
    try {
      const out = await api(`/api/cron?date=${asOf}`);
      const t = () => new Date().toLocaleTimeString();
      const lines = [{ time: t(), type: 'header', message: `--- Preview for ${out.asOf} (nothing is sent) ---` }];
      for (const a of out.actions) {
        const ch = [a.email ? `email ${a.email}` : null, a.telegram ? 'telegram' : null].filter(Boolean).join(' + ') || 'no channel';
        lines.push({
          time: t(),
          type: a.result === 'WOULD_SEND' ? 'success' : a.emailHalted ? 'halt' : 'skip',
          message: `[${a.result}] ${a.license_id} ${a.company} (${a.daysLeft}d${a.stage ? `, stage ${a.stage}` : ''})${a.result === 'WOULD_SEND' ? ` -> ${ch}${a.emailHalted ? ' (email halted: renewal in progress)' : ''}` : ''}`
        });
      }
      if (out.actions.length === 0) lines.push({ time: t(), type: 'info', message: 'No licenses to check yet.' });
      setExecutionLogs((prev) => [...lines.reverse(), ...prev]);
    } catch (e) {
      logLine('halt', `Preview failed: ${e.message}`);
    } finally {
      setIsRunning(false);
    }
  };

  const fail = (what) => (e) => toast(`${what}: ${e.message}`, false);

  const toggleSubscription = (clientId) => {
    const current = clients.find((c) => c.client_id === clientId);
    const next = current.subscription_status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE';
    api('/api/clients', { method: 'PATCH', body: { client_id: clientId, subscription_status: next } }).then(loadLive).catch(fail('Could not update client'));
  };

  const updateRenewalStatus = (licenseId, newStatus) => {
    setLicenses((prev) => prev.map((l) => (l.license_id === licenseId ? { ...l, renewal_status: newStatus } : l)));
    api('/api/licenses', { method: 'PATCH', body: { license_id: licenseId, renewal_status: newStatus } }).catch((e) => {
      toast(`Could not save: ${e.message}`, false);
      loadLive();
    });
  };

  const addClient = async (data) => {
    await api('/api/clients', { method: 'POST', body: data });
    await loadLive();
  };

  const addLicenses = async (items) => {
    await api('/api/licenses', { method: 'POST', body: items.length === 1 ? items[0] : { licenses: items } });
    await loadLive();
  };

  const deleteLicense = async (id) => {
    await api('/api/licenses', { method: 'DELETE', body: { license_id: id } });
    await loadLive();
  };

  const deleteClient = async (id) => {
    await api('/api/clients', { method: 'DELETE', body: { client_id: id } });
    await loadLive();
  };

  const refresh = async () => {
    setIsRefreshing(true);
    await loadLive();
    setTimeout(() => setIsRefreshing(false), 400);
  };

  const advanceDays = (n) => {
    const d = new Date(asOf + 'T00:00:00');
    d.setDate(d.getDate() + n);
    setAsOf(d.toLocaleDateString('en-CA'));
  };

  const toast = (text, ok = true) => {
    setToastState({ text, ok });
    clearTimeout(toast.t);
    toast.t = setTimeout(() => setToastState(null), 3500);
  };

  const dueAlertsCount = enrichedLicenses.filter((l) => l.eligibility === 'DUE_FOR_ALERT').length;

  const goTo = (t, filter) => {
    if (filter) setLicFilter(filter);
    else if (t === 'licenses') setLicFilter('all');
    setTab(t);
    window.scrollTo({ top: 0 });
  };

  const steps = [
    { id: 'client', title: 'Add your first client', text: 'The company whose licenses you track, with the contact who receives reminders.', done: clients.length > 0, action: 'client', actionLabel: 'Add client' },
    { id: 'license', title: 'Add their licenses', text: 'Name, authority, number and expiry date. You can also bulk import.', done: licenses.length > 0, action: 'license', actionLabel: 'Add license' },
    { id: 'email', title: 'Connect email', text: 'Reminders are sent through a Gmail account using an app password.', done: Boolean(config?.email), vars: ['GMAIL_USER', 'GMAIL_APP_PASSWORD'] },
    { id: 'tg', title: 'Connect Telegram', text: 'Alerts your account managers from the 60-day stage.', done: Boolean(config?.telegram), optional: true, vars: ['TELEGRAM_BOT_TOKEN', 'TELEGRAM_CHAT_ID'] },
    { id: 'live', title: 'Turn on sending', text: 'The daily job starts in dry-run mode and only logs. Set DRY_RUN to false to send.', done: config ? !config.dryRun : false, vars: ['DRY_RUN=false'] }
  ];

  const closeModal = () => setModal(null);
  const openLicense = (id) => setModal({ type: 'license', id });
  const openClient = (id) => setModal({ type: 'client', id });

  const importRows = async (kind, rows) => {
    setImporting(true);
    try {
      if (kind === 'clients') {
        const list = rows.map(([company_name, contact_name, contact_email, tier, account_manager_tg]) => ({
          company_name, contact_name, contact_email,
          subscription_tier: (tier || 'BASIC').toUpperCase(),
          account_manager_tg: account_manager_tg || ''
        }));
        await api('/api/clients', { method: 'POST', body: { clients: list } });
        await loadLive();
        toast(`${list.length} client${list.length === 1 ? '' : 's'} imported`);
      } else {
        const byName = new Map(clients.map((c) => [c.company_name.trim().toLowerCase(), c.client_id]));
        const unknown = new Set();
        const list = rows.map(([company, license_type, authority, license_number, expiry_date]) => {
          const client_id = byName.get((company || '').trim().toLowerCase());
          if (!client_id) unknown.add(company || '(blank)');
          return { client_id, license_type, authority, license_number, expiry_date };
        });
        if (unknown.size) throw Object.assign(new Error(`Unknown company: ${[...unknown].slice(0, 5).join(', ')}. Import clients first and match the name exactly.`));
        await addLicenses(list);
        toast(`${list.length} license${list.length === 1 ? '' : 's'} imported`);
      }
      return true;
    } catch (e) {
      toast([e.message, ...(e.details || [])].join(' '), false);
      return false;
    } finally {
      setImporting(false);
    }
  };

  if (mode === 'loading') {
    return (
      <div className="min-h-dvh flex items-center justify-center bg-gradient-to-br from-indigo-600 to-fuchsia-500">
        <ShieldCheck className="w-12 h-12 text-white animate-pulse" />
      </div>
    );
  }

  if (mode === 'error') {
    return (
      <div className="min-h-dvh flex items-center justify-center p-5 bg-gradient-to-br from-indigo-600 via-violet-600 to-fuchsia-500">
        <div className="w-full max-w-sm bg-white rounded-3xl p-6 shadow-2xl space-y-4 animate-pop">
          <h1 className="text-xl font-extrabold text-slate-900">Can’t load your data</h1>
          <p className="text-sm text-slate-600">{loadError}</p>
          {loadCode === 'NO_TABLES' && (
            <Button
              className="w-full"
              disabled={creating}
              onClick={async () => {
                setCreating(true);
                try {
                  await api('/api/setup', { method: 'POST' });
                  setMode('loading');
                  await loadLive();
                } catch (e) {
                  setLoadError(e.message);
                  setLoadCode('');
                } finally {
                  setCreating(false);
                }
              }}
            >
              {creating ? 'Creating…' : 'Create the tables'}
            </Button>
          )}
          <Button variant={loadCode === 'NO_TABLES' ? 'ghost' : 'primary'} className="w-full" onClick={() => { setMode('loading'); loadLive(); }}>Try again</Button>
        </div>
      </div>
    );
  }

  if (mode === 'locked') {
    return (
      <div className="min-h-dvh flex items-center justify-center p-5 bg-gradient-to-br from-indigo-600 via-violet-600 to-fuchsia-500">
        <form
          className="w-full max-w-sm bg-white rounded-3xl p-6 shadow-2xl space-y-4 animate-pop"
          onSubmit={(e) => {
            e.preventDefault();
            setPassword(pwInput);
            setMode('loading');
            loadLive();
          }}
        >
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-indigo-500 to-fuchsia-500 flex items-center justify-center shadow-lg shadow-indigo-500/30">
            <ShieldCheck className="w-7 h-7 text-white" />
          </div>
          <div>
            <h1 className="text-xl font-extrabold text-slate-900">LicenseGuard Ops</h1>
            <p className="text-sm text-slate-500">Enter the team password to continue.</p>
          </div>
          <input type="password" autoFocus placeholder="Password" value={pwInput} onChange={(e) => setPwInput(e.target.value)} className={inputCls} />
          {authError && <p className="text-sm text-rose-600">{authError}</p>}
          <Button className="w-full">Unlock</Button>
        </form>
      </div>
    );
  }

  const licById = (id) => enrichedLicenses.find((l) => l.license_id === id);
  const modalLic = modal?.type === 'license' ? licById(modal.id) : null;
  const modalClient = modal?.type === 'client' ? clients.find((c) => c.client_id === modal.id) : null;

  return (
    <div className="min-h-dvh bg-gradient-to-br from-slate-50 via-indigo-50/50 to-violet-50">
      <header className="sticky top-0 z-30 bg-white/80 backdrop-blur-lg border-b border-slate-100 pt-[env(safe-area-inset-top)]">
        <div className="max-w-6xl mx-auto px-4 md:px-6 h-14 md:h-16 flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-500 to-fuchsia-500 flex items-center justify-center shadow-md shadow-indigo-500/30 shrink-0">
            <ShieldCheck className="w-5 h-5 text-white" />
          </div>
          <div className="font-extrabold text-slate-900 tracking-tight">LicenseGuard</div>
          {config && <Chip tone={config.dryRun ? 'amber' : 'emerald'} className="hidden sm:inline-flex">{config.dryRun ? 'Dry run' : 'Sending on'}</Chip>}

          <nav className="hidden md:flex items-center gap-1 ml-6">
            {TABS.map((t) => (
              <button key={t.id} onClick={() => goTo(t.id)} className={`flex items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-semibold transition ${tab === t.id ? 'bg-indigo-50 text-indigo-700' : 'text-slate-500 hover:text-slate-800 hover:bg-slate-50'}`}>
                <t.icon className="w-4 h-4" />{t.label}
              </button>
            ))}
          </nav>

          <div className="ml-auto flex items-center gap-2">
            <button
              onClick={refresh}
              disabled={isRefreshing}
              title="Reload"
              aria-label="Reload"
              className="p-2.5 rounded-xl text-slate-500 hover:bg-slate-100 transition"
            >
              <RefreshCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin' : ''}`} />
            </button>
            <Button aria-label="Add" onClick={() => setModal({ type: 'addMenu' })} className="py-2 px-3.5">
              <Plus className="w-4 h-4" /><span className="hidden sm:inline">Add</span>
            </Button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 md:px-6 py-5 md:py-7 pb-28 md:pb-10">
        {tab === 'home' && (
          <Overview
            items={enrichedLicenses}
            clients={clients}
            steps={steps}
            dueCount={dueAlertsCount}
            isRunning={isRunning}
            onRun={() => { handleRunCron(); setTab('activity'); }}
            onGo={goTo}
            onOpenLicense={openLicense}
            onAdd={() => setModal({ type: 'addClient' })}
          />
        )}
        {tab === 'licenses' && (
          <Licenses items={enrichedLicenses} filter={licFilter} setFilter={setLicFilter} onOpen={openLicense} onAdd={() => setModal({ type: 'addLicense' })} />
        )}
        {tab === 'clients' && (
          <Clients clients={clients} items={enrichedLicenses} onOpen={openClient} onAdd={() => setModal({ type: 'addClient' })} />
        )}
        {tab === 'activity' && (
          <Activity
            asOf={asOf}
            setAsOf={setAsOf}
            advanceDays={advanceDays}
            onRun={handleRunCron}
            isRunning={isRunning}
            history={history}
            logs={executionLogs}
          />
        )}
        {tab === 'setup' && (
          <Setup
            steps={steps}
            config={config}
            importing={importing}
            onAddClient={() => setModal({ type: 'addClient' })}
            onAddLicense={() => setModal({ type: 'addLicense' })}
            onImport={importRows}
          />
        )}
      </main>

      <nav className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-white/90 backdrop-blur-lg border-t border-slate-100 pb-[env(safe-area-inset-bottom)]">
        <div className="grid grid-cols-5">
          {TABS.map((t) => (
            <button key={t.id} onClick={() => goTo(t.id)} className={`flex flex-col items-center gap-0.5 py-2.5 text-[11px] font-semibold transition ${tab === t.id ? 'text-indigo-600' : 'text-slate-400'}`}>
              <span className={`px-4 py-1 rounded-full transition ${tab === t.id ? 'bg-indigo-50' : ''}`}><t.icon className="w-5 h-5" /></span>
              {t.label}
            </button>
          ))}
        </div>
      </nav>

      {modal?.type === 'addMenu' && (
        <AddMenuModal
          onClose={closeModal}
          onClient={() => setModal({ type: 'addClient' })}
          onLicense={() => setModal({ type: 'addLicense' })}
          onImport={() => { closeModal(); goTo('setup'); }}
        />
      )}
      {modal?.type === 'addClient' && (
        <AddClientModal
          onClose={closeModal}
          onSubmit={async (data) => {
            await addClient(data);
            closeModal();
            toast('Client added. Now add their licenses.');
          }}
        />
      )}
      {modal?.type === 'addLicense' && (
        <AddLicenseModal
          clients={clients}
          presetClient={modal.client}
          onClose={closeModal}
          onSubmit={async (data) => {
            await addLicenses([data]);
            closeModal();
            toast('License added');
          }}
        />
      )}
      {modalLic && (
        <LicenseModal lic={modalLic} onClose={closeModal} onRenewal={updateRenewalStatus} onOpenClient={openClient} toast={toast} onDelete={async (id) => { await deleteLicense(id); closeModal(); toast('License deleted'); }} />
      )}
      {modalClient && (
        <ClientModal
          client={modalClient}
          licenses={enrichedLicenses.filter((l) => l.client_id === modalClient.client_id)}
          onClose={closeModal}
          onToggle={toggleSubscription}
          onOpenLicense={openLicense}
          onAddLicense={(id) => setModal({ type: 'addLicense', client: id })}
          toast={toast}
          onDelete={async (id) => { await deleteClient(id); closeModal(); toast('Client and its licenses deleted'); }}
        />
      )}
      
      <Toast toast={toastState} />
    </div>
  );
}
