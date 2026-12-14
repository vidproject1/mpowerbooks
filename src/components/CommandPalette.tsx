import React, { useEffect, useMemo, useState } from 'react';
import {
  Building2,
  FileText,
  Landmark,
  Receipt,
  Scale,
  Search,
  Sparkles,
  ToggleLeft,
  X,
} from 'lucide-react';
import { NavTab, useApp } from '../context/AppContext';
import { formatCurrency } from '../utils/formatters';

interface CommandItem {
  id: string;
  group: string;
  label: string;
  sublabel?: string;
  icon: React.ReactNode;
  action: () => void;
}

export const CommandPalette: React.FC = () => {
  const {
    commandOpen,
    setCommandOpen,
    db,
    setActiveClientId,
    setActiveTab,
    mode,
    setMode,
    allSnapshots,
  } = useApp();
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (commandOpen) setQuery('');
  }, [commandOpen]);

  const items = useMemo<CommandItem[]>(() => {
    const list: CommandItem[] = [];

    const navTargets: Array<{ tab: NavTab; label: string; sub: string; icon: React.ReactNode }> = [
      { tab: 'practice', label: 'Go to Practice HQ', sub: 'Firm portfolio & SARS/DGI radar', icon: <Building2 className="w-4 h-4" /> },
      { tab: 'dashboard', label: 'Go to Executive Dashboard', sub: 'Cash position, P&L & action feed', icon: <Sparkles className="w-4 h-4" /> },
      { tab: 'bank', label: 'Go to Smart Bank Feeds', sub: 'Reconcile, rules & split transactions', icon: <Landmark className="w-4 h-4" /> },
      { tab: 'invoices', label: 'Go to Invoicing & Quotes', sub: 'SARS Tax Invoices & AR Aging', icon: <FileText className="w-4 h-4" /> },
      { tab: 'bills', label: 'Go to Expenses & Receipt Scanner', sub: 'Supplier bills & smart OCR', icon: <Receipt className="w-4 h-4" /> },
      { tab: 'tax', label: 'Go to Tax & VAT201 Center', sub: 'SARS VAT201 / EMP201 / DGI TVA', icon: <Scale className="w-4 h-4" /> },
      { tab: 'reports', label: 'Go to Financial Statements & GL', sub: 'P&L, Balance Sheet, Trial Balance', icon: <Scale className="w-4 h-4" /> },
    ];

    navTargets.forEach((n) => {
      list.push({
        id: `nav_${n.tab}`,
        group: 'Navigation',
        label: n.label,
        sublabel: n.sub,
        icon: n.icon,
        action: () => {
          setActiveTab(n.tab);
          setCommandOpen(false);
        },
      });
    });

    list.push({
      id: 'toggle_mode',
      group: 'Workspace Mode',
      label: mode === 'PRACTICE' ? 'Switch to Client Mode (SME View)' : 'Switch to Practice Mode (Accountant View)',
      sublabel: 'Preview the dual-pronged commercial SaaS vs internal practice experience',
      icon: <ToggleLeft className="w-4 h-4" />,
      action: () => {
        setMode(mode === 'PRACTICE' ? 'CLIENT' : 'PRACTICE');
        setCommandOpen(false);
      },
    });

    db.clients.forEach((c) => {
      const snap = allSnapshots[c.id];
      list.push({
        id: `cli_${c.id}`,
        group: 'Switch Client Entity',
        label: c.name,
        sublabel: `${c.country} · ${c.framework} · Cash ${formatCurrency(snap?.cashTotal ?? 0, c.currency)}`,
        icon: <Building2 className="w-4 h-4 text-emerald-600" />,
        action: () => {
          setActiveClientId(c.id);
          if (mode === 'PRACTICE') setActiveTab('dashboard');
          setCommandOpen(false);
        },
      });
    });

    return list;
  }, [db.clients, allSnapshots, mode, setActiveClientId, setActiveTab, setCommandOpen, setMode]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (i) => i.label.toLowerCase().includes(q) || (i.sublabel && i.sublabel.toLowerCase().includes(q))
    );
  }, [items, query]);

  if (!commandOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-xs flex items-start justify-center pt-20 px-4 no-print"
      onClick={() => setCommandOpen(false)}
    >
      <div
        className="w-full max-w-xl bg-white rounded-xl shadow-2xl border border-slate-200 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 px-4 py-3 border-b border-slate-200">
          <Search className="w-4 h-4 text-slate-400" />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') setCommandOpen(false);
              if (e.key === 'Enter' && filtered[0]) filtered[0].action();
            }}
            placeholder="Jump to client, VAT201, bank feed, or switch mode..."
            className="flex-1 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none"
          />
          <button
            onClick={() => setCommandOpen(false)}
            className="p-1 rounded hover:bg-slate-100 text-slate-400"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-96 overflow-y-auto py-2 divide-y divide-slate-100">
          {filtered.length === 0 ? (
            <div className="py-8 text-center text-sm text-slate-500">No matching commands or clients.</div>
          ) : (
            filtered.map((item) => (
              <button
                key={item.id}
                onClick={item.action}
                className="w-full flex items-center gap-3 px-4 py-2.5 text-left hover:bg-emerald-50/70 transition-colors"
              >
                <div className="w-8 h-8 rounded-lg bg-slate-100 flex items-center justify-center text-slate-600 shrink-0">
                  {item.icon}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-medium text-slate-900 truncate">{item.label}</div>
                  {item.sublabel && <div className="text-xs text-slate-500 truncate">{item.sublabel}</div>}
                </div>
                <span className="text-[11px] font-medium px-2 py-0.5 rounded bg-slate-100 text-slate-500">
                  {item.group}
                </span>
              </button>
            ))
          )}
        </div>
        <div className="px-4 py-2 bg-slate-50 border-t border-slate-200 flex items-center justify-between text-[11px] text-slate-500">
          <span>Tip: Press Enter to execute top result</span>
          <span>ESC to close</span>
        </div>
      </div>
    </div>
  );
};
