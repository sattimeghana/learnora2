import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  RotateCcw,
  Maximize2,
  Minimize2,
  CheckCircle2,
  Clock,
  Volume2,
  VolumeX,
  Film,
  Sliders,
  Video,
  BookOpen,
  Terminal,
  Sparkles,
} from 'lucide-react';
import { AnimatedVisualizer } from './AnimatedVisualizer';
import type { VisualizerType } from '../../shared/types';

function parseVideoMedia(url: string):
  | { kind: 'youtube'; embedUrl: string }
  | { kind: 'direct'; src: string }
  | null {
  try {
    const trimmed = url.trim();
    if (!trimmed) return null;
    const parsed = new URL(trimmed);
    const host = parsed.hostname.toLowerCase();

    if (host.includes('youtube.com') || host.includes('youtube-nocookie.com')) {
      if (parsed.pathname.startsWith('/embed/')) {
        return { kind: 'youtube', embedUrl: trimmed };
      }
      if (parsed.pathname.startsWith('/shorts/') || parsed.pathname.startsWith('/live/')) {
        const id = parsed.pathname.split('/')[2];
        if (id) return { kind: 'youtube', embedUrl: `https://www.youtube.com/embed/${encodeURIComponent(id)}` };
      }
      const v = parsed.searchParams.get('v');
      if (v) return { kind: 'youtube', embedUrl: `https://www.youtube.com/embed/${encodeURIComponent(v)}` };
    }

    if (host === 'youtu.be') {
      const id = parsed.pathname.replace(/^\/+/, '').split('/')[0];
      if (id) return { kind: 'youtube', embedUrl: `https://www.youtube.com/embed/${encodeURIComponent(id)}` };
    }

    if (/\.(mp4|webm|ogg|mov)(\?.*)?$/i.test(parsed.pathname)) {
      return { kind: 'direct', src: trimmed };
    }
  } catch {
    return null;
  }
  return null;
}

