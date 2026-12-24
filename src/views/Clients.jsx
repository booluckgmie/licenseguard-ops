import React from 'react';
import { Plus, Users, ChevronRight } from 'lucide-react';
import { Card, Chip, Empty, Button, TONES } from '../ui.jsx';

const TIER = { BASIC: 'slate', PRO: 'indigo', ENTERPRISE: 'amber' };

export default function Clients({ clients, items, onOpen, onAdd }) {
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="font-bold text-slate-900">{clients.length} client{clients.length === 1 ? '' : 's'}</h2>
        <Button onClick={onAdd}><Plus className="w-4 h-4" />Add client</Button>
      </div>
      {clients.length === 0 ? (
        <Card>
          <Empty icon={Users} title="No clients yet" text="Add the companies whose licenses you manage. Each one gets reminders at their contact email." action={<Button onClick={onAdd}><Plus className="w-4 h-4" />Add client</Button>} />
        </Card>
      ) : (
        <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-3">
          {clients.map((c, i) => {
            const mine = items.filter((l) => l.client_id === c.client_id);
            const next = mine.filter((l) => l.renewal_status !== 'RENEWED').sort((a, b) => a.daysLeft - b.daysLeft)[0];
            const active = c.subscription_status === 'ACTIVE';
            return (
              <button
                key={c.client_id}
                onClick={() => onOpen(c.client_id)}
                style={{ animationDelay: `${i * 40}ms` }}
                className="animate-rise text-left bg-white rounded-2xl border border-slate-100 shadow-sm p-4 hover:shadow-md hover:-translate-y-0.5 transition"
              >
                <div className="flex items-start gap-3">
                  <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-indigo-500 to-fuchsia-500 text-white font-bold flex items-center justify-center shrink-0">
                    {c.company_name.trim().charAt(0).toUpperCase()}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="font-bold text-slate-900 truncate">{c.company_name}</div>
                    <div className="text-sm text-slate-500 truncate">{c.contact_name}</div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-slate-300 mt-1" />
                </div>
                <div className="mt-3 flex items-center gap-2 flex-wrap">
                  <Chip tone={TIER[c.subscription_tier] || 'slate'}>{c.subscription_tier}</Chip>
                  <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500">
                    <span className={`w-2 h-2 rounded-full ${active ? TONES.emerald.dot : TONES.slate.dot}`} />
                    {active ? 'Active' : 'Paused'}
                  </span>
                  <span className="ml-auto text-xs text-slate-400">
                    {mine.length} license{mine.length === 1 ? '' : 's'}
                    {next ? ` · next in ${next.daysLeft}d` : ''}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
