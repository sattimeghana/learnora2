import React, { useEffect, useRef, useState } from 'react';
import { Play, Pause, Maximize2, Minimize2, CheckCircle2, Clock } from 'lucide-react';
import { AnimatedVisualizer } from './AnimatedVisualizer';
import type { VisualizerType } from '../../shared/types';

function toYouTubeEmbedUrl(url: string): string | null {
  try {
    const parsed = new URL(url);
    if (parsed.hostname.includes('youtube.com')) {
      if (parsed.pathname.startsWith('/embed/')) return url;
      const v = parsed.searchParams.get('v');
      if (v) return `https://www.youtube.com/embed/${encodeURIComponent(v)}`;
    }
    if (parsed.hostname === 'youtu.be') {
      const id = parsed.pathname.slice(1);
      if (id) return `https://www.youtube.com/embed/${encodeURIComponent(id)}`;
    }
  } catch {
    return null;
  }
  return null;
}

export function formatDuration(totalSec: number): string {
  const m = Math.floor(totalSec / 60);
  const s = Math.floor(totalSec % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

interface LessonPlayerProps {
  title: string;
  durationSec: number;
  videoUrl?: string;
  visualizerType?: VisualizerType;
  initialSeconds?: number;
  completed?: boolean;
  onProgressTick?: (seconds: number) => void;
  onMarkComplete?: () => void;
  narrationSteps?: string[];
}

export const LessonPlayer: React.FC<LessonPlayerProps> = ({
  title,
  durationSec,
  videoUrl,
  visualizerType = 'loops',
  initialSeconds = 0,
  completed = false,
  onProgressTick,
  onMarkComplete,
  narrationSteps = [],
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [playing, setPlaying] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(Math.min(initialSeconds, durationSec));
  const [speed, setSpeed] = useState(1);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const ytEmbed = videoUrl ? toYouTubeEmbedUrl(videoUrl) : null;

  useEffect(() => {
    setElapsedSec(Math.min(initialSeconds, durationSec));
  }, [initialSeconds, durationSec, title]);

  useEffect(() => {
    if (!playing || ytEmbed) return;
    const id = setInterval(() => {
      setElapsedSec((prev) => {
        const next = Math.min(durationSec, prev + speed);
        if (next >= durationSec) {
          setPlaying(false);
        }
        return next;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [playing, speed, durationSec, ytEmbed]);

  useEffect(() => {
    if (onProgressTick && elapsedSec > 0 && Math.floor(elapsedSec) % 5 === 0) {
      onProgressTick(Math.floor(elapsedSec));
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

  const activeNarrationIdx =
    narrationSteps.length > 0
      ? Math.min(narrationSteps.length - 1, Math.floor((elapsedSec / Math.max(1, durationSec)) * narrationSteps.length))
      : 0;

  return (
    <div
      ref={containerRef}
      className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60">
        <div className="min-w-0">
          <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">{title}</div>
          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
            <Clock className="w-3.5 h-3.5" />
            <span>
              {formatDuration(elapsedSec)} / {formatDuration(durationSec)}
            </span>
            <span aria-hidden="true">·</span>
            <span>{ytEmbed ? 'Admin Video Lesson' : 'Interactive Animated Lesson'}</span>
          </div>
        </div>
        <div className="flex items-center gap-2">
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

      {ytEmbed ? (
        <div className="aspect-video w-full bg-slate-950">
          <iframe
            src={ytEmbed}
            title={title}
            className="w-full h-full"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
          />
        </div>
      ) : (
        <div className="p-4 space-y-4">
          <AnimatedVisualizer initialType={visualizerType} allowModeSwitch={false} />

          {narrationSteps.length > 0 && (
            <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3">
              <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1">
                Synchronized Lesson Step {activeNarrationIdx + 1} of {narrationSteps.length}
              </div>
              <div className="text-sm text-slate-800 dark:text-slate-200">{narrationSteps[activeNarrationIdx]}</div>
            </div>
          )}

          {/* Playback scrubber bar */}
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              onClick={() => setPlaying((p) => !p)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold"
            >
              {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              <span>{playing ? 'Pause Lesson' : elapsedSec > 0 ? 'Resume Lesson' : 'Start Lesson'}</span>
            </button>

            <input
              type="range"
              min={0}
              max={durationSec}
              value={elapsedSec}
              onChange={(e) => setElapsedSec(Number(e.target.value))}
              aria-label="Lesson timeline"
              className="flex-1 min-w-[140px] accent-sky-600"
            />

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
    </div>
  );
};
