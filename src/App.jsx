import React, { useState, useMemo, useEffect } from 'react';
import {
  Bell,
  Mail,
  Send,
  ShieldCheck,
  AlertTriangle,
  Clock,
  CheckCircle2,
  Play,
  RefreshCw,
  Calendar,
  Building2,
  UserCheck,
  Filter,
  XCircle,
  Check,
  ExternalLink,
  Terminal,
  Sliders,
  Database
} from 'lucide-react';
import { ESCALATION_STAGES, calculateDaysRemaining, getStageForDays } from './escalation.js';
import { api, getPassword, setPassword } from './api.js';
import DataTab from './DataTab.jsx';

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
  const [activeTab, setActiveTab] = useState('dashboard'); // 'dashboard' | 'emails' | 'telegram' | 'cadence'
  const [selectedEmail, setSelectedEmail] = useState(null);
  const [filterStatus, setFilterStatus] = useState('ALL');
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
      setSelectedEmail(null);
      setExecutionLogs([{ time: new Date().toLocaleTimeString(), type: 'info', message: `Loaded ${data.clients.length} clients and ${data.licenses.length} licenses from the database.` }]);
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
      if (!selectedEmail) setSelectedEmail(newEmails[0]);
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
    setSelectedEmail(null);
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

  // Filtered licenses for table
  const displayedLicenses = enrichedLicenses.filter((item) => {
    if (filterStatus === 'ALL') return true;
    if (filterStatus === 'DUE') return item.eligibility === 'DUE_FOR_ALERT';
    if (filterStatus === 'CRITICAL') return item.daysLeft <= 14 && item.client?.subscription_status === 'ACTIVE';
    return true;
  });

  // Summary Metrics
  const activeSubsCount = clients.filter((c) => c.subscription_status === 'ACTIVE').length;
  const dueAlertsCount = enrichedLicenses.filter((l) => l.eligibility === 'DUE_FOR_ALERT').length;
  const criticalCount = enrichedLicenses.filter(
    (l) => l.daysLeft <= 14 && l.client?.subscription_status === 'ACTIVE' && l.renewal_status !== 'RENEWED'
  ).length;

  if (mode === 'loading') {
    return <div className="min-h-screen bg-slate-950 text-slate-400 text-sm flex items-center justify-center">Loading…</div>;
  }

  if (mode === 'locked') {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-6">
        <form
          className="w-full max-w-sm bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            setPassword(pwInput);
            setMode('loading');
            loadLive();
          }}
        >
          <div className="flex items-center gap-2 font-bold text-white"><ShieldCheck className="w-5 h-5 text-indigo-400" />LicenseGuard Ops</div>
          <input
            type="password"
            autoFocus
            placeholder="Password"
            value={pwInput}
            onChange={(e) => setPwInput(e.target.value)}
            className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-indigo-500"
          />
          {authError && <p className="text-xs text-rose-400">{authError}</p>}
          <button className="w-full bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-semibold py-2 rounded-lg cursor-pointer">Unlock</button>
        </form>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 font-sans selection:bg-indigo-500/30">
      {/* TOP NAVIGATION HEADER */}
      <header className="sticky top-0 z-30 bg-slate-900/90 backdrop-blur-md border-b border-slate-800 px-6 py-3.5">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-500 to-cyan-500 flex items-center justify-center shadow-lg shadow-indigo-500/20">
              <ShieldCheck className="w-6 h-6 text-white" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="font-bold text-lg tracking-tight text-white">LicenseGuard Ops</h1>
                <span className={`text-[11px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full border ${live ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30' : 'bg-amber-500/15 text-amber-300 border-amber-500/30'}`}>
                  {live ? 'Live data' : 'Dummy Data Sandbox'}
                </span>
              </div>
              <p className="text-xs text-slate-400">Automated Regulatory License Monitoring & Escalation Engine</p>
            </div>
          </div>

          {/* TIME SIMULATION & CRON TRIGGER CONTROLS */}
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center bg-slate-800/90 border border-slate-700 rounded-lg px-3 py-1.5 gap-2">
              <Calendar className="w-4 h-4 text-indigo-400" />
              <span className="text-xs text-slate-400">Sim Date:</span>
              <input
                type="date"
                value={simulatedDate}
                onChange={(e) => setSimulatedDate(e.target.value)}
                className="bg-transparent text-xs font-mono font-semibold text-white focus:outline-none"
              />
              <button
                onClick={() => advanceDays(7)}
                title="Fast-forward 7 days"
                className="text-[11px] px-1.5 py-0.5 rounded bg-slate-700 hover:bg-slate-600 text-slate-200 transition"
              >
                +7d
              </button>
              <button
                onClick={() => advanceDays(16)}
                title="Fast-forward 16 days"
                className="text-[11px] px-1.5 py-0.5 rounded bg-slate-700 hover:bg-slate-600 text-slate-200 transition"
              >
                +16d
              </button>
            </div>

            <button
              onClick={handleRunCron}
              disabled={isRunning}
              className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-70 disabled:cursor-wait active:scale-[0.99] text-white text-xs font-semibold px-4 py-2 rounded-lg shadow-lg shadow-indigo-600/25 transition cursor-pointer"
            >
              {isRunning ? (
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Play className="w-3.5 h-3.5 fill-current" />
              )}
              {isRunning ? 'Running…' : 'Run Daily Cron Check'}
              {dueAlertsCount > 0 && (
                <span className="ml-1 bg-white text-indigo-700 font-bold px-1.5 py-0.2 rounded-full text-[10px]">
                  {dueAlertsCount}
                </span>
              )}
            </button>

            <button
              onClick={resetPrototype}
              disabled={isResetting}
              title={live ? 'Reload from database' : 'Reset Dummy Data'}
              className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 transition cursor-pointer"
            >
              <RefreshCw className={`w-4 h-4 ${isResetting ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>
      </header>

      {/* MAIN CONTAINER */}
      <main className="max-w-7xl mx-auto px-6 py-6 space-y-6">
        {/* KPI SUMMARY STRIP */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex items-center justify-between">
            <div>
              <p className="text-xs text-slate-400 font-medium">Active Subscribers</p>
              <p className="text-2xl font-bold text-white mt-1">
                {activeSubsCount} <span className="text-xs font-normal text-slate-500">/ {clients.length} clients</span>
              </p>
            </div>
            <div className="w-10 h-10 rounded-lg bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400">
              <UserCheck className="w-5 h-5" />
            </div>
          </div>

          <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex items-center justify-between">
            <div>
              <p className="text-xs text-slate-400 font-medium">Pending Queue (Due Now)</p>
              <p className="text-2xl font-bold text-indigo-400 mt-1">{dueAlertsCount}</p>
            </div>
            <div className="w-10 h-10 rounded-lg bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center text-indigo-400">
              <Bell className="w-5 h-5" />
            </div>
          </div>

          <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex items-center justify-between">
            <div>
              <p className="text-xs text-slate-400 font-medium">Critical (&le; 14 Days)</p>
              <p className="text-2xl font-bold text-rose-400 mt-1">{criticalCount}</p>
            </div>
            <div className="w-10 h-10 rounded-lg bg-rose-500/10 border border-rose-500/20 flex items-center justify-center text-rose-400">
              <AlertTriangle className="w-5 h-5" />
            </div>
          </div>

          <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex items-center justify-between">
            <div>
              <p className="text-xs text-slate-400 font-medium">Dispatched Alerts</p>
              <p className="text-2xl font-bold text-cyan-400 mt-1">
                {emailOutbox.length} <span className="text-xs font-normal text-slate-400">Emails</span> ·{' '}
                {telegramFeed.length} <span className="text-xs font-normal text-slate-400">TG</span>
              </p>
            </div>
            <div className="w-10 h-10 rounded-lg bg-cyan-500/10 border border-cyan-500/20 flex items-center justify-center text-cyan-400">
              <Send className="w-5 h-5" />
            </div>
          </div>
        </div>

        {/* NAVIGATION TABS */}
        <div className="flex flex-wrap items-center gap-2 border-b border-slate-800 pb-3">
          <button
            onClick={() => setActiveTab('dashboard')}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition cursor-pointer ${
              activeTab === 'dashboard'
                ? 'bg-indigo-600 text-white'
                : 'bg-slate-900 text-slate-400 hover:text-white border border-slate-800'
            }`}
          >
            <ShieldCheck className="w-4 h-4" />
            License Monitor & Subscribers
          </button>

          <button
            onClick={() => setActiveTab('emails')}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition cursor-pointer ${
              activeTab === 'emails'
                ? 'bg-indigo-600 text-white'
                : 'bg-slate-900 text-slate-400 hover:text-white border border-slate-800'
            }`}
          >
            <Mail className="w-4 h-4" />
            Client Email Outbox
            <span className="px-1.5 py-0.5 text-[10px] rounded-full bg-slate-800 text-slate-200">
              {emailOutbox.length}
            </span>
          </button>

          <button
            onClick={() => setActiveTab('telegram')}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition cursor-pointer ${
              activeTab === 'telegram'
                ? 'bg-sky-600 text-white'
                : 'bg-slate-900 text-slate-400 hover:text-white border border-slate-800'
            }`}
          >
            <Send className="w-4 h-4" />
            Internal Telegram Ops Channel
            <span className="px-1.5 py-0.5 text-[10px] rounded-full bg-slate-800 text-slate-200">
              {telegramFeed.length}
            </span>
          </button>

          <button
            onClick={() => setActiveTab('cadence')}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition cursor-pointer ${
              activeTab === 'cadence'
                ? 'bg-indigo-600 text-white'
                : 'bg-slate-900 text-slate-400 hover:text-white border border-slate-800'
            }`}
          >
            <Sliders className="w-4 h-4" />
            Escalation Rules & Cadence
          </button>

          <button
            onClick={() => setActiveTab('data')}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition cursor-pointer ${
              activeTab === 'data'
                ? 'bg-indigo-600 text-white'
                : 'bg-slate-900 text-slate-400 hover:text-white border border-slate-800'
            }`}
          >
            <Database className="w-4 h-4" />
            Manage Data
          </button>
        </div>

        {activeTab === 'data' && (
          <DataTab clients={clients} live={live} onAddClient={addClient} onAddLicenses={addLicenses} />
        )}

        {/* ==================================================================== */}
        {/* TAB 1: DASHBOARD (LICENSES, SUBSCRIBERS & ENGINE CONSOLE)            */}
        {/* ==================================================================== */}
        {activeTab === 'dashboard' && (
          <div className="space-y-6">
            {/* LICENSES TABLE */}
            <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-sm font-bold text-white">Monitored Regulatory Licenses</h2>
                  <p className="text-xs text-slate-400">
                    Change renewal statuses or advance the simulation date, then click <strong>Run Daily Cron Check</strong>.
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <Filter className="w-3.5 h-3.5 text-slate-400" />
                  {['ALL', 'DUE', 'CRITICAL'].map((f) => (
                    <button
                      key={f}
                      onClick={() => setFilterStatus(f)}
                      className={`px-2.5 py-1 rounded text-xs font-medium transition cursor-pointer ${
                        filterStatus === f
                          ? 'bg-slate-700 text-white'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {f === 'ALL' ? 'All Licenses' : f === 'DUE' ? 'Due for Alert' : 'Critical (≤14d)'}
                    </button>
                  ))}
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-800 text-[11px] uppercase tracking-wider text-slate-400 bg-slate-900/50">
                      <th className="py-3 px-4">Client & Sub Status</th>
                      <th className="py-3 px-4">License & Authority</th>
                      <th className="py-3 px-4">Expiry & Countdown</th>
                      <th className="py-3 px-4">Renewal Workflow</th>
                      <th className="py-3 px-4">Sent History</th>
                      <th className="py-3 px-4">Next Engine Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/80 text-xs">
                    {displayedLicenses.map((item) => {
                      const isSubActive = item.client?.subscription_status === 'ACTIVE';
                      return (
                        <tr key={item.license_id} className="hover:bg-slate-800/30 transition">
                          {/* Client & Subscription */}
                          <td className="py-3.5 px-4">
                            <div className="font-semibold text-white">{item.client?.company_name}</div>
                            <div className="flex items-center gap-2 mt-1">
                              <button
                                onClick={() => toggleSubscription(item.client_id)}
                                title="Click to toggle subscription status"
                                className={`text-[10px] font-bold px-2 py-0.5 rounded-full border cursor-pointer transition ${
                                  isSubActive
                                    ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30 hover:bg-emerald-500/20'
                                    : 'bg-rose-500/10 text-rose-400 border-rose-500/30 hover:bg-rose-500/20'
                                }`}
                              >
                                {item.client?.subscription_status}
                              </button>
                              <span className="text-slate-500">{item.client?.account_manager_tg}</span>
                            </div>
                          </td>

                          {/* License */}
                          <td className="py-3.5 px-4">
                            <div className="font-medium text-slate-200">{item.license_type}</div>
                            <div className="text-slate-400 font-mono text-[11px] mt-0.5">
                              <span className="text-indigo-400 font-semibold">{item.authority}</span> ·{' '}
                              {item.license_number}
                            </div>
                          </td>

                          {/* Expiry & Countdown */}
                          <td className="py-3.5 px-4">
                            <div className="font-mono text-slate-200">{item.expiry_date}</div>
                            <div className="mt-1">
                              <span
                                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold ${
                                  item.daysLeft <= 3
                                    ? 'bg-rose-500/20 text-rose-300'
                                    : item.daysLeft <= 14
                                    ? 'bg-amber-500/20 text-amber-300'
                                    : item.daysLeft <= 60
                                    ? 'bg-indigo-500/20 text-indigo-300'
                                    : 'bg-slate-800 text-slate-300'
                                }`}
                              >
                                <Clock className="w-3 h-3" />
                                {item.daysLeft < 0
                                  ? `Expired ${Math.abs(item.daysLeft)}d ago`
                                  : `${item.daysLeft} days left`}
                              </span>
                            </div>
                          </td>

                          {/* Renewal Status Selector */}
                          <td className="py-3.5 px-4">
                            <select
                              value={item.renewal_status}
                              onChange={(e) => updateRenewalStatus(item.license_id, e.target.value)}
                              className="bg-slate-800 border border-slate-700 text-slate-200 text-xs rounded-lg px-2.5 py-1.5 focus:outline-none focus:border-indigo-500"
                            >
                              <option value="PENDING">PENDING</option>
                              <option value="RENEWAL_IN_PROGRESS">RENEWAL_IN_PROGRESS</option>
                              <option value="RENEWED">RENEWED</option>
                            </select>
                          </td>

                          {/* Idempotency Sent Badges */}
                          <td className="py-3.5 px-4">
                            <div className="flex flex-wrap gap-1">
                              {item.alerts_sent.length === 0 ? (
                                <span className="text-slate-500 italic">None yet</span>
                              ) : (
                                item.alerts_sent.map((code) => (
                                  <span
                                    key={code}
                                    className="px-1.5 py-0.5 rounded bg-slate-800 border border-slate-700 text-[10px] font-mono text-slate-300"
                                  >
                                    ✓ {code}
                                  </span>
                                ))
                              )}
                            </div>
                          </td>

                          {/* Engine Evaluation Preview */}
                          <td className="py-3.5 px-4">
                            {item.eligibility === 'DUE_FOR_ALERT' && (
                              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-indigo-500/15 border border-indigo-500/30 text-indigo-300 font-semibold">
                                <Bell className="w-3.5 h-3.5 animate-pulse" />
                                Ready: Stage {item.stage?.code}
                              </span>
                            )}
                            {item.eligibility === 'ALREADY_NOTIFIED' && (
                              <span className="inline-flex items-center gap-1 text-emerald-400">
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                Stage {item.stage?.code} Sent
                              </span>
                            )}
                            {item.eligibility === 'SKIPPED_INACTIVE_SUB' && (
                              <span className="inline-flex items-center gap-1 text-rose-400">
                                <XCircle className="w-3.5 h-3.5" />
                                Blocked (Inactive Sub)
                              </span>
                            )}
                            {item.eligibility === 'COMPLETED' && (
                              <span className="inline-flex items-center gap-1 text-emerald-400">
                                <Check className="w-3.5 h-3.5" />
                                Renewed & Verified
                              </span>
                            )}
                            {item.eligibility === 'OUTSIDE_WINDOW' && (
                              <span className="text-slate-500">Monitoring (&gt;90d)</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* LIVE WORKER EXECUTION CONSOLE */}
            <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
              <div className="px-4 py-2.5 bg-slate-950 border-b border-slate-800 flex items-center justify-between">
                <div className="flex items-center gap-2 text-xs font-mono text-slate-300">
                  <Terminal className="w-4 h-4 text-emerald-400" />
                  <span>worker-evaluator.log (Idempotency & Dispatch Trace)</span>
                </div>
                <span className="text-[11px] text-slate-500">DATA_SOURCE_MODE={live ? 'NEON' : 'DUMMY'}</span>
              </div>
              <div className="p-4 max-h-52 overflow-y-auto font-mono text-xs space-y-1.5 bg-slate-950/60">
                {executionLogs.map((log, i) => (
                  <div
                    key={i}
                    className={`${
                      log.type === 'header'
                        ? 'text-indigo-400 font-bold pt-1'
                        : log.type === 'success'
                        ? 'text-emerald-400'
                        : log.type === 'telegram'
                        ? 'text-sky-400'
                        : log.type === 'halt'
                        ? 'text-amber-400'
                        : log.type === 'skip'
                        ? 'text-slate-500'
                        : 'text-slate-300'
                    }`}
                  >
                    <span className="text-slate-600 mr-2">[{log.time}]</span>
                    {log.message}
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* ==================================================================== */}
        {/* TAB 2: CLIENT EMAIL OUTBOX PREVIEW                                   */}
        {/* ==================================================================== */}
        {activeTab === 'emails' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Email List */}
            <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-800">
                <h3 className="text-sm font-bold text-white">Dispatched Client Emails ({emailOutbox.length})</h3>
                <p className="text-xs text-slate-400">Select an email to inspect the HTML template</p>
              </div>
              <div className="divide-y divide-slate-800 max-h-[500px] overflow-y-auto">
                {emailOutbox.length === 0 ? (
                  <div className="p-8 text-center text-xs text-slate-500">
                    No emails sent yet. Click <strong>Run Daily Cron Check</strong> in the top bar to trigger reminders.
                  </div>
                ) : (
                  emailOutbox.map((em) => (
                    <button
                      key={em.id}
                      onClick={() => setSelectedEmail(em)}
                      className={`w-full text-left p-4 transition cursor-pointer ${
                        selectedEmail?.id === em.id ? 'bg-indigo-600/15 border-l-2 border-indigo-500' : 'hover:bg-slate-800/40'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-white">{em.company}</span>
                        <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-indigo-500/20 text-indigo-300">
                          {em.stage.code}
                        </span>
                      </div>
                      <div className="text-xs text-slate-300 mt-1 truncate">{em.license_type}</div>
                      <div className="text-[11px] text-slate-500 mt-1 flex justify-between">
                        <span>To: {em.to}</span>
                        <span>{em.daysLeft}d left</span>
                      </div>
                    </button>
                  ))
                )}
              </div>
            </div>

            {/* Email Preview Pane */}
            <div className="lg:col-span-2 bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
              {selectedEmail ? (
                <div>
                  <div className="px-6 py-4 bg-slate-950/60 border-b border-slate-800 space-y-1 text-xs">
                    <div className="flex justify-between text-slate-400">
                      <span>
                        <strong>From:</strong> compliance@licenseguard.io
                      </span>
                      <span>{selectedEmail.timestamp}</span>
                    </div>
                    <div className="text-slate-300">
                      <strong>To:</strong> {selectedEmail.contactName} &lt;{selectedEmail.to}&gt;
                    </div>
                    <div className="text-white font-semibold pt-1">
                      Subject: [{selectedEmail.stage.label}] {selectedEmail.authority} {selectedEmail.license_type} expires on{' '}
                      {selectedEmail.expiry_date}
                    </div>
                  </div>

                  {/* Simulated HTML Email Body */}
                  <div className="p-6 bg-slate-100 text-slate-800">
                    <div className="max-w-xl mx-auto bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
                      <div
                        className={`px-6 py-4 text-white font-bold flex items-center justify-between ${
                          selectedEmail.daysLeft <= 14 ? 'bg-rose-600' : 'bg-indigo-600'
                        }`}
                      >
                        <span>LicenseGuard Compliance Reminder</span>
                        <span className="text-xs uppercase tracking-wider bg-white/20 px-2.5 py-1 rounded">
                          {selectedEmail.daysLeft} Days Remaining
                        </span>
                      </div>
                      <div className="p-6 space-y-4 text-sm leading-relaxed">
                        <p>Dear <strong>{selectedEmail.contactName}</strong>,</p>
                        <p>
                          This is an automated compliance notification for <strong>{selectedEmail.company}</strong>. Your
                          regulatory license is approaching its expiration date:
                        </p>
                        <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 space-y-1.5 text-xs">
                          <div>
                            <span className="text-slate-500">License Type:</span>{' '}
                            <strong>{selectedEmail.license_type}</strong>
                          </div>
                          <div>
                            <span className="text-slate-500">Issuing Authority:</span>{' '}
                            <strong>{selectedEmail.authority}</strong>
                          </div>
                          <div>
                            <span className="text-slate-500">License Number:</span>{' '}
                            <code className="bg-slate-200 px-1 rounded">{selectedEmail.license_number}</code>
                          </div>
                          <div>
                            <span className="text-slate-500">Expiry Date:</span>{' '}
                            <strong className="text-rose-600">{selectedEmail.expiry_date}</strong>
                          </div>
                        </div>
                        <p className="text-xs text-slate-600">{selectedEmail.stage.description}</p>
                        <div className="pt-2">
                          <span className="inline-flex items-center gap-1.5 bg-indigo-600 text-white text-xs font-semibold px-4 py-2.5 rounded-lg">
                            Upload Renewal Submission Proof <ExternalLink className="w-3.5 h-3.5" />
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="h-full min-h-[360px] flex flex-col items-center justify-center text-slate-500 text-xs p-6">
                  <Mail className="w-8 h-8 mb-2 opacity-40" />
                  Select an email from the outbox to preview the client notification.
                </div>
              )}
            </div>
          </div>
        )}

        {/* ==================================================================== */}
        {/* TAB 3: INTERNAL TELEGRAM OPS CHANNEL                                 */}
        {/* ==================================================================== */}
        {activeTab === 'telegram' && (
          <div className="max-w-3xl mx-auto bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
            <div className="px-5 py-3.5 bg-sky-950/40 border-b border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-full bg-sky-500 flex items-center justify-center text-white font-bold">
                  <Send className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-white">#ops-license-escalations (Telegram Group)</h3>
                  <p className="text-xs text-sky-300/80">Bot: @LicenseGuardOpsBot · Interactive Inline Actions Enabled</p>
                </div>
              </div>
              <span className="text-xs text-slate-400">{telegramFeed.length} alerts</span>
            </div>

            <div className="p-5 space-y-4 max-h-[540px] overflow-y-auto bg-slate-950/50">
              {telegramFeed.map((msg) => (
                <div
                  key={msg.id}
                  className="bg-slate-900 border border-slate-800 rounded-2xl rounded-tl-none p-4 max-w-xl shadow-md space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-sky-400">LicenseGuard Bot</span>
                    <span className="text-[11px] text-slate-500">{msg.timestamp}</span>
                  </div>

                  <div className="text-xs space-y-1.5 text-slate-200">
                    <div className="flex items-center gap-2">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                          msg.daysLeft <= 14
                            ? 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                            : 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                        }`}
                      >
                        🚨 STAGE {msg.stage} ({msg.daysLeft} DAYS LEFT)
                      </span>
                      <span className="text-sky-400 font-semibold">{msg.manager}</span>
                    </div>

                    <p className="pt-1">
                      <strong>Client:</strong> {msg.company}
                    </p>
                    <p>
                      <strong>License:</strong> {msg.license_type} ({msg.authority})
                    </p>
                    <p>
                      <strong>Status:</strong>{' '}
                      <code className="bg-slate-800 px-1.5 py-0.5 rounded text-amber-300">
                        {msg.renewal_status || 'PENDING'}
                      </code>
                    </p>
                  </div>

                  {/* Telegram Inline Keyboard Buttons */}
                  <div className="pt-2 border-t border-slate-800 flex flex-wrap gap-2">
                    <button
                      onClick={() => handleTelegramAction(msg.id, 'IN_PROGRESS', msg.license_id)}
                      className="flex-1 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium py-1.5 px-3 rounded-lg border border-slate-700 transition cursor-pointer"
                    >
                      ⏳ Mark In-Progress
                    </button>
                    <button
                      onClick={() => handleTelegramAction(msg.id, 'RENEWED', msg.license_id)}
                      className="flex-1 bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-300 text-xs font-medium py-1.5 px-3 rounded-lg border border-emerald-500/30 transition cursor-pointer"
                    >
                      ✅ Mark Renewed
                    </button>
                    <button
                      onClick={() => handleTelegramAction(msg.id, 'SNOOZE', msg.license_id)}
                      className="bg-slate-800 hover:bg-slate-700 text-slate-400 text-xs font-medium py-1.5 px-3 rounded-lg border border-slate-700 transition cursor-pointer"
                    >
                      {msg.snoozed ? '💤 Snoozed' : '💤 Snooze 3d'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ==================================================================== */}
        {/* TAB 4: ESCALATION RULES & CADENCE MATRIX                             */}
        {/* ==================================================================== */}
        {activeTab === 'cadence' && (
          <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-800">
              <h3 className="text-sm font-bold text-white">Event-Driven Escalation Cadence Matrix</h3>
              <p className="text-xs text-slate-400">
                Rules applied by the daily evaluator worker before dispatching client emails or internal Telegram messages.
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-800 text-[11px] uppercase text-slate-400 bg-slate-950/40">
                    <th className="py-3 px-4">Stage</th>
                    <th className="py-3 px-4">Trigger Window</th>
                    <th className="py-3 px-4">Client Email</th>
                    <th className="py-3 px-4">Internal Telegram</th>
                    <th className="py-3 px-4">Halts if In-Progress?</th>
                    <th className="py-3 px-4">Action Summary</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800">
                  {ESCALATION_STAGES.map((st) => (
                    <tr key={st.code} className="hover:bg-slate-800/30">
                      <td className="py-3 px-4 font-mono font-bold text-indigo-400">{st.code}</td>
                      <td className="py-3 px-4 text-slate-300">
                        {st.minDays < 0 ? '≤ 0 Days' : `${st.minDays} – ${st.maxDays} Days`}
                      </td>
                      <td className="py-3 px-4">
                        <span className="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300 font-semibold">
                          Yes
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        {st.sendTelegram ? (
                          <span className="px-2 py-0.5 rounded bg-sky-500/15 text-sky-300 font-semibold">Yes</span>
                        ) : (
                          <span className="text-slate-500">No (Noise filter)</span>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        {st.haltOnInProgress ? (
                          <span className="text-amber-300">Yes (Stops client spam)</span>
                        ) : (
                          <span className="text-rose-300">No (Critical follow-up)</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-slate-400">{st.description}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
