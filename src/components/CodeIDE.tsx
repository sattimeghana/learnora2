import React, { useEffect, useRef, useState } from 'react';
import Editor, { type OnMount } from '@monaco-editor/react';
import {
  Play,
  Send,
  RotateCcw,
  Copy,
  Check,
  Maximize2,
  Minimize2,
  Lightbulb,
  BookOpen,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Clock,
  Wand2,
  Terminal,
} from 'lucide-react';
import { api, type PublicCodingProblem } from '../lib/api';
import type {
  DiagnosticError,
  ExecutionResponse,
  SupportedLanguage,
  UserProfile,
} from '../../shared/types';

interface CodeIDEProps {
  problems: PublicCodingProblem[];
  selectedProblemId: string | null;
  onSelectProblem: (problemId: string | null) => void;
  user: UserProfile | null;
  onUserUpdated: (user: UserProfile) => void;
  onRequireAuth: () => void;
  darkMode: boolean;
}

const LANGUAGE_LABELS: Record<SupportedLanguage, string> = {
  c: 'C (GCC 11)',
  cpp: 'C++ (G++ 17)',
  python: 'Python 3',
  javascript: 'JavaScript (Node)',
  java: 'Java (OpenJDK)',
};

const MONACO_LANG_MAP: Record<SupportedLanguage, string> = {
  c: 'c',
  cpp: 'cpp',
  python: 'python',
  javascript: 'javascript',
  java: 'java',
};

const SANDBOX_STARTER: Record<SupportedLanguage, string> = {
  c: '#include <stdio.h>\n\nint main() {\n    int a = 10, b = 25;\n    printf("Sum = %d\\n", a + b);\n    return 0;\n}\n',
  cpp: '#include <iostream>\nusing namespace std;\n\nint main() {\n    int a = 10, b = 25;\n    cout << "Sum = " << (a + b) << "\\n";\n    return 0;\n}\n',
  python: 'a, b = 10, 25\nprint(f"Sum = {a + b}")\n',
  javascript: 'const a = 10, b = 25;\nconsole.log(`Sum = ${a + b}`);\n',
  java: 'public class Main {\n    public static void main(String[] args) {\n        int a = 10, b = 25;\n        System.out.println("Sum = " + (a + b));\n    }\n}\n',
};

type ConsoleTab =
  | 'output'
  | 'samples'
  | 'custom'
  | 'submission'
  | 'compile-errors'
  | 'runtime-errors';

