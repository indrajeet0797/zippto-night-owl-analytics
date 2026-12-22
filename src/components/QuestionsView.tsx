import React, { useState } from 'react';
import { Check, ChevronDown, ChevronUp, Copy, Download } from 'lucide-react';
import type { ZipptoDataset } from '../types/zippto';
import { downloadTextFile } from '../utils/format';

interface QuestionsViewProps {
  data: ZipptoDataset;
}

export const QuestionsView: React.FC<QuestionsViewProps> = ({ data }) => {
  const [expandedId, setExpandedId] = useState<number | null>(1);
  const [copiedId, setCopiedId] = useState<number | null>(null);
  const [search, setSearch] = useState('');

  const filtered = data.questions.filter((q) => {
    const term = search.trim().toLowerCase();
    if (!term) return true;
    return (
      q.question.toLowerCase().includes(term) ||
      q.answer.toLowerCase().includes(term) ||
      q.sql.toLowerCase().includes(term) ||
      String(q.id) === term
    );
  });

  const handleCopySql = async (id: number, sql: string) => {
    try {
      await navigator.clipboard.writeText(sql);
      setCopiedId(id);
      setTimeout(() => setCopiedId((curr) => (curr === id ? null : curr)), 1800);
    } catch {
      // Clipboard may be blocked in sandboxed iframe; ignore gracefully
    }
  };

  const handleExportCsv = () => {
    const esc = (s: string) => `"${s.replace(/"/g, '""')}"`;
    const lines = [
      'id,question,answer,detail,sql',
      ...data.questions.map((q) =>
        [q.id, esc(q.question), esc(q.answer), esc(q.detail), esc(q.sql)].join(',')
      ),
    ];
    downloadTextFile('zippto_12_questions_answers.csv', lines.join('\n'), 'text/csv;charset=utf-8');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="text-xs font-medium text-slate-500">
            Part 1 · Core Analysis · M3 Deliverable
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">
            The 12 Business Questions & SQL
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-slate-600">
            Verified answers computed directly on cleaned, delivered orders with IST timestamps (Night = 00:00–04:00 IST; Since launch = ≥ Sep 28, 2026 00:00 IST).
          </p>
        </div>
        <button
          type="button"
          onClick={handleExportCsv}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
        >
          <Download className="h-3.5 w-3.5" />
          Export CSV
        </button>
      </div>

      {/* Search Bar */}
      <div className="flex items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white px-4 py-3">
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Filter questions, answers, or SQL keywords..."
          className="w-full bg-transparent text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none"
        />
        <span className="text-xs text-slate-500 whitespace-nowrap tabular-nums">
          {filtered.length} / 12 shown
        </span>
      </div>

      {/* Answer Table */}
      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="divide-y divide-slate-200">
          {filtered.map((q) => {
            const isOpen = expandedId === q.id;
            return (
              <div key={q.id} className="transition-colors hover:bg-slate-50/40">
                <button
                  type="button"
                  onClick={() => setExpandedId(isOpen ? null : q.id)}
                  className="flex w-full items-start justify-between gap-4 px-5 py-4 text-left"
                >
                  <div className="flex items-start gap-4 min-w-0">
                    <span className="font-mono text-xs font-semibold text-slate-400 pt-0.5 tabular-nums w-6 shrink-0">
                      {String(q.id).padStart(2, '0')}
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900">{q.question}</p>
                      <p className="mt-1 font-mono text-sm font-semibold text-indigo-800 tabular-nums">
                        {q.answer}
                      </p>
                      <p className="mt-1 text-xs text-slate-500">{q.detail}</p>
                    </div>
                  </div>
                  <span className="mt-1 shrink-0 text-slate-400">
                    {isOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                  </span>
                </button>

                {isOpen && (
                  <div className="border-t border-slate-100 bg-slate-50 px-5 py-4">
                    <div className="mb-2 flex items-center justify-between">
                      <span className="text-[11px] font-medium text-slate-500">
                        Reference SQL Query (PostgreSQL / DuckDB dialect)
                      </span>
                      <button
                        type="button"
                        onClick={() => handleCopySql(q.id, q.sql)}
                        className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100"
                      >
                        {copiedId === q.id ? (
                          <>
                            <Check className="h-3 w-3 text-emerald-600" />
                            Copied
                          </>
                        ) : (
                          <>
                            <Copy className="h-3 w-3" />
                            Copy SQL
                          </>
                        )}
                      </button>
                    </div>
                    <pre className="overflow-x-auto rounded-lg border border-slate-200 bg-[#0F172A] p-4 font-mono text-[11.5px] leading-relaxed text-slate-100">
                      <code>{q.sql}</code>
                    </pre>
                  </div>
                )}
              </div>
            );
          })}
          {filtered.length === 0 && (
            <div className="px-5 py-10 text-center text-sm text-slate-500">
              No questions matched your filter. Try clearing the search box.
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
