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
import { LicenseModal, ClientModal, AddClientModal, AddLicenseModal, AddMenuModal, EmailModal } from './Modals.jsx';

const TABS = [
  { id: 'home', label: 'Overview', icon: LayoutDashboard },
  { id: 'licenses', label: 'Licenses', icon: FileText },
  { id: 'clients', label: 'Clients', icon: Building2 },
  { id: 'activity', label: 'Activity', icon: Bell },
  { id: 'setup', label: 'Setup', icon: Rocket }
];

// ============================================================================
// INITIAL DUMMY DATA (Aligned with Reference Date: Dec 8, 2026)
// ============================================================================
const INITIAL_CLIENTS = [
  {
    client_id: 'CL-001',
    company_name: 'Apex Logistics Sdn Bhd',
    contact_name: 'Sarah Lim',
    contact_email: 'sarah.lim@apexlogistics.example.com',
    subscription_tier: 'PRO',
    subscription_status: 'ACTIVE',
    account_manager_tg: '@amir_ops'
  },
  {
    client_id: 'CL-002',
    company_name: 'Klang Valley Manufacturing',
    contact_name: 'Rajesh Kumar',
    contact_email: 'compliance@kvmfg.example.com',
    subscription_tier: 'ENTERPRISE',
    subscription_status: 'ACTIVE',
    account_manager_tg: '@mei_account'
  },
  {
    client_id: 'CL-003',
    company_name: 'Bintang Retail Group',
    contact_name: 'Jason Tan',
    contact_email: 'jason@bintangretail.example.com',
    subscription_tier: 'BASIC',
    subscription_status: 'SUSPENDED',
    account_manager_tg: '@amir_ops'
  },
  {
    client_id: 'CL-004',
    company_name: 'Penang Tech Foundry',
    contact_name: 'Dr. Elaine Wong',
    contact_email: 'elaine.w@penangfoundry.example.com',
    subscription_tier: 'ENTERPRISE',
    subscription_status: 'ACTIVE',
    account_manager_tg: '@mei_account'
  }
];

const INITIAL_LICENSES = [
  {
    license_id: 'LIC-1001',
    client_id: 'CL-001',
    license_type: 'Operating & Fleet Permit',
    authority: 'APAD',
    license_number: 'APAD-2025-88921',
    expiry_date: '2027-02-06', // ~60 days from Dec 8, 2026
    renewal_status: 'PENDING',
    alerts_sent: ['90D']
  },
  {
    license_id: 'LIC-1002',
    client_id: 'CL-002',
    license_type: 'Manufacturing & Safety Certificate',
    authority: 'DOSH',
    license_number: 'DOSH-KV-4410',
    expiry_date: '2026-12-22', // 14 days from Dec 8, 2026
    renewal_status: 'PENDING',
    alerts_sent: ['90D', '60D', '30D']
  },
  {
    license_id: 'LIC-1003',
    client_id: 'CL-002',
    license_type: 'Fire Safety Certificate (FC)',
    authority: 'BOMBA',
    license_number: 'BMB-99201',
    expiry_date: '2027-01-07', // 30 days from Dec 8, 2026
    renewal_status: 'RENEWAL_IN_PROGRESS',
    alerts_sent: ['90D', '60D']
  },
  {
    license_id: 'LIC-1004',
    client_id: 'CL-003',
    license_type: 'Premise & Signboard License',
    authority: 'DBKL',
    license_number: 'DBKL-PR-7741',
    expiry_date: '2026-12-11', // 3 days from Dec 8, 2026 (Client SUSPENDED)
    renewal_status: 'PENDING',
    alerts_sent: []
  },
  {
    license_id: 'LIC-1005',
    client_id: 'CL-004',
    license_type: 'Scheduled Waste Storage Permit',
    authority: 'DOE',
    license_number: 'JAS-PG-3019',
    expiry_date: '2026-12-11', // 3 days from Dec 8, 2026
    renewal_status: 'PENDING',
    alerts_sent: ['90D', '60D', '30D', '14D']
  }
];