export function formatDuration(totalSec: number): string {
  const safe = Math.max(0, Math.floor(totalSec));
  const m = Math.floor(safe / 60);
  const s = Math.floor(safe % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export interface LessonPlayerProps {
  title: string;
  durationSec: number;
  subjectName?: string;
  summary?: string;
  explanation?: string;
  realWorldExample?: string;
  algorithmSteps?: string[];
  narrationSteps?: string[];
  codeSnippet?: string;
  codeLanguage?: string;
  expectedOutput?: string;
  revisionNotes?: string[];
  complexity?: { time: string; space: string };
  videoUrl?: string;
  visualizerType?: VisualizerType;
  initialSeconds?: number;
  completed?: boolean;
  onProgressTick?: (seconds: number) => void;
  onMarkComplete?: () => void;
}

interface VideoScene {
  id: string;
  kind: 'overview' | 'step' | 'output';
  label: string;
  headline: string;
  caption: string;
  highlightLineRange?: [number, number];
  stepNumber?: number;
}

type PlayerTab = 'animated-video' | 'interactive-lab' | 'external-video';

const AnimatedSceneGraphic: React.FC<{
  scene: VideoScene;
  sceneIdx: number;
  totalScenes: number;
  title: string;
  subjectName?: string;
  visualizerType: VisualizerType;
  realWorldExample?: string;
  complexity?: { time: string; space: string };
  expectedOutput?: string;
  revisionNotes: string[];
}> = ({
  scene,
  sceneIdx,
  totalScenes,
  title,
  subjectName,
  visualizerType,
  realWorldExample,
  complexity,
  expectedOutput,
  revisionNotes,
}) => {
  const lower = `${title} ${subjectName || ''}`.toLowerCase();

  // Pick domain-specific visual tokens so every topic looks genuinely tailored
  const visualFamily:
    | 'dbms'
    | 'web'
    | 'js-async'
    | 'pointers'
    | 'arrays'
    | 'linked-list'
    | 'stack-queue'
    | 'trees-graphs'
    | 'sorting-searching'
    | 'loops' = useMemo(() => {
    if (lower.includes('dbms') || lower.includes('normal') || lower.includes('acid') || lower.includes('sql')) {
      return 'dbms';
    }
    if (lower.includes('rest') || lower.includes('http') || lower.includes('web')) {
      return 'web';
    }
    if (lower.includes('closure') || lower.includes('event loop') || lower.includes('promise') || lower.includes('async')) {
      return 'js-async';
    }
    return visualizerType;
  }, [lower, visualizerType]);

  if (scene.kind === 'overview') {
    return (
      <div className="h-full flex flex-col justify-between gap-4 p-5 bg-gradient-to-br from-slate-900 via-slate-950 to-sky-950/60 rounded-xl border border-slate-800">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-sky-400">
            <Sparkles className="w-3.5 h-3.5" />
            {subjectName ? `${subjectName} · Animated Video Lesson` : 'Topic Video Explanation'}
          </span>
          {complexity && (
            <span className="text-[11px] font-mono text-emerald-400 tabular-nums">
              Time: {complexity.time} · Space: {complexity.space}
            </span>
          )}
        </div>

        <div className="space-y-3 my-auto">
          <h3 className="text-xl sm:text-2xl font-bold text-white leading-snug">{title}</h3>
          <p className="text-sm text-slate-300 leading-relaxed">{scene.caption}</p>

          {/* Animated pipeline preview blocks */}
          <div className="grid grid-cols-3 gap-2.5 pt-2">
            {['1. Concept Intuition', '2. Step Execution', '3. Code & Notes'].map((stage, i) => (
              <div
                key={stage}
                className={`rounded-lg border px-3 py-2.5 text-xs font-medium transition-all duration-500 ${
                  i === 0
                    ? 'border-sky-500 bg-sky-500/15 text-sky-200'
                    : 'border-slate-800 bg-slate-900/80 text-slate-400'
                }`}
              >
                {stage}
              </div>
            ))}
          </div>
        </div>

        {realWorldExample && (
          <div className="rounded-lg border border-slate-800 bg-slate-900/90 px-3.5 py-2.5 text-xs text-slate-300">
            <span className="font-semibold text-sky-400">Real-World Application: </span>
            {realWorldExample}
          </div>
        )}
      </div>
    );
  }

  if (scene.kind === 'output') {
    return (
      <div className="h-full flex flex-col justify-between gap-4 p-5 bg-gradient-to-br from-slate-900 via-slate-950 to-emerald-950/40 rounded-xl border border-slate-800">
        <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-emerald-400">
          <span className="inline-flex items-center gap-1.5">
            <Terminal className="w-3.5 h-3.5" /> Verified Output & Revision Summary
          </span>
          <span className="font-mono text-slate-400 tabular-nums">
            Scene {sceneIdx + 1} / {totalScenes}
          </span>
        </div>

        {expectedOutput && (
          <div className="rounded-lg border border-emerald-800/60 bg-slate-950 p-3.5">
            <div className="text-[11px] font-mono text-slate-400 mb-1">Program Console Output</div>
            <pre className="font-mono text-sm text-emerald-400 whitespace-pre-wrap">{expectedOutput}</pre>
          </div>
        )}

        <div className="space-y-2">
          <div className="text-xs font-semibold text-slate-300">Key Topic Takeaways to Remember</div>
          <div className="space-y-1.5">
            {revisionNotes.slice(0, 4).map((note, idx) => (
              <div
                key={idx}
                className="flex items-start gap-2 rounded-lg border border-slate-800 bg-slate-900/80 px-3 py-2 text-xs text-slate-200"
              >
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                <span>{note}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // Animated step visual tailored by visualFamily
  const activeSlot = (scene.stepNumber ?? sceneIdx) % 4;

  return (
    <div className="h-full flex flex-col justify-between gap-3 p-5 bg-slate-950 rounded-xl border border-slate-800">
      <div className="flex items-center justify-between text-[11px] font-mono">
        <span className="text-sky-400 font-semibold">{scene.headline}</span>
        <span className="text-slate-400 tabular-nums">
          Step {scene.stepNumber ?? sceneIdx} · Frame {sceneIdx + 1}/{totalScenes}
        </span>
      </div>

      {/* Topic-matched animated diagram */}
      <div className="my-auto py-2">
        {visualFamily === 'pointers' && (
          <div className="space-y-3">
            <div className="grid grid-cols-4 gap-2">
              {[10, 20, 30, 40].map((val, idx) => {
                const active = idx === activeSlot;
                return (
                  <div
                    key={idx}
                    className={`rounded-lg border p-2.5 text-center transition-all duration-500 ${
                      active ? 'border-sky-400 bg-sky-500/20 scale-[1.03]' : 'border-slate-800 bg-slate-900'
                    }`}
                  >
                    <div className="text-[10px] font-mono text-slate-400">0x10{idx * 4}</div>
                    <div className="text-base font-mono font-bold text-white my-0.5">{val}</div>
                    <div className="text-[10px] font-mono text-sky-400">{active ? '*ptr ->' : `arr[${idx}]`}</div>
                  </div>
                );
              })}
            </div>
            <div className="text-[11px] font-mono text-slate-400 text-center">
              Pointer offset p + {activeSlot} addresses byte +{activeSlot * 4}
            </div>
          </div>
        )}

        {visualFamily === 'arrays' && (
          <div className="flex flex-wrap justify-center gap-2">
            {['L', 'E', 'A', 'R', 'N'].map((ch, idx) => {
              const highlighted = idx === activeSlot || idx === 4 - activeSlot;
              return (
                <div
                  key={idx}
                  className={`w-12 rounded-lg border p-2 text-center transition-all duration-500 ${
                    highlighted ? 'border-sky-400 bg-sky-500/20 -translate-y-1' : 'border-slate-800 bg-slate-900'
                  }`}
                >
                  <div className="text-[10px] font-mono text-slate-400">[{idx}]</div>
                  <div className="text-base font-mono font-bold text-white">{ch}</div>
                </div>
              );
            })}
          </div>
        )}

        {visualFamily === 'linked-list' && (
          <div className="flex flex-wrap items-center justify-center gap-1.5">
            <span className="text-xs font-mono text-sky-400">HEAD -&gt;</span>
            {[12, 27, 45, 68].map((v, idx) => (
              <React.Fragment key={v}>
                <div
                  className={`flex items-center rounded-lg border font-mono text-xs transition-all duration-500 ${
                    idx === activeSlot
                      ? 'border-sky-400 bg-sky-500/20 text-white scale-105'
                      : 'border-slate-800 bg-slate-900 text-slate-300'
                  }`}
                >
                  <span className="px-2.5 py-1.5 font-bold border-r border-slate-800">{v}</span>
                  <span className="px-1.5 py-1.5 text-[10px] text-slate-400">next</span>
                </div>
                <span className="text-slate-500 font-mono text-xs">-&gt;</span>
              </React.Fragment>
            ))}
            <span className="text-xs font-mono text-amber-400">NULL</span>
          </div>
        )}

        {visualFamily === 'stack-queue' && (
          <div className="flex items-end justify-center gap-2 h-24">
            {[10, 25, 40, 55].slice(0, activeSlot + 1).map((v, idx, arr) => {
              const isTop = idx === arr.length - 1;
              return (
                <div
                  key={v}
                  className={`w-16 rounded-lg border px-2 py-2 text-center font-mono text-xs transition-all duration-500 ${
                    isTop ? 'border-sky-400 bg-sky-500/25 text-white -translate-y-1' : 'border-slate-800 bg-slate-900 text-slate-300'
                  }`}
                >
                  <div className="font-bold">{v}</div>
                  <div className="text-[9px] text-sky-300">{isTop ? 'ACTIVE' : `Slot ${idx}`}</div>
                </div>
              );
            })}
          </div>
        )}

        {visualFamily === 'trees-graphs' && (
          <svg viewBox="0 0 320 130" className="w-full max-w-xs h-32 mx-auto">
            <line x1="160" y1="22" x2="90" y2="68" stroke="#475569" strokeWidth="2" />
            <line x1="160" y1="22" x2="230" y2="68" stroke="#475569" strokeWidth="2" />
            <line x1="90" y1="68" x2="55" y2="110" stroke="#475569" strokeWidth="2" />
            <line x1="90" y1="68" x2="125" y2="110" stroke="#475569" strokeWidth="2" />
            <line x1="230" y1="68" x2="265" y2="110" stroke="#475569" strokeWidth="2" />
            {[
              { label: '8', x: 160, y: 22, idx: 0 },
              { label: '3', x: 90, y: 68, idx: 1 },
              { label: '10', x: 230, y: 68, idx: 2 },
              { label: '1', x: 55, y: 110, idx: 3 },
              { label: '6', x: 125, y: 110, idx: 1 },
              { label: '14', x: 265, y: 110, idx: 2 },
            ].map((node, i) => {
              const active = node.idx === activeSlot;
              return (
                <g key={i}>
                  <circle
                    cx={node.x}
                    cy={node.y}
                    r="14"
                    fill={active ? '#0284c7' : '#0f172a'}
                    stroke={active ? '#38bdf8' : '#475569'}
                    strokeWidth="2"
                  />
                  <text
                    x={node.x}
                    y={node.y + 4}
                    textAnchor="middle"
                    fill="#ffffff"
                    fontSize="11"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    {node.label}
                  </text>
                </g>
              );
            })}
          </svg>
        )}

        {visualFamily === 'sorting-searching' && (
          <div className="flex items-end justify-center gap-2 h-28 px-4">
            {[38, 18, 52, 24, 44, 14].map((val, idx) => {
              const active = idx === activeSlot || idx === activeSlot + 1;
              return (
                <div key={idx} className="flex-1 max-w-[44px] flex flex-col items-center gap-1">
                  <span className="text-[10px] font-mono text-slate-300 tabular-nums">{val}</span>
                  <div
                    className={`w-full rounded-t transition-all duration-500 ${
                      active ? 'bg-amber-400' : idx < activeSlot ? 'bg-emerald-500' : 'bg-sky-600'
                    }`}
                    style={{ height: `${val * 1.4}px` }}
                  />
                </div>
              );
            })}
          </div>
        )}

        {visualFamily === 'dbms' && (
          <div className="grid grid-cols-4 gap-2">
            {['Atomicity', 'Consistency', 'Isolation', 'Durability'].map((pillar, idx) => (
              <div
                key={pillar}
                className={`rounded-lg border p-2.5 text-center transition-all duration-500 ${
                  idx === activeSlot
                    ? 'border-emerald-400 bg-emerald-500/20 text-white scale-[1.03]'
                    : 'border-slate-800 bg-slate-900 text-slate-400'
                }`}
              >
                <div className="text-xs font-bold">{pillar.charAt(0)}</div>
                <div className="text-[10px] mt-0.5 truncate">{pillar}</div>
              </div>
            ))}
          </div>
        )}

        {visualFamily === 'web' && (
          <div className="flex items-center justify-between gap-2 px-2">
            {['Client Request', 'Schema Validation', 'Auth & Logic', 'JSON Response'].map((hop, idx) => (
              <React.Fragment key={hop}>
                <div
                  className={`flex-1 rounded-lg border px-2 py-2.5 text-center text-[11px] font-medium transition-all duration-500 ${
                    idx === activeSlot
                      ? 'border-sky-400 bg-sky-500/20 text-white'
                      : 'border-slate-800 bg-slate-900 text-slate-400'
                  }`}
                >
                  {hop}
                </div>
                {idx < 3 && <span className="text-slate-500 text-xs font-mono">-&gt;</span>}
              </React.Fragment>
            ))}
          </div>
        )}

        {visualFamily === 'js-async' && (
          <div className="grid grid-cols-3 gap-2">
            {[
              { name: 'Call Stack', sub: 'Sync frames' },
              { name: 'Microtasks', sub: 'Promise.then' },
              { name: 'Task Queue', sub: 'Timers / I/O' },
            ].map((q, idx) => (
              <div
                key={q.name}
                className={`rounded-lg border p-3 text-center transition-all duration-500 ${
                  idx === activeSlot % 3
                    ? 'border-sky-400 bg-sky-500/20 text-white'
                    : 'border-slate-800 bg-slate-900 text-slate-400'
                }`}
              >
                <div className="text-xs font-semibold">{q.name}</div>
                <div className="text-[10px] text-slate-400 mt-0.5">{q.sub}</div>
              </div>
            ))}
          </div>
        )}

        {visualFamily === 'loops' && (
          <div className="flex items-center justify-center gap-2">
            {['Init State', 'Condition Check', 'Execute Block', 'Update & Repeat'].map((phase, idx) => (
              <div
                key={phase}
                className={`flex-1 rounded-lg border px-2 py-3 text-center text-[11px] font-medium transition-all duration-500 ${
                  idx === activeSlot
                    ? 'border-sky-400 bg-sky-500/20 text-white scale-[1.03]'
                    : 'border-slate-800 bg-slate-900 text-slate-400'
                }`}
              >
                {phase}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Synchronized video narration subtitle */}
      <div className="rounded-lg border border-slate-800 bg-slate-900/90 px-3.5 py-2.5">
        <div className="text-[10px] font-semibold uppercase tracking-wider text-sky-400 mb-0.5">
          Video Explanation Caption
        </div>
        <div className="text-xs sm:text-sm text-slate-100 leading-relaxed">{scene.caption}</div>
      </div>
    </div>
  );
};

export const LessonPlayer: React.FC<LessonPlayerProps> = ({
  title,
  durationSec,
  subjectName,
  summary,
  explanation,
  realWorldExample,
  algorithmSteps = [],
  narrationSteps = [],
  codeSnippet,
  codeLanguage,
  expectedOutput,
  revisionNotes = [],
  complexity,
  videoUrl,
  visualizerType = 'loops',
  initialSeconds = 0,
  completed = false,
  onProgressTick,
  onMarkComplete,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const media = useMemo(() => (videoUrl ? parseVideoMedia(videoUrl) : null), [videoUrl]);

  const [activeTab, setActiveTab] = useState<PlayerTab>(media ? 'external-video' : 'animated-video');
  const [playing, setPlaying] = useState(false);
  const [voiceEnabled, setVoiceEnabled] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showNotesDrawer, setShowNotesDrawer] = useState(true);

  const stepsList = useMemo(() => {
    const merged = algorithmSteps.length > 0 ? algorithmSteps : narrationSteps;
    return merged.filter(Boolean);
  }, [algorithmSteps, narrationSteps]);

  const codeLines = useMemo(() => (codeSnippet ? codeSnippet.split('\n') : []), [codeSnippet]);

  const scenes = useMemo<VideoScene[]>(() => {
    const list: VideoScene[] = [
      {
        id: 'scene-overview',
        kind: 'overview',
        label: 'Intro',
        headline: 'Concept Overview',
        caption:
          summary ||
          explanation ||
          `Animated explanation of ${title}, including core concepts, code demonstration, and exam takeaways.`,
        highlightLineRange: codeLines.length > 0 ? [0, Math.min(2, codeLines.length - 1)] : undefined,
      },
    ];

    const stepCount = Math.max(1, stepsList.length);
    stepsList.forEach((step, idx) => {
      const lineStart = codeLines.length > 0 ? Math.floor((idx / stepCount) * codeLines.length) : 0;
      const lineEnd =
        codeLines.length > 0
          ? Math.min(codeLines.length - 1, Math.max(lineStart, Math.floor(((idx + 1) / stepCount) * codeLines.length) - 1))
          : 0;
      list.push({
        id: `scene-step-${idx}`,
        kind: 'step',
        label: `Step ${idx + 1}`,
        stepNumber: idx + 1,
        headline: `Step ${idx + 1} of ${stepsList.length}`,
        caption: step,
        highlightLineRange: codeLines.length > 0 ? [lineStart, lineEnd] : undefined,
      });
    });

    if (expectedOutput || revisionNotes.length > 0) {
      list.push({
        id: 'scene-output',
        kind: 'output',
        label: 'Output & Notes',
        headline: 'Verified Output & Key Notes',
        caption: expectedOutput
          ? `Expected output verified: ${expectedOutput.replace(/\s+/g, ' ').trim()}`
          : revisionNotes[0] || `Summary of ${title}`,
        highlightLineRange: codeLines.length > 0 ? [Math.max(0, codeLines.length - 2), codeLines.length - 1] : undefined,
      });
    }

    return list;
  }, [title, summary, explanation, stepsList, codeLines.length, expectedOutput, revisionNotes]);

  const safeDuration = Math.max(60, durationSec || 300);
  const initialScene =
    initialSeconds > 0
      ? Math.min(scenes.length - 1, Math.floor((initialSeconds / safeDuration) * scenes.length))
      : 0;

  const [sceneIdx, setSceneIdx] = useState(initialScene);
  const [elapsedSec, setElapsedSec] = useState(Math.min(initialSeconds, safeDuration));

  // Reset cleanly whenever topic or external video changes
  useEffect(() => {
    setActiveTab(media ? 'external-video' : 'animated-video');
    setPlaying(false);
    setSceneIdx(initialScene);
    setElapsedSec(Math.min(initialSeconds, safeDuration));
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  }, [title, media, initialScene, initialSeconds, safeDuration]);

  // Smooth animated storyboard timer when Playing
  useEffect(() => {
    if (!playing || activeTab !== 'animated-video') return;
    const msPerScene = Math.max(1200, Math.round(4200 / speed));
    const timer = setInterval(() => {
      setSceneIdx((prev) => {
        if (prev + 1 >= scenes.length) {
          setPlaying(false);
          setElapsedSec(safeDuration);
          return prev;
        }
        const next = prev + 1;
        setElapsedSec(Math.round(((next + 0.5) / scenes.length) * safeDuration));
        return next;
      });
    }, msPerScene);
    return () => clearInterval(timer);
  }, [playing, activeTab, speed, scenes.length, safeDuration]);

  // Optional browser speech narration synced with active scene
  useEffect(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    if (!voiceEnabled || !playing || activeTab !== 'animated-video') return;
    const activeScene = scenes[sceneIdx];
    if (!activeScene) return;
    try {
      const utter = new SpeechSynthesisUtterance(activeScene.caption);
      utter.rate = Math.min(2, Math.max(0.75, speed));
      window.speechSynthesis.speak(utter);
    } catch {
      // Speech synthesis unsupported in headless contexts
    }
    return () => {
      window.speechSynthesis.cancel();
    };
  }, [voiceEnabled, playing, activeTab, sceneIdx, scenes, speed]);

  // Persist watch progress checkpoints
  useEffect(() => {
    if (onProgressTick && elapsedSec > 0 && elapsedSec % 10 === 0) {
      onProgressTick(elapsedSec);
    }
  }, [elapsedSec, onProgressTick]);

  const toggleFullscreen = async () => {
    if (!containerRef.current) return;
    if (!document.fullscreenElement) {
      await containerRef.current.requestFullscreen().catch(() => {});
      setIsFullscreen(true);
    } else {
      await document.exitFullscreen().catch(() => {});
      setIsFullscreen(false);
    }
  };

  function jumpToScene(idx: number) {
    const clamped = Math.max(0, Math.min(scenes.length - 1, idx));
    setSceneIdx(clamped);
    setElapsedSec(Math.round((clamped / Math.max(1, scenes.length - 1)) * safeDuration));
  }

  function handleTimelineScrub(sec: number) {
    setElapsedSec(sec);
    const mapped = Math.min(scenes.length - 1, Math.floor((sec / safeDuration) * scenes.length));
    setSceneIdx(mapped);
  }

  const currentScene = scenes[sceneIdx] ?? scenes[0];

  return (
    <div
      ref={containerRef}
      className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden"
    >
      {/* Top Player Control Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60">
        <div className="min-w-0">
          <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">{title}</div>
          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
            <Clock className="w-3.5 h-3.5" />
            <span>
              {formatDuration(elapsedSec)} / {formatDuration(safeDuration)}
            </span>
            <span aria-hidden="true">·</span>
            <span>
              {activeTab === 'external-video'
                ? 'Video Lesson'
                : activeTab === 'interactive-lab'
                  ? 'Interactive Visualizer'
                  : `Animated Video (${sceneIdx + 1}/${scenes.length})`}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Player Mode Switcher */}
          <div className="flex items-center gap-1 p-0.5 rounded-lg bg-slate-200/70 dark:bg-slate-800 text-xs">
            <button
              type="button"
              onClick={() => setActiveTab('animated-video')}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md font-medium transition-colors ${
                activeTab === 'animated-video'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              <Film className="w-3.5 h-3.5" />
              <span>Animated Video</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setPlaying(false);
                setActiveTab('interactive-lab');
              }}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md font-medium transition-colors ${
                activeTab === 'interactive-lab'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              <Sliders className="w-3.5 h-3.5" />
              <span>Interactive Lab</span>
            </button>
            {media && (
              <button
                type="button"
                onClick={() => {
                  setPlaying(false);
                  setActiveTab('external-video');
                }}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md font-medium transition-colors ${
                  activeTab === 'external-video'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                <Video className="w-3.5 h-3.5" />
                <span>Video Lesson</span>
              </button>
            )}
          </div>

          {onMarkComplete && (
            <button
              type="button"
              onClick={onMarkComplete}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                completed
                  ? 'bg-emerald-600 text-white'
                  : 'border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>{completed ? 'Completed' : 'Mark Completed'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={toggleFullscreen}
            className="p-2 rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
            aria-label="Toggle full-screen lesson player"
          >
            {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Mode 1: External YouTube / Direct Video Lesson */}
      {activeTab === 'external-video' && media && (
        <div className="bg-slate-950">
          <div className="aspect-video w-full">
            {media.kind === 'youtube' ? (
              <iframe
                src={media.embedUrl}
                title={title}
                className="w-full h-full"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            ) : (
              <video src={media.src} controls className="w-full h-full bg-black">
                Your browser does not support embedded video playback.
              </video>
            )}
          </div>
          <div className="px-4 py-2 bg-slate-900 border-t border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-300">
            <span>Playing configured video lesson.</span>
            <button
              type="button"
              onClick={() => setActiveTab('animated-video')}
              className="text-sky-400 hover:underline font-medium"
            >
              Switch to Interactive Animated Video Explanation -&gt;
            </button>
          </div>
        </div>
      )}

      {/* Mode 2: Interactive Algorithm Visualizer */}
      {activeTab === 'interactive-lab' && (
        <div className="p-4">
          <AnimatedVisualizer initialType={visualizerType} allowModeSwitch={false} />
        </div>
      )}

      {/* Mode 3: Topic Animated Video Explanation Player */}
      {activeTab === 'animated-video' && (
        <div className="p-4 space-y-4">
          <div className="grid lg:grid-cols-12 gap-4 items-stretch">
            {/* Animated Video Viewport */}
            <div className={`${codeLines.length > 0 ? 'lg:col-span-7' : 'lg:col-span-12'} min-h-[290px]`}>
              <AnimatedSceneGraphic
                scene={currentScene}
                sceneIdx={sceneIdx}
                totalScenes={scenes.length}
                title={title}
                subjectName={subjectName}
                visualizerType={visualizerType}
                realWorldExample={realWorldExample}
                complexity={complexity}
                expectedOutput={expectedOutput}
                revisionNotes={revisionNotes}
              />
            </div>

            {/* Synchronized Code Walkthrough Panel */}
            {codeLines.length > 0 && (
              <div className="lg:col-span-5 rounded-xl border border-slate-800 bg-slate-950 p-4 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between text-[11px] font-mono text-slate-400 mb-2">
                    <span>Synchronized Code ({(codeLanguage || 'code').toUpperCase()})</span>
                    <span className="text-sky-400">{playing ? '● Playing' : 'Paused'}</span>
                  </div>
                  <div className="font-mono text-xs leading-5 overflow-x-auto space-y-0.5 max-h-[240px] overflow-y-auto">
                    {codeLines.map((line, i) => {
                      const [start, end] = currentScene.highlightLineRange ?? [-1, -1];
                      const active = i >= start && i <= end;
                      return (
                        <div
                          key={i}
                          className={`px-2 py-0.5 rounded flex gap-2 ${
                            active ? 'bg-sky-500/25 text-sky-100 font-semibold' : 'text-slate-400'
                          }`}
                        >
                          <span className="w-5 text-right text-slate-600 select-none tabular-nums">{i + 1}</span>
                          <span className="whitespace-pre">{line || ' '}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>
                {expectedOutput && (
                  <div className="mt-3 pt-2.5 border-t border-slate-800 text-[11px] font-mono text-emerald-400 truncate">
                    Out: {expectedOutput.replace(/\s+/g, ' ').trim()}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Scene Chapters Quick Jump */}
          <div className="flex flex-wrap items-center gap-1.5">
            {scenes.map((sc, idx) => (
              <button
                key={sc.id}
                type="button"
                onClick={() => jumpToScene(idx)}
                className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors ${
                  idx === sceneIdx
                    ? 'bg-sky-600 text-white'
                    : idx < sceneIdx
                      ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-900'
                      : 'border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                {sc.label}
              </button>
            ))}
          </div>

          {/* Unified Video Playback Bar */}
          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => {
                setPlaying(false);
                jumpToScene(sceneIdx - 1);
              }}
              className="p-2 rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
              aria-label="Previous scene"
            >
              <SkipBack className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={() => {
                if (!playing && sceneIdx >= scenes.length - 1) {
                  jumpToScene(0);
                }
                setPlaying((p) => !p);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold"
            >
              {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              <span>{playing ? 'Pause Video' : sceneIdx > 0 && sceneIdx < scenes.length - 1 ? 'Resume Video' : 'Play Video'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setPlaying(false);
                jumpToScene(sceneIdx + 1);
              }}
              className="p-2 rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
              aria-label="Next scene"
            >
              <SkipForward className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={() => {
                setPlaying(false);
                jumpToScene(0);
              }}
              className="p-2 rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
              aria-label="Restart video"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>

            <input
              type="range"
              min={0}
              max={safeDuration}
              value={elapsedSec}
              onChange={(e) => handleTimelineScrub(Number(e.target.value))}
              aria-label="Lesson video timeline"
              className="flex-1 min-w-[140px] accent-sky-600"
            />

            <button
              type="button"
              onClick={() => setVoiceEnabled((v) => !v)}
              title={voiceEnabled ? 'Mute voice narration' : 'Enable voice narration'}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-medium ${
                voiceEnabled
                  ? 'border-sky-500 bg-sky-50 dark:bg-sky-950/40 text-sky-700 dark:text-sky-300'
                  : 'border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300'
              }`}
            >
              {voiceEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
              <span className="hidden sm:inline">{voiceEnabled ? 'Voice On' : 'Voice Off'}</span>
            </button>

            <select
              value={speed}
              onChange={(e) => setSpeed(Number(e.target.value))}
              aria-label="Playback speed"
              className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-xs font-mono"
            >
              <option value={0.5}>0.5x</option>
              <option value={1}>1.0x</option>
              <option value={1.5}>1.5x</option>
              <option value={2}>2.0x</option>
            </select>
          </div>
        </div>
      )}

      {/* Directly Attached Topic Notes & Explanation Strip */}
      {(explanation || revisionNotes.length > 0) && (
        <div className="border-t border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/60 px-4 py-3.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800 dark:text-slate-200">
              <BookOpen className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
              <span>Topic Video Notes &amp; Quick Revision</span>
            </div>
            <button
              type="button"
              onClick={() => setShowNotesDrawer((v) => !v)}
              className="text-xs text-sky-600 dark:text-sky-400 hover:underline font-medium"
            >
              {showNotesDrawer ? 'Hide Notes' : 'Show Notes'}
            </button>
          </div>

          {showNotesDrawer && (
            <div className="mt-2.5 grid md:grid-cols-2 gap-4 text-xs">
              {explanation && (
                <div className="text-slate-600 dark:text-slate-300 leading-relaxed">
                  <span className="font-semibold text-slate-800 dark:text-slate-100">Explanation: </span>
                  {explanation}
                </div>
              )}
              {revisionNotes.length > 0 && (
                <div>
                  <div className="font-semibold text-slate-800 dark:text-slate-100 mb-1">Key Revision Notes:</div>
                  <ul className="list-disc pl-4 space-y-1 text-slate-600 dark:text-slate-300">
                    {revisionNotes.map((note, idx) => (
                      <li key={idx}>{note}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