export const CodeIDE: React.FC<CodeIDEProps> = ({
  problems,
  selectedProblemId,
  onSelectProblem,
  user,
  onUserUpdated,
  onRequireAuth,
  darkMode,
}) => {
  const problem = problems.find((p) => p.id === selectedProblemId) ?? null;

  const [language, setLanguage] = useState<SupportedLanguage>('c');
  const [code, setCode] = useState<string>(
    problem ? problem.starterCode.c : SANDBOX_STARTER.c
  );
  const [customInput, setCustomInput] = useState<string>(
    problem?.testCases[0]?.input ?? ''
  );
  const [consoleTab, setConsoleTab] = useState<ConsoleTab>('output');
  const [execState, setExecState] = useState<ExecutionResponse | null>(null);
  const [runningStatus, setRunningStatus] = useState<'idle' | 'running' | 'submitting'>('idle');
  const [copied, setCopied] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showHints, setShowHints] = useState(false);
  const [showSolution, setShowSolution] = useState(false);
  const [leftWidthPct, setLeftWidthPct] = useState(38);
  const [consoleHeightPx, setConsoleHeightPx] = useState(250);
  const [actionBanner, setActionBanner] = useState<string | null>(null);

  const ideRootRef = useRef<HTMLDivElement>(null);
  const editorRef = useRef<Parameters<OnMount>[0] | null>(null);
  const monacoRef = useRef<Parameters<OnMount>[1] | null>(null);

  // Sync starter code when problem or language changes
  useEffect(() => {
    if (problem) {
      setCode(problem.starterCode[language] || SANDBOX_STARTER[language]);
      setCustomInput(problem.testCases[0]?.input ?? '');
    } else {
      setCode(SANDBOX_STARTER[language]);
    }
    setExecState(null);
    setShowHints(false);
    setShowSolution(false);
    clearEditorMarkers();
  }, [selectedProblemId, language]);

  function clearEditorMarkers() {
    if (editorRef.current && monacoRef.current) {
      const model = editorRef.current.getModel();
      if (model) {
        monacoRef.current.editor.setModelMarkers(model, 'learnora-diagnostics', []);
      }
    }
  }

  function applyEditorMarkers(diagnostics: DiagnosticError[]) {
    if (!editorRef.current || !monacoRef.current) return;
    const model = editorRef.current.getModel();
    if (!model) return;

    const markers = diagnostics
      .filter((d) => d.line && d.line > 0 && d.line <= model.getLineCount())
      .map((d) => {
        const lineNum = d.line!;
        const lineLen = model.getLineLength(lineNum);
        const startCol = d.column && d.column > 0 ? Math.min(d.column, lineLen + 1) : 1;
        return {
          severity: monacoRef.current!.MarkerSeverity.Error,
          startLineNumber: lineNum,
          startColumn: startCol,
          endLineNumber: lineNum,
          endColumn: Math.max(startCol + 1, lineLen + 1),
          message: `${d.errorType}: ${d.rawMessage}\nFix: ${d.suggestedFix}`,
        };
      });

    monacoRef.current.editor.setModelMarkers(model, 'learnora-diagnostics', markers);
  }

  const handleEditorMount: OnMount = (editor, monaco) => {
    editorRef.current = editor;
    monacoRef.current = monaco;
  };

  function jumpToLine(line?: number, column?: number) {
    if (!editorRef.current || !line) return;
    editorRef.current.revealLineInCenter(line);
    editorRef.current.setPosition({ lineNumber: line, column: column || 1 });
    editorRef.current.focus();
  }

  function routeDiagnosticsToTab(res: ExecutionResponse, preferredTab: ConsoleTab) {
    applyEditorMarkers(res.diagnostics || []);
    if (res.status === 'Compilation Error') {
      setConsoleTab('compile-errors');
    } else if (res.status === 'Runtime Error' || res.status === 'Time Limit Exceeded' || res.status === 'Service Unavailable') {
      setConsoleTab('runtime-errors');
    } else {
      setConsoleTab(preferredTab);
    }
  }

  async function handleRunCustom() {
    setRunningStatus('running');
    setActionBanner(null);
    clearEditorMarkers();
    try {
      const res = await api.executeCode({
        language,
        code,
        stdin: customInput,
      });
      setExecState(res);
      routeDiagnosticsToTab(res, 'output');
    } catch (err) {
      setActionBanner((err as Error).message);
    } finally {
      setRunningStatus('idle');
    }
  }

  async function handleRunSampleTests(testCaseId?: string) {
    if (!problem) return;
    setRunningStatus('running');
    setActionBanner(null);
    clearEditorMarkers();
    try {
      const res = await api.executeCode({
        language,
        code,
        problemId: problem.id,
        testCaseId,
        runSampleTests: true,
      });
      setExecState(res);
      routeDiagnosticsToTab(res, 'samples');
    } catch (err) {
      setActionBanner((err as Error).message);
    } finally {
      setRunningStatus('idle');
    }
  }

  async function handleSubmit() {
    if (!problem) {
      await handleRunCustom();
      return;
    }
    if (!user) {
      onRequireAuth();
      return;
    }
    setRunningStatus('submitting');
    setActionBanner(null);
    clearEditorMarkers();
    try {
      const { evaluation, user: updatedUser } = await api.submitProblem(problem.id, {
        language,
        code,
      });
      setExecState(evaluation);
      if (updatedUser) onUserUpdated(updatedUser);
      routeDiagnosticsToTab(evaluation, 'submission');
    } catch (err) {
      setActionBanner((err as Error).message);
    } finally {
      setRunningStatus('idle');
    }
  }

  function handleReset() {
    const template = problem ? problem.starterCode[language] : SANDBOX_STARTER[language];
    setCode(template);
    setExecState(null);
    clearEditorMarkers();
  }

  async function handleCopy() {
    await navigator.clipboard.writeText(code).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  function handleFormat() {
    editorRef.current?.getAction('editor.action.formatDocument')?.run();
  }

  async function toggleFullscreen() {
    if (!ideRootRef.current) return;
    if (!document.fullscreenElement) {
      await ideRootRef.current.requestFullscreen().catch(() => {});
      setIsFullscreen(true);
    } else {
      await document.exitFullscreen().catch(() => {});
      setIsFullscreen(false);
    }
  }

  function startHorizontalResize(e: React.MouseEvent) {
    e.preventDefault();
    const startX = e.clientX;
    const startPct = leftWidthPct;
    const width = ideRootRef.current?.clientWidth || 1200;
    const onMove = (ev: MouseEvent) => {
      const deltaPct = ((ev.clientX - startX) / width) * 100;
      setLeftWidthPct(Math.max(25, Math.min(55, startPct + deltaPct)));
    };
    const onUp = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  }

  function startConsoleResize(e: React.MouseEvent) {
    e.preventDefault();
    const startY = e.clientY;
    const startH = consoleHeightPx;
    const onMove = (ev: MouseEvent) => {
      setConsoleHeightPx(Math.max(150, Math.min(460, startH + (startY - ev.clientY))));
    };
    const onUp = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  }

  const compileErrors = (execState?.diagnostics || []).filter((d) => d.category === 'Compilation Error');
  const runtimeAndLogicalErrors = (execState?.diagnostics || []).filter((d) => d.category !== 'Compilation Error');

  return (
    <div
      ref={ideRootRef}
      className="flex flex-col rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden min-h-[760px]"
    >
      {/* IDE Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950">
        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={selectedProblemId ?? 'sandbox'}
            onChange={(e) => onSelectProblem(e.target.value === 'sandbox' ? null : e.target.value)}
            aria-label="Select coding problem or free sandbox"
            className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-900 dark:text-slate-100 max-w-[260px]"
          >
            <option value="sandbox">Free Coding Sandbox (Scratchpad)</option>
            {problems.map((p) => (
              <option key={p.id} value={p.id}>
                {p.title} ({p.difficulty})
              </option>
            ))}
          </select>

          <select
            value={language}
            onChange={(e) => setLanguage(e.target.value as SupportedLanguage)}
            aria-label="Programming language"
            className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-mono font-medium text-slate-900 dark:text-slate-100"
          >
            {(Object.keys(LANGUAGE_LABELS) as SupportedLanguage[]).map((lang) => (
              <option key={lang} value={lang}>
                {LANGUAGE_LABELS[lang]}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleFormat}
            title="Format Code"
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
          >
            <Wand2 className="w-3.5 h-3.5" />
            <span>Format</span>
          </button>
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? 'Copied' : 'Copy'}</span>
          </button>
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset</span>
          </button>
          <button
            type="button"
            onClick={toggleFullscreen}
            className="p-1.5 rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
            aria-label="Toggle full-screen editor"
          >
            {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>

          <button
            type="button"
            disabled={runningStatus !== 'idle'}
            onClick={problem ? () => handleRunSampleTests() : handleRunCustom}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-semibold hover:opacity-90 disabled:opacity-50 whitespace-nowrap"
          >
            <Play className="w-3.5 h-3.5" />
            <span>{runningStatus === 'running' ? 'Running...' : problem ? 'Run Tests' : 'Run Code'}</span>
          </button>

          {problem && (
            <button
              type="button"
              disabled={runningStatus !== 'idle'}
              onClick={handleSubmit}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold disabled:opacity-50 whitespace-nowrap"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{runningStatus === 'submitting' ? 'Submitting...' : 'Submit'}</span>
            </button>
          )}
        </div>
      </div>

      {actionBanner && (
        <div className="px-4 py-2 bg-red-50 dark:bg-red-950/40 border-b border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300">
          {actionBanner}
        </div>
      )}

      {/* Split Screen Workspace */}
      <div className="flex-1 flex flex-col lg:flex-row min-h-[680px]">
        {/* LEFT PANEL: Problem Description */}
        <div
          style={{ width: undefined }}
          className="lg:w-[var(--ide-left-w)] border-b lg:border-b-0 lg:border-r border-slate-200 dark:border-slate-800 overflow-y-auto p-5 space-y-5 max-h-[420px] lg:max-h-[720px]"
          ref={(el) => {
            if (el) el.style.setProperty('--ide-left-w', `${leftWidthPct}%`);
          }}
        >
          {problem ? (
            <>
              <div>
                <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <span>{problem.category}</span>
                  <span aria-hidden="true">·</span>
                  <span>{problem.topicTag}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-semibold text-slate-700 dark:text-slate-200">{problem.difficulty}</span>
                </div>
                <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100 mt-1">{problem.title}</h2>
              </div>

              <div className="text-sm leading-relaxed text-slate-700 dark:text-slate-300">{problem.statement}</div>

              <div className="space-y-3 text-sm">
                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1">
                    Input Format
                  </h3>
                  <p className="text-slate-700 dark:text-slate-300">{problem.inputFormat}</p>
                </div>
                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1">
                    Output Format
                  </h3>
                  <p className="text-slate-700 dark:text-slate-300">{problem.outputFormat}</p>
                </div>
                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1">
                    Constraints
                  </h3>
                  <ul className="list-disc pl-4 space-y-1 font-mono text-xs text-slate-600 dark:text-slate-300">
                    {problem.constraints.map((c, i) => (
                      <li key={i}>{c}</li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="space-y-3">
                <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                  Sample Test Cases ({problem.testCases.length} visible · {problem.hiddenTestCount ?? 0} hidden on submit)
                </h3>
                {problem.testCases.map((tc, i) => (
                  <div
                    key={tc.id}
                    className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3 space-y-2 text-xs"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-slate-700 dark:text-slate-300">Sample {i + 1}</span>
                      <button
                        type="button"
                        onClick={() => handleRunSampleTests(tc.id)}
                        disabled={runningStatus !== 'idle'}
                        className="text-sky-600 dark:text-sky-400 hover:underline font-medium"
                      >
                        Run Sample {i + 1}
                      </button>
                    </div>
                    <div className="grid sm:grid-cols-2 gap-2 font-mono">
                      <div>
                        <div className="text-[11px] text-slate-500 mb-0.5">Input</div>
                        <pre className="p-2 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-x-auto">
                          {tc.input}
                        </pre>
                      </div>
                      <div>
                        <div className="text-[11px] text-slate-500 mb-0.5">Expected Output</div>
                        <pre className="p-2 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-x-auto">
                          {tc.expectedOutput}
                        </pre>
                      </div>
                    </div>
                    {tc.explanation && <p className="text-slate-600 dark:text-slate-400">{tc.explanation}</p>}
                  </div>
                ))}
              </div>

              {/* Collapsible Hints & Solution */}
              <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowHints((h) => !h)}
                  className="w-full flex items-center justify-between text-xs font-semibold text-slate-700 dark:text-slate-300 py-1.5"
                >
                  <span className="inline-flex items-center gap-1.5">
                    <Lightbulb className="w-4 h-4 text-amber-500" /> Problem Hints ({problem.hints.length})
                  </span>
                  <span>{showHints ? 'Hide' : 'Show'}</span>
                </button>
                {showHints && (
                  <ul className="list-disc pl-5 text-xs text-slate-600 dark:text-slate-300 space-y-1">
                    {problem.hints.map((h, i) => (
                      <li key={i}>{h}</li>
                    ))}
                  </ul>
                )}

                <button
                  type="button"
                  onClick={() => setShowSolution((s) => !s)}
                  className="w-full flex items-center justify-between text-xs font-semibold text-slate-700 dark:text-slate-300 py-1.5"
                >
                  <span className="inline-flex items-center gap-1.5">
                    <BookOpen className="w-4 h-4 text-sky-600" /> Solution Explanation
                  </span>
                  <span>{showSolution ? 'Hide' : 'Show'}</span>
                </button>
                {showSolution && (
                  <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-950 p-3 rounded-lg border border-slate-200 dark:border-slate-800">
                    {problem.solutionExplanation}
                  </p>
                )}
              </div>
            </>
          ) : (
            <div className="space-y-4">
              <div>
                <div className="text-xs text-slate-500">Free Coding Sandbox</div>
                <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100 mt-1">
                  Interactive Compiler & Error Lab
                </h2>
              </div>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                Write, compile, and test C, C++, Python, JavaScript, or Java programs freely with genuine compiler
                diagnostics and custom standard input.
              </p>
              <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3 text-xs space-y-2">
                <div className="font-semibold text-slate-800 dark:text-slate-200">Try Error Diagnostics</div>
                <p className="text-slate-600 dark:text-slate-400">
                  Remove a semicolon on a C statement or test a runtime division by zero to inspect line-accurate
                  compiler diagnostics and click-to-jump error markers.
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Horizontal Resize Handle */}
        <div
          onMouseDown={startHorizontalResize}
          role="separator"
          aria-orientation="vertical"
          title="Drag to resize panels"
          className="hidden lg:block w-1.5 cursor-col-resize bg-slate-100 dark:bg-slate-800 hover:bg-sky-500 transition-colors"
        />

        {/* RIGHT PANEL: Monaco Editor + Bottom Console */}
        <div className="flex-1 flex flex-col min-w-0">
          <div className="flex-1 min-h-[340px]">
            <Editor
              height="100%"
              language={MONACO_LANG_MAP[language]}
              value={code}
              theme={darkMode ? 'vs-dark' : 'light'}
              onChange={(val) => setCode(val ?? '')}
              onMount={handleEditorMount}
              options={{
                fontSize: 14,
                fontFamily: 'JetBrains Mono, ui-monospace, monospace',
                minimap: { enabled: false },
                automaticLayout: true,
                autoIndent: 'full',
                autoClosingBrackets: 'always',
                scrollBeyondLastLine: false,
                lineNumbers: 'on',
                tabSize: 4,
                padding: { top: 12 },
              }}
            />
          </div>

          {/* Vertical Resize Handle */}
          <div
            onMouseDown={startConsoleResize}
            role="separator"
            aria-orientation="horizontal"
            title="Drag to resize console"
            className="h-1.5 cursor-row-resize bg-slate-100 dark:bg-slate-800 hover:bg-sky-500 transition-colors"
          />

          {/* BOTTOM PANEL: Execution Console (6 Tabs) */}
          <div
            style={{ height: `${consoleHeightPx}px` }}
            className="flex flex-col border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950"
          >
            <div className="flex items-center justify-between gap-2 px-3 border-b border-slate-200 dark:border-slate-800 overflow-x-auto">
              <div className="flex items-center gap-1 py-1.5">
                {[
                  { id: 'output', label: 'Output' },
                  { id: 'samples', label: 'Sample Test Cases' },
                  { id: 'custom', label: 'Custom Input' },
                  { id: 'submission', label: 'Submission Results' },
                  {
                    id: 'compile-errors',
                    label: `Compilation Errors${compileErrors.length ? ` (${compileErrors.length})` : ''}`,
                  },
                  {
                    id: 'runtime-errors',
                    label: `Runtime Errors${runtimeAndLogicalErrors.length ? ` (${runtimeAndLogicalErrors.length})` : ''}`,
                  },
                ].map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setConsoleTab(t.id as ConsoleTab)}
                    className={`px-2.5 py-1.5 rounded-md text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                      consoleTab === t.id
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              {execState && (
                <div className="hidden sm:flex items-center gap-3 text-xs font-mono tabular-nums text-slate-600 dark:text-slate-400 shrink-0">
                  <span>{execState.status}</span>
                  <span>{execState.executionTimeMs}ms</span>
                </div>
              )}
            </div>

            <div className="flex-1 overflow-y-auto p-3.5 text-xs">
              {runningStatus !== 'idle' && (
                <div className="flex items-center gap-2 text-amber-600 dark:text-amber-400 font-medium mb-2">
                  <Clock className="w-4 h-4 animate-spin" />
                  <span>
                    {runningStatus === 'submitting'
                      ? 'Yellow: Running visible & hidden test cases...'
                      : 'Yellow: Compiling and executing in isolated sandbox...'}
                  </span>
                </div>
              )}

              {consoleTab === 'output' && (
                <div className="space-y-2">
                  {!execState ? (
                    <div className="text-slate-500 flex items-center gap-2">
                      <Terminal className="w-4 h-4" />
                      <span>Click Run Code / Run Tests to view program output.</span>
                    </div>
                  ) : (
                    <>
                      <div className="flex items-center gap-3 font-mono">
                        <span
                          className={`font-semibold ${
                            execState.ok
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-red-600 dark:text-red-400'
                          }`}
                        >
                          Status: {execState.status}
                        </span>
                        <span className="text-slate-500 tabular-nums">Time: {execState.executionTimeMs}ms</span>
                        {execState.memoryKb && (
                          <span className="text-slate-500 tabular-nums">Memory: {execState.memoryKb} KB</span>
                        )}
                        <span className="text-slate-500">Provider: {execState.provider}</span>
                      </div>
                      <pre className="p-3 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 font-mono text-xs whitespace-pre-wrap text-slate-900 dark:text-slate-100">
                        {execState.stdout || '(No standard output)'}
                      </pre>
                    </>
                  )}
                </div>
              )}

              {consoleTab === 'custom' && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="font-semibold text-slate-700 dark:text-slate-300">
                      Standard Input (stdin)
                    </label>
                    <button
                      type="button"
                      disabled={runningStatus !== 'idle'}
                      onClick={handleRunCustom}
                      className="px-3 py-1 rounded-md bg-sky-600 hover:bg-sky-700 text-white font-semibold"
                    >
                      Run with Custom Input
                    </button>
                  </div>
                  <textarea
                    rows={5}
                    value={customInput}
                    onChange={(e) => setCustomInput(e.target.value)}
                    placeholder="Enter custom test input here..."
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-2.5 font-mono text-xs text-slate-900 dark:text-slate-100"
                  />
                </div>
              )}

              {consoleTab === 'samples' && (
                <div className="space-y-3">
                  {!problem ? (
                    <div className="text-slate-500">Select a problem from the dropdown above to run sample test cases.</div>
                  ) : (
                    <>
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-slate-700 dark:text-slate-300">
                          Visible Sample Test Cases ({problem.testCases.length})
                        </span>
                        <button
                          type="button"
                          onClick={() => handleRunSampleTests()}
                          disabled={runningStatus !== 'idle'}
                          className="px-3 py-1 rounded-md bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 font-semibold"
                        >
                          Run All Sample Tests
                        </button>
                      </div>
                      {execState?.testResults && (
                        <ResultsTable results={execState.testResults.filter((r) => !r.isHidden)} />
                      )}
                    </>
                  )}
                </div>
              )}

              {consoleTab === 'submission' && (
                <div className="space-y-3">
                  {!execState?.testResults ? (
                    <div className="text-slate-500">
                      Click Submit to compile and evaluate against all visible and hidden test cases.
                    </div>
                  ) : (
                    <>
                      <div className="flex flex-wrap items-center gap-4 p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
                        <div className="font-bold text-sm">
                          Verdict:{' '}
                          <span
                            className={
                              execState.status === 'Accepted'
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : 'text-red-600 dark:text-red-400'
                            }
                          >
                            {execState.status}
                          </span>
                        </div>
                        <div className="font-mono tabular-nums">
                          Total: <strong>{execState.summary?.total}</strong>
                        </div>
                        <div className="font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
                          Passed: <strong>{execState.summary?.passed}</strong>
                        </div>
                        <div className="font-mono tabular-nums text-red-600 dark:text-red-400">
                          Failed: <strong>{execState.summary?.failed}</strong>
                        </div>
                        <div className="font-mono tabular-nums text-slate-500">
                          Time: {execState.executionTimeMs}ms
                        </div>
                        {execState.memoryKb && (
                          <div className="font-mono tabular-nums text-slate-500">
                            Memory: {execState.memoryKb} KB
                          </div>
                        )}
                      </div>
                      <ResultsTable results={execState.testResults} />
                    </>
                  )}
                </div>
              )}

              {consoleTab === 'compile-errors' && (
                <div className="space-y-2.5">
                  {compileErrors.length === 0 ? (
                    <div className="text-slate-500">No compilation errors reported.</div>
                  ) : (
                    compileErrors.map((err, idx) => (
                      <DiagnosticCard key={idx} err={err} onJump={() => jumpToLine(err.line, err.column)} />
                    ))
                  )}
                </div>
              )}

              {consoleTab === 'runtime-errors' && (
                <div className="space-y-2.5">
                  {runtimeAndLogicalErrors.length === 0 ? (
                    <div className="text-slate-500">No runtime, timeout, or logical test errors reported.</div>
                  ) : (
                    runtimeAndLogicalErrors.map((err, idx) => (
                      <DiagnosticCard key={idx} err={err} onJump={() => jumpToLine(err.line, err.column)} />
                    ))
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

const ResultsTable: React.FC<{ results: NonNullable<ExecutionResponse['testResults']> }> = ({ results }) => (
  <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
    <table className="w-full text-left text-xs">
      <thead className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-500">
        <tr>
          <th className="px-3 py-2 font-semibold">Test Case</th>
          <th className="px-3 py-2 font-semibold">Expected Output</th>
          <th className="px-3 py-2 font-semibold">Actual Output</th>
          <th className="px-3 py-2 font-semibold text-right">Time</th>
          <th className="px-3 py-2 font-semibold text-right">Status</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
        {results.map((r) => (
          <tr key={r.testCaseId} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
            <td className="px-3 py-2 font-medium text-slate-800 dark:text-slate-200">
              {r.isHidden ? `Hidden Test ${r.index}` : `Test ${r.index}`}
            </td>
            <td className="px-3 py-2 font-mono text-slate-600 dark:text-slate-300">
              {r.isHidden ? 'Private (Hidden)' : <pre className="whitespace-pre-wrap">{r.expectedOutput}</pre>}
            </td>
            <td className="px-3 py-2 font-mono text-slate-600 dark:text-slate-300">
              {r.isHidden ? 'Protected' : <pre className="whitespace-pre-wrap">{r.actualOutput || '(empty)'}</pre>}
            </td>
            <td className="px-3 py-2 font-mono tabular-nums text-right text-slate-500">{r.executionTimeMs}ms</td>
            <td className="px-3 py-2 text-right">
              <span
                className={`inline-flex items-center gap-1 font-semibold ${
                  r.status === 'Passed'
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : r.status === 'Running'
                      ? 'text-amber-600 dark:text-amber-400'
                      : r.status === 'Not Executed'
                        ? 'text-slate-500'
                        : 'text-red-600 dark:text-red-400'
                }`}
              >
                {r.status === 'Passed' ? (
                  <CheckCircle2 className="w-3.5 h-3.5" />
                ) : r.status === 'Not Executed' ? (
                  <Clock className="w-3.5 h-3.5" />
                ) : (
                  <XCircle className="w-3.5 h-3.5" />
                )}
                <span>{r.status}</span>
              </span>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  </div>
);

const DiagnosticCard: React.FC<{ err: DiagnosticError; onJump: () => void }> = ({ err, onJump }) => (
  <div className="rounded-lg border border-red-200 dark:border-red-900/60 bg-white dark:bg-slate-900 p-3 space-y-1.5">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div className="flex items-center gap-2 font-semibold text-red-700 dark:text-red-400">
        <AlertTriangle className="w-4 h-4 shrink-0" />
        <span>
          {err.category} · {err.errorType}
        </span>
      </div>
      {err.line && (
        <button
          type="button"
          onClick={onJump}
          className="font-mono text-[11px] font-semibold text-sky-600 dark:text-sky-400 hover:underline"
        >
          Jump to {err.file ? `${err.file}:` : 'Line '}
          {err.line}
          {err.column ? `:${err.column}` : ''}
        </button>
      )}
    </div>
    <div className="font-mono text-xs text-slate-800 dark:text-slate-200 bg-slate-50 dark:bg-slate-950 p-2 rounded border border-slate-200 dark:border-slate-800">
      {err.rawMessage}
    </div>
    {err.relevantLine && (
      <div className="font-mono text-xs text-red-700 dark:text-red-300">
        Code Line {err.line}: <code>{err.relevantLine}</code>
      </div>
    )}
    <p className="text-slate-700 dark:text-slate-300">
      <strong>Explanation:</strong> {err.explanation}
    </p>
    <p className="text-emerald-700 dark:text-emerald-400">
      <strong>Suggested correction:</strong> {err.suggestedFix}
    </p>
  </div>
);
