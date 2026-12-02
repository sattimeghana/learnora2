import React, { useState } from 'react';
import { Code2, BookOpen } from 'lucide-react';
import { LessonPlayer } from './LessonPlayer';
import type { ImportantTier, ImportantTopicEntry } from '../../shared/types';

interface ImportantTopicsViewProps {
  topics: ImportantTopicEntry[];
  onOpenProblemInIDE: (problemId: string) => void;
}

const TIERS: ('All' | ImportantTier)[] = ['All', 'Must Learn', 'Important', 'Additional Practice'];

export const ImportantTopicsView: React.FC<ImportantTopicsViewProps> = ({
  topics,
  onOpenProblemInIDE,
}) => {
  const [tierFilter, setTierFilter] = useState<'All' | ImportantTier>('All');
  const [selectedId, setSelectedId] = useState<string>(topics[0]?.id ?? '');
  const [mcqAnswers, setMcqAnswers] = useState<Record<string, number>>({});

  const filtered = tierFilter === 'All' ? topics : topics.filter((t) => t.tier === tierFilter);
  const active = filtered.find((t) => t.id === selectedId) ?? filtered[0] ?? topics[0];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-5">
        <div>
          <h1 className="text-3xl font-bold text-slate-900 dark:text-slate-100">Important Topics & Revision Vault</h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1 max-w-2xl">
            Curated core definitions, algorithms, visual diagrams, example programs, and practice questions organized by
            priority tier.
          </p>
        </div>

        <div className="flex flex-wrap gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
          {TIERS.map((tier) => (
            <button
              key={tier}
              type="button"
              onClick={() => {
                setTierFilter(tier);
                const first = tier === 'All' ? topics[0] : topics.find((t) => t.tier === tier);
                if (first) setSelectedId(first.id);
              }}
              className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap ${
                tierFilter === tier
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {tier}
            </button>
          ))}
        </div>
      </div>

      <div className="grid lg:grid-cols-12 gap-6">
        {/* Topic List */}
        <div className="lg:col-span-4 space-y-3">
          {filtered.map((item) => {
            const selected = active?.id === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSelectedId(item.id)}
                className={`w-full text-left rounded-xl border p-4 transition-colors ${
                  selected
                    ? 'border-sky-500 bg-sky-50 dark:bg-sky-950/40'
                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-400'
                }`}
              >
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  {item.subjectName} · <span className="font-semibold text-sky-700 dark:text-sky-300">{item.tier}</span>
                </div>
                <div className="text-sm font-bold text-slate-900 dark:text-slate-100 mt-1">{item.title}</div>
              </button>
            );
          })}
        </div>

        {/* Detail View */}
        <div className="lg:col-span-8 space-y-6">
          {active && (
            <>
              <LessonPlayer
                key={active.id}
                title={active.title}
                subjectName={active.subjectName}
                durationSec={360}
                summary={active.explanation}
                explanation={active.explanation}
                algorithmSteps={active.algorithm}
                codeSnippet={active.exampleProgram.code}
                codeLanguage={active.exampleProgram.language}
                expectedOutput={active.exampleProgram.output}
                revisionNotes={active.revisionNotes}
                visualizerType={active.diagramType}
                videoUrl={active.videoUrl}
              />

              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="text-xs text-slate-500">
                      {active.subjectName} · {active.tier}
                    </div>
                    <h2 className="text-2xl font-bold text-slate-900 dark:text-slate-100 mt-1">{active.title}</h2>
                  </div>
                  {active.relatedProblemId && (
                    <button
                      type="button"
                      onClick={() => onOpenProblemInIDE(active.relatedProblemId!)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-sky-600 hover:bg-sky-700 text-white px-3.5 py-2 text-xs font-semibold"
                    >
                      <Code2 className="w-4 h-4" />
                      <span>Practice Problem</span>
                    </button>
                  )}
                </div>

                <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">{active.explanation}</p>

                {active.definitions.length > 0 && (
                  <div className="grid sm:grid-cols-2 gap-3">
                    {active.definitions.map((d, i) => (
                      <div
                        key={i}
                        className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3.5 text-xs"
                      >
                        <div className="font-bold text-slate-900 dark:text-slate-100">{d.term}</div>
                        <div className="text-slate-600 dark:text-slate-400 mt-1">{d.definition}</div>
                      </div>
                    ))}
                  </div>
                )}

                <div className="grid md:grid-cols-2 gap-5 pt-3 border-t border-slate-100 dark:border-slate-800">
                  <div>
                    <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500 mb-2">
                      Algorithm Steps
                    </h3>
                    <ol className="list-decimal pl-4 space-y-1.5 text-xs text-slate-700 dark:text-slate-300">
                      {active.algorithm.map((step, i) => (
                        <li key={i}>{step}</li>
                      ))}
                    </ol>
                  </div>
                  <div>
                    <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500 mb-2 flex items-center gap-1.5">
                      <BookOpen className="w-3.5 h-3.5" /> Revision Notes
                    </h3>
                    <ul className="list-disc pl-4 space-y-1.5 text-xs text-slate-700 dark:text-slate-300">
                      {active.revisionNotes.map((n, i) => (
                        <li key={i}>{n}</li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div className="grid md:grid-cols-3 gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
                  <pre className="md:col-span-2 rounded-lg bg-slate-950 text-slate-100 p-3.5 font-mono text-xs overflow-x-auto">
                    {active.exampleProgram.code}
                  </pre>
                  <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3.5">
                    <div className="text-xs font-semibold text-slate-500 mb-1">Output</div>
                    <pre className="font-mono text-xs text-emerald-700 dark:text-emerald-400">
                      {active.exampleProgram.output}
                    </pre>
                  </div>
                </div>

                <div className="text-xs text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-950 p-3 rounded-lg border border-slate-200 dark:border-slate-800">
                  <strong>Practice Context:</strong> {active.verifiedPracticeNote}
                </div>

                {active.mcqs.length > 0 && (
                  <div className="space-y-3 pt-2">
                    <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">Topic Check MCQ</h3>
                    {active.mcqs.map((q) => {
                      const chosen = mcqAnswers[q.id];
                      return (
                        <div key={q.id} className="space-y-2 text-xs">
                          <div className="font-semibold text-slate-900 dark:text-slate-100">{q.question}</div>
                          <div className="grid sm:grid-cols-2 gap-2">
                            {q.options.map((opt, idx) => (
                              <button
                                key={idx}
                                type="button"
                                onClick={() => setMcqAnswers((prev) => ({ ...prev, [q.id]: idx }))}
                                className={`text-left px-3 py-2 rounded-lg border ${
                                  chosen === undefined
                                    ? 'border-slate-300 dark:border-slate-700'
                                    : idx === q.correctIndex
                                      ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40'
                                      : chosen === idx
                                        ? 'border-red-500 bg-red-50 dark:bg-red-950/40'
                                        : 'border-slate-200 dark:border-slate-800 opacity-60'
                                }`}
                              >
                                {opt}
                              </button>
                            ))}
                          </div>
                          {chosen !== undefined && (
                            <div className="text-slate-600 dark:text-slate-300">{q.explanation}</div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
