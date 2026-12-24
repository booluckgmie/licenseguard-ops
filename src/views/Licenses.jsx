import React, { useState } from 'react';
import { Search, Plus, ChevronRight, FileText } from 'lucide-react';
import { Card, DaysBadge, Chip, statusOf, Empty, Button, inputCls } from '../ui.jsx';

const FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'soon', label: 'Expiring soon' },
  { id: 'progress', label: 'In progress' },
  { id: 'renewed', label: 'Renewed' }
];

export default function Licenses({ items, filter, setFilter, onOpen, onAdd }) {
  const [q, setQ] = useState('');
  const list = items
    .filter((l) => {
      if (filter === 'soon') return l.renewal_status !== 'RENEWED' && l.daysLeft <= 30;
      if (filter === 'progress') return l.renewal_status === 'RENEWAL_IN_PROGRESS';
      if (filter === 'renewed') return l.renewal_status === 'RENEWED';
      return true;
    })
    .filter((l) => {
      const s = q.trim().toLowerCase();
      if (!s) return true;
      return [l.license_type, l.authority, l.license_number, l.client?.company_name].some((v) => (v || '').toLowerCase().includes(s));
    })
    .sort((a, b) => a.daysLeft - b.daysLeft);

  return (
    <div className="space-y-4">
      <div className="flex gap-2">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search licenses or clients" className={`${inputCls} pl-10`} />
        </div>
        <Button onClick={onAdd} className="shrink-0"><Plus className="w-4 h-4" /><span className="hidden sm:inline">Add license</span></Button>
      </div>

      <div className="flex gap-2 overflow-x-auto -mx-4 px-4 md:mx-0 md:px-0 pb-1 [scrollbar-width:none]">
        {FILTERS.map((f) => (
          <button
            key={f.id}
            onClick={() => setFilter(f.id)}
            className={`shrink-0 rounded-full px-4 py-1.5 text-sm font-semibold transition ${filter === f.id ? 'bg-indigo-600 text-white shadow-md shadow-indigo-500/25' : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'}`}
          >
            {f.label}
          </button>
        ))}
      </div>

      <Card>
        {list.length === 0 ? (
          <Empty
            icon={FileText}
            title={items.length === 0 ? 'No licenses yet' : 'No matches'}
            text={items.length === 0 ? 'Add a license for one of your clients to start tracking its expiry.' : 'Try another filter or search term.'}
            action={items.length === 0 && <Button onClick={onAdd}><Plus className="w-4 h-4" />Add license</Button>}
          />
        ) : (
          <ul className="p-2 md:p-3 grid grid-cols-1 md:grid-cols-2 gap-x-2">
            {list.map((l) => {
              const st = statusOf(l);
              return (
                <li key={l.license_id} className="min-w-0">
                  <button onClick={() => onOpen(l.license_id)} className="w-full flex items-center gap-3 p-2 rounded-2xl hover:bg-slate-50 text-left transition">
                    <DaysBadge lic={l} />
                    <div className="min-w-0 flex-1">
                      <div className="font-semibold text-slate-900 truncate">{l.license_type}</div>
                      <div className="text-sm text-slate-500 truncate">{l.client?.company_name}</div>
                      <div className="mt-1 flex items-center gap-1.5">
                        <Chip tone={st.tone}>{st.label}</Chip>
                        {l.renewal_status === 'RENEWAL_IN_PROGRESS' && <Chip tone="indigo">In progress</Chip>}
                      </div>
                    </div>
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
