import React, { useState } from 'react';
import {
  BarChart3,
  FileSpreadsheet,
  FlaskConical,
  FileText,
  Menu,
  MessageSquare,
  Scale,
  ShieldCheck,
  TrendingUp,
  X,
  IndianRupee,
} from 'lucide-react';
import rawData from './data/zipptoData.json';
import type { NavTab, ZipptoDataset } from './types/zippto';
import { DashboardView } from './components/DashboardView';
import { DataQualityView } from './components/DataQualityView';
import { UnitEconomicsView } from './components/UnitEconomicsView';
import { QuestionsView } from './components/QuestionsView';
import { ExperimentView } from './components/ExperimentView';
import { CfoMemoView } from './components/CfoMemoView';
import { AiJudgmentView } from './components/AiJudgmentView';
import { BonusView } from './components/BonusView';
import { AskDataDrawer } from './components/AskDataDrawer';

const data = rawData as unknown as ZipptoDataset;

interface NavItem {
  id: NavTab;
  label: string;
  section: 'Part 1 · Core Analysis' | 'Part 2 · Strategy & Bonus';
  icon: React.ComponentType<{ className?: string }>;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', label: 'Executive Dashboard', section: 'Part 1 · Core Analysis', icon: BarChart3 },
  { id: 'quality', label: 'Data Quality Audit', section: 'Part 1 · Core Analysis', icon: ShieldCheck },
  { id: 'economics', label: 'Unit Economics', section: 'Part 1 · Core Analysis', icon: IndianRupee },
  { id: 'questions', label: '12 Questions & SQL', section: 'Part 1 · Core Analysis', icon: FileSpreadsheet },
  { id: 'experiment', label: 'Experiment Readout', section: 'Part 2 · Strategy & Bonus', icon: FlaskConical },
  { id: 'memo', label: 'CFO Decision Memo', section: 'Part 2 · Strategy & Bonus', icon: FileText },
  { id: 'judgment', label: 'AI Judgment', section: 'Part 2 · Strategy & Bonus', icon: Scale },
  { id: 'bonus', label: 'Bonus Analysis', section: 'Part 2 · Strategy & Bonus', icon: TrendingUp },
];

export default function App() {
  const [activeTab, setActiveTab] = useState<NavTab>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [askOpen, setAskOpen] = useState(false);

  const activeItem = NAV_ITEMS.find((i) => i.id === activeTab)!;

  const part1 = NAV_ITEMS.filter((i) => i.section.startsWith('Part 1'));
  const part2 = NAV_ITEMS.filter((i) => i.section.startsWith('Part 2'));

  const handleSelect = (id: NavTab) => {
    setActiveTab(id);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  };

  return (
    <div className="flex min-h-screen bg-[#F8FAFC] text-[#0F172A]">
      {/* Desktop Sidebar */}
      <aside className="hidden w-[252px] shrink-0 flex-col border-r border-slate-200 bg-white lg:flex">
        <div className="flex h-16 items-center border-b border-slate-200 px-5">
          <button
            type="button"
            onClick={() => handleSelect('dashboard')}
            className="font-display text-base font-bold tracking-tight text-slate-900 whitespace-nowrap"
          >
            Zippto Night Owl
          </button>
        </div>

        <nav className="flex-1 space-y-6 overflow-y-auto px-3 py-5" aria-label="Workspace navigation">
          <NavSection title="Part 1 · Core Analysis" items={part1} activeTab={activeTab} onSelect={handleSelect} />
          <NavSection title="Part 2 · Strategy & Bonus" items={part2} activeTab={activeTab} onSelect={handleSelect} />
        </nav>

        <div className="border-t border-slate-200 px-5 py-4 text-[11px] text-slate-500">
          <p className="font-medium text-slate-700">Dataset Snapshot</p>
          <p className="mt-0.5 tabular-nums">316,981 delivered orders</p>
          <p className="tabular-nums">Aug 3 – Nov 22, 2026 (IST)</p>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <button
            type="button"
            aria-label="Close navigation"
            className="absolute inset-0 bg-slate-900/30"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 flex h-full w-64 flex-col bg-white shadow-xl">
            <div className="flex h-16 items-center justify-between border-b border-slate-200 px-5">
              <span className="font-display text-base font-bold text-slate-900">Zippto Night Owl</span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-lg p-1 text-slate-500 hover:bg-slate-100"
                aria-label="Close menu"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <nav className="flex-1 space-y-6 overflow-y-auto px-3 py-5">
              <NavSection title="Part 1 · Core Analysis" items={part1} activeTab={activeTab} onSelect={handleSelect} />
              <NavSection title="Part 2 · Strategy & Bonus" items={part2} activeTab={activeTab} onSelect={handleSelect} />
            </nav>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Bar Contract: Breadcrumb Left — Primary Action Right */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-slate-200 bg-white/95 px-4 backdrop-blur-sm sm:px-6 lg:px-8">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
              aria-label="Open navigation"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2 text-xs text-slate-500 min-w-0 truncate">
              <span className="hidden sm:inline whitespace-nowrap">{activeItem.section}</span>
              <span className="hidden sm:inline text-slate-300">/</span>
              <span className="font-medium text-slate-900 truncate">{activeItem.label}</span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setAskOpen(true)}
            className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-slate-800 whitespace-nowrap shrink-0"
          >
            <MessageSquare className="h-3.5 w-3.5" />
            Ask the Data
          </button>
        </header>

        <main className="mx-auto w-full max-w-[1280px] flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {activeTab === 'dashboard' && <DashboardView data={data} />}
          {activeTab === 'quality' && <DataQualityView data={data} />}
          {activeTab === 'economics' && <UnitEconomicsView data={data} />}
          {activeTab === 'questions' && <QuestionsView data={data} />}
          {activeTab === 'experiment' && <ExperimentView data={data} />}
          {activeTab === 'memo' && <CfoMemoView data={data} />}
          {activeTab === 'judgment' && <AiJudgmentView data={data} />}
          {activeTab === 'bonus' && <BonusView data={data} />}
        </main>
      </div>

      <AskDataDrawer open={askOpen} onClose={() => setAskOpen(false)} />
    </div>
  );
}

const NavSection: React.FC<{
  title: string;
  items: NavItem[];
  activeTab: NavTab;
  onSelect: (id: NavTab) => void;
}> = ({ title, items, activeTab, onSelect }) => (
  <div>
    <p className="px-2.5 pb-2 text-[11px] font-medium text-slate-400">{title}</p>
    <div className="space-y-0.5">
      {items.map((item) => {
        const Icon = item.icon;
        const active = item.id === activeTab;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => onSelect(item.id)}
            className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[13px] font-medium transition-colors whitespace-nowrap ${
              active
                ? 'bg-indigo-50 text-indigo-800'
                : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
            }`}
          >
            <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-indigo-700' : 'text-slate-400'}`} />
            <span className="truncate">{item.label}</span>
          </button>
        );
      })}
    </div>
  </div>
);