// ============================================================================
// MAIN APPLICATION COMPONENT
// ============================================================================
export default function App() {
  // Simulated "Current Date" so user can fast-forward time and test thresholds
  const [simulatedDate, setSimulatedDate] = useState('2026-12-08');
  const [clients, setClients] = useState(INITIAL_CLIENTS);
  const [licenses, setLicenses] = useState(INITIAL_LICENSES);

  // Dispatched notifications state
  const [emailOutbox, setEmailOutbox] = useState([]);
  const [telegramFeed, setTelegramFeed] = useState([
    {
      id: 'tg-init-1',
      timestamp: '08:30 AM',
      license_id: 'LIC-1002',
      stage: '30D',
      company: 'Klang Valley Manufacturing',
      license_type: 'Manufacturing & Safety Certificate',
      authority: 'DOSH',
      daysLeft: 30,
      manager: '@mei_account',
      acknowledged: true,
      snoozed: false
    }
  ]);
  const [executionLogs, setExecutionLogs] = useState([
    {
      time: 'System Ready',
      type: 'info',
      message: 'Evaluator engine initialized with dummy dataset. Click "Run Daily Cron Check" to process due reminders.'
    }
  ]);

  // UI Tabs & Modals
  const [tab, setTab] = useState('home');
  const [licFilter, setLicFilter] = useState('all');
  const [modal, setModal] = useState(null); // { type, id?, mail?, client? }
  const [toastState, setToastState] = useState(null);
  const [config, setConfig] = useState(null);
  const [importing, setImporting] = useState(false);
  const [isResetting, setIsResetting] = useState(false);
  const [isRunning, setIsRunning] = useState(false);

  // 'loading' | 'dummy' (no API, in-memory sandbox) | 'live' (Neon via /api) | 'locked' (needs password)
  const [mode, setMode] = useState('loading');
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
      setTelegramFeed([]);
      setEmailOutbox([]);
      setExecutionLogs([{ time: new Date().toLocaleTimeString(), type: 'info', message: `Loaded ${data.clients.length} clients and ${data.licenses.length} licenses from the database.` }]);
      setConfig(data.config || null);
      setMode('live');
    } catch (e) {
      if (e.code === 'UNAUTH') {
        setAuthError(getPassword() ? 'Wrong password.' : '');
        setMode('locked');
      } else if (e.code === 'NO_API') {
        setMode('dummy');
      } else {
        setMode('dummy');
        logLine('halt', `Database unavailable, using dummy data: ${e.message}`);
      }
    }
  };

  useEffect(() => {
    loadLive();
  }, []);

  // Enrich licenses with client details, days left, and evaluated stage
  const enrichedLicenses = useMemo(() => {
    return licenses.map((lic) => {
      const client = clients.find((c) => c.client_id === lic.client_id);
      const daysLeft = calculateDaysRemaining(lic.expiry_date, simulatedDate);
      const stage = getStageForDays(daysLeft);
      const alreadySent = stage ? lic.alerts_sent.includes(stage.code) : false;

      // Determine eligibility
      let eligibility = 'MONITORING';
      if (client?.subscription_status !== 'ACTIVE') {
        eligibility = 'SKIPPED_INACTIVE_SUB';
      } else if (lic.renewal_status === 'RENEWED') {
        eligibility = 'COMPLETED';
      } else if (!stage) {
        eligibility = 'OUTSIDE_WINDOW';
      } else if (alreadySent) {
        eligibility = 'ALREADY_NOTIFIED';
      } else {
        eligibility = 'DUE_FOR_ALERT';
      }

      return {
        ...lic,
        client,
        daysLeft,
        stage,
        alreadySent,
        eligibility
      };
    });
  }, [licenses, clients, simulatedDate]);

  // ==========================================================================
  // CORE CRON EVALUATOR ENGINE SIMULATION
  // ==========================================================================
  const runLivePreview = async () => {
    setIsRunning(true);
    try {
      const out = await api(`/api/cron?date=${simulatedDate}`);
      const lines = [{ time: new Date().toLocaleTimeString(), type: 'header', message: `--- Dry-run against database for ${out.asOf} (nothing is sent) ---` }];
      for (const a of out.actions) {
        const ch = [a.email ? `email ${a.email}` : null, a.telegram ? 'telegram' : null].filter(Boolean).join(' + ') || 'no channel';
        lines.push({
          time: new Date().toLocaleTimeString(),
          type: a.result === 'WOULD_SEND' ? 'success' : a.emailHalted ? 'halt' : 'skip',
          message: `[${a.result}] ${a.license_id} ${a.company} (${a.daysLeft}d${a.stage ? `, stage ${a.stage}` : ''})${a.result === 'WOULD_SEND' ? ` -> ${ch}${a.emailHalted ? ' (email halted: renewal in progress)' : ''}` : ''}`
        });
      }
      setExecutionLogs((prev) => [...lines.reverse(), ...prev]);
    } catch (e) {
      logLine('halt', `Cron preview failed: ${e.message}`);
    } finally {
      setIsRunning(false);
    }
  };

  const handleRunCron = () => {
    if (live) return runLivePreview();
    setIsRunning(true);
    setTimeout(() => {
      runCronEvaluator();
      setIsRunning(false);
    }, 800);
  };

  const runCronEvaluator = () => {
    const nowTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    const newLogs = [];
    const newEmails = [];
    const newTgAlerts = [];
    const updatedLicenses = [...licenses];

    newLogs.push({
      time: nowTime,
      type: 'header',
      message: `--- Running Cron Evaluation for Date: ${simulatedDate} ---`
    });

    enrichedLicenses.forEach((item, idx) => {
      // 1. Subscription Gate
      if (item.client?.subscription_status !== 'ACTIVE') {
        newLogs.push({
          time: nowTime,
          type: 'skip',
          message: `[SKIP] ${item.license_id} (${item.client?.company_name}) — Subscription is ${item.client?.subscription_status}.`
        });
        return;
      }

      // 2. Renewed Gate
      if (item.renewal_status === 'RENEWED') {
        newLogs.push({
          time: nowTime,
          type: 'skip',
          message: `[OK] ${item.license_id} — Already marked RENEWED.`
        });
        return;
      }

      // 3. Threshold Evaluation
      if (!item.stage) {
        newLogs.push({
          time: nowTime,
          type: 'info',
          message: `[WAIT] ${item.license_id} (${item.daysLeft}d left) — Outside 90-day notification window.`
        });
        return;
      }

      // 4. Idempotency Check
      if (item.alreadySent) {
        newLogs.push({
          time: nowTime,
          type: 'skip',
          message: `[IDEMPOTENT] ${item.license_id} — Stage ${item.stage.code} already dispatched.`
        });
        return;
      }

      // 5. Dispatch Channels
      let dispatchedAny = false;

      // 5a. Client Email Check
      if (item.stage.sendEmail) {
        if (item.renewal_status === 'RENEWAL_IN_PROGRESS' && item.stage.haltOnInProgress) {
          newLogs.push({
            time: nowTime,
            type: 'halt',
            message: `[EMAIL HALTED] ${item.license_id} — Client status is RENEWAL_IN_PROGRESS (Stage ${item.stage.code}).`
          });
        } else {
          newEmails.push({
            id: `EM-${Date.now()}-${idx}`,
            timestamp: `${simulatedDate} ${nowTime}`,
            to: item.client.contact_email,
            contactName: item.client.contact_name,
            company: item.client.company_name,
            license_id: item.license_id,
            license_type: item.license_type,
            authority: item.authority,
            license_number: item.license_number,
            expiry_date: item.expiry_date,
            daysLeft: item.daysLeft,
            stage: item.stage
          });
          dispatchedAny = true;
          newLogs.push({
            time: nowTime,
            type: 'success',
            message: `[EMAIL SENT] To ${item.client.contact_email} | ${item.license_id} | Stage ${item.stage.code} (${item.daysLeft}d left)`
          });
        }
      }

      // 5b. Internal Telegram Check
      if (item.stage.sendTelegram) {
        newTgAlerts.push({
          id: `TG-${Date.now()}-${idx}`,
          timestamp: nowTime,
          license_id: item.license_id,
          stage: item.stage.code,
          urgency: item.stage.urgency,
          company: item.client.company_name,
          license_type: item.license_type,
          authority: item.authority,
          daysLeft: item.daysLeft,
          manager: item.client.account_manager_tg,
          renewal_status: item.renewal_status,
          acknowledged: false,
          snoozed: false
        });
        dispatchedAny = true;
        newLogs.push({
          time: nowTime,
          type: 'telegram',
          message: `[TELEGRAM ALERT] Pinged ${item.client.account_manager_tg} for ${item.license_id} (Stage ${item.stage.code})`
        });
      }

      // 6. Persist Idempotency Log
      if (dispatchedAny) {
        updatedLicenses[idx] = {
          ...updatedLicenses[idx],
          alerts_sent: [...updatedLicenses[idx].alerts_sent, item.stage.code]
        };
      }
    });

    setLicenses(updatedLicenses);
    if (newEmails.length > 0) {
      setEmailOutbox((prev) => [...newEmails, ...prev]);
    }
    if (newTgAlerts.length > 0) {
      setTelegramFeed((prev) => [...newTgAlerts, ...prev]);
    }
    setExecutionLogs((prev) => [...newLogs, ...prev]);
  };

  // ==========================================================================
  // INTERACTIVE ACTIONS (Client Status, License Status, Time Travel)
  // ==========================================================================
  const toggleSubscription = (clientId) => {
    if (live) {
      const current = clients.find((c) => c.client_id === clientId);
      const next = current.subscription_status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE';
      api('/api/clients', { method: 'PATCH', body: { client_id: clientId, subscription_status: next } })
        .then(loadLive)
        .catch((e) => logLine('halt', `Could not update subscription: ${e.message}`));
      return;
    }
    setClients((prev) =>
      prev.map((c) =>
        c.client_id === clientId
          ? { ...c, subscription_status: c.subscription_status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE' }
          : c
      )
    );
  };

  const updateRenewalStatus = (licenseId, newStatus) => {
    setLicenses((prev) =>
      prev.map((l) => (l.license_id === licenseId ? { ...l, renewal_status: newStatus } : l))
    );
    if (live) {
      api('/api/licenses', { method: 'PATCH', body: { license_id: licenseId, renewal_status: newStatus } }).catch((e) => {
        logLine('halt', `Could not save renewal status: ${e.message}`);
        loadLive();
      });
    }
  };

  const addClient = async (data) => {
    if (live) {
      await api('/api/clients', { method: 'POST', body: data });
      await loadLive();
    } else {
      setClients((prev) => [...prev, { ...data, client_id: `CL-${String(prev.length + 1).padStart(3, '0')}`, subscription_status: 'ACTIVE' }]);
    }
  };

  const addLicenses = async (items) => {
    if (live) {
      await api('/api/licenses', { method: 'POST', body: items.length === 1 ? items[0] : { licenses: items } });
      await loadLive();
    } else {
      setLicenses((prev) => [
        ...prev,
        ...items.map((l, i) => ({ ...l, license_id: `LIC-${1000 + prev.length + i + 1}`, renewal_status: 'PENDING', alerts_sent: [] }))
      ]);
    }
  };

  const resetPrototype = () => {
    setIsResetting(true);
    setTimeout(() => setIsResetting(false), 800);
    if (live) {
      loadLive();
      return;
    }
    setSimulatedDate('2026-12-08');
    setClients(INITIAL_CLIENTS);
    setLicenses(INITIAL_LICENSES);
    setEmailOutbox([]);
    setTelegramFeed([
      {
        id: 'tg-init-1',
        timestamp: '08:30 AM',
        license_id: 'LIC-1002',
        stage: '30D',
        company: 'Klang Valley Manufacturing',
        license_type: 'Manufacturing & Safety Certificate',
        authority: 'DOSH',
        daysLeft: 30,
        manager: '@mei_account',
        acknowledged: true,
        snoozed: false
      }
    ]);
    setExecutionLogs([
      {
        time: 'Reset',
        type: 'info',
        message: 'Prototype reset to initial dummy dataset (2026-12-08).'
      }
    ]);
  };

  const advanceDays = (daysToAdd) => {
    const current = new Date(simulatedDate + 'T00:00:00');
    current.setDate(current.getDate() + daysToAdd);
    setSimulatedDate(current.toISOString().split('T')[0]);
  };

  const handleTelegramAction = (alertId, actionType, licenseId) => {
    setTelegramFeed((prev) =>
      prev.map((item) => {
        if (item.id !== alertId) return item;
        if (actionType === 'IN_PROGRESS') {
          updateRenewalStatus(licenseId, 'RENEWAL_IN_PROGRESS');
          return { ...item, acknowledged: true, renewal_status: 'RENEWAL_IN_PROGRESS' };
        }
        if (actionType === 'RENEWED') {
          updateRenewalStatus(licenseId, 'RENEWED');
          return { ...item, acknowledged: true, renewal_status: 'RENEWED' };
        }
        if (actionType === 'SNOOZE') {
          return { ...item, snoozed: true };
        }
        return item;
      })
    );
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
    { id: 'db', title: 'Connect the database', text: 'Your clients and licenses are saved here so they survive refreshes.', done: live, vars: ['DATABASE_URL'] },
    { id: 'client', title: 'Add your first client', text: 'The company whose licenses you track, with the contact who receives reminders.', done: clients.length > 0, action: 'client', actionLabel: 'Add client' },
    { id: 'license', title: 'Add their licenses', text: 'Name, authority, number and expiry date. You can also bulk import.', done: licenses.length > 0, action: 'license', actionLabel: 'Add license' },
    { id: 'email', title: 'Connect email', text: 'Reminders are sent through a Gmail account using an app password.', done: Boolean(config?.email), vars: ['GMAIL_USER', 'GMAIL_APP_PASSWORD'] },
    { id: 'tg', title: 'Connect Telegram', text: 'Alerts your account managers from the 60-day stage.', done: Boolean(config?.telegram), optional: true, vars: ['TELEGRAM_BOT_TOKEN', 'TELEGRAM_CHAT_ID'] },
    { id: 'live', title: 'Turn on sending', text: 'The daily job starts in dry-run mode and only logs. Set DRY_RUN to false to send.', done: live && config ? !config.dryRun : false, vars: ['DRY_RUN=false'] }
  ];

  const closeModal = () => setModal(null);
  const openLicense = (id) => setModal({ type: 'license', id });
  const openClient = (id) => setModal({ type: 'client', id });

  const importRows = async (rows) => {
    setImporting(true);
    try {
      await addLicenses(rows);
      toast(`${rows.length} license${rows.length === 1 ? '' : 's'} imported`);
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
          <Chip tone={live ? 'emerald' : 'amber'} className="hidden xs:inline-flex sm:inline-flex">{live ? 'Live' : 'Sandbox'}</Chip>

          <nav className="hidden md:flex items-center gap-1 ml-6">
            {TABS.map((t) => (
              <button key={t.id} onClick={() => goTo(t.id)} className={`flex items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-semibold transition ${tab === t.id ? 'bg-indigo-50 text-indigo-700' : 'text-slate-500 hover:text-slate-800 hover:bg-slate-50'}`}>
                <t.icon className="w-4 h-4" />{t.label}
              </button>
            ))}
          </nav>

          <div className="ml-auto flex items-center gap-2">
            <button
              onClick={resetPrototype}
              disabled={isResetting}
              title={live ? 'Reload from database' : 'Reset sandbox data'}
              aria-label={live ? 'Reload from database' : 'Reset sandbox data'}
              className="p-2.5 rounded-xl text-slate-500 hover:bg-slate-100 transition"
            >
              <RefreshCw className={`w-4 h-4 ${isResetting ? 'animate-spin' : ''}`} />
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
            live={live}
            simulatedDate={simulatedDate}
            setSimulatedDate={setSimulatedDate}
            advanceDays={advanceDays}
            onRun={handleRunCron}
            isRunning={isRunning}
            emailOutbox={emailOutbox}
            telegramFeed={telegramFeed}
            logs={executionLogs}
            onTelegramAction={handleTelegramAction}
            onOpenEmail={(m) => setModal({ type: 'email', mail: m })}
          />
        )}
        {tab === 'setup' && (
          <Setup
            steps={steps}
            live={live}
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
        <LicenseModal lic={modalLic} live={live} onClose={closeModal} onRenewal={updateRenewalStatus} onOpenClient={openClient} toast={toast} />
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
        />
      )}
      {modal?.type === 'email' && <EmailModal mail={modal.mail} onClose={closeModal} />}

      <Toast toast={toastState} />
    </div>
  );
}
