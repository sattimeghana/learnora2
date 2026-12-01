import React, { useEffect, useMemo, useState } from 'react';
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  RotateCcw,
  Plus,
  Minus,
} from 'lucide-react';
import type { VisualizerType } from '../../shared/types';

interface AnimatedVisualizerProps {
  initialType?: VisualizerType;
  allowModeSwitch?: boolean;
}

const MODES: { id: VisualizerType; label: string }[] = [
  { id: 'loops', label: 'Loops & Conditionals' },
  { id: 'pointers', label: 'Pointers & Memory' },
  { id: 'arrays', label: 'Arrays & Strings' },
  { id: 'linked-list', label: 'Linked Lists' },
  { id: 'stack-queue', label: 'Stacks & Queues' },
  { id: 'trees-graphs', label: 'Trees & Graphs' },
  { id: 'sorting-searching', label: 'Search & Sort' },
];

export const AnimatedVisualizer: React.FC<AnimatedVisualizerProps> = ({
  initialType = 'sorting-searching',
  allowModeSwitch = true,
}) => {
  const [mode, setMode] = useState<VisualizerType>(initialType);
  const [speed, setSpeed] = useState<number>(1);
  const [playing, setPlaying] = useState(false);
  const [stepIndex, setStepIndex] = useState(0);

  // Mode-specific interactive state
  const [loopLimit, setLoopLimit] = useState(5);
  const [ptrOffset, setPtrOffset] = useState(0);
  const [heapAllocated, setHeapAllocated] = useState(true);
  const [linkedNodes, setLinkedNodes] = useState<number[]>([12, 27, 45, 68]);
  const [newNodeVal, setNewNodeVal] = useState(84);
  const [sqSubMode, setSqSubMode] = useState<'stack' | 'queue'>('stack');
  const [stackItems, setStackItems] = useState<number[]>([10, 25, 40]);
  const [queueItems, setQueueItems] = useState<number[]>([14, 28, 42]);
  const [tgSubMode, setTgSubMode] = useState<'bst' | 'bfs'>('bst');
  const [algoSubMode, setAlgoSubMode] = useState<'binary-search' | 'bubble-sort'>('binary-search');
  const [searchTarget, setSearchTarget] = useState(16);

  useEffect(() => {
    setMode(initialType);
    setStepIndex(0);
    setPlaying(false);
  }, [initialType]);

  // Build deterministic step frames per mode
  const frames = useMemo(() => {
    if (mode === 'loops') {
      const list: {
        line: number;
        i: number;
        sum: number;
        branch: string;
        note: string;
      }[] = [{ line: 1, i: 1, sum: 0, branch: 'INIT', note: 'Initialize sum = 0 and loop counter i = 1.' }];
      let sum = 0;
      for (let i = 1; i <= loopLimit; i++) {
        list.push({
          line: 2,
          i,
          sum,
          branch: `CHECK (${i} <= ${loopLimit}) -> TRUE`,
          note: `Condition i <= ${loopLimit} evaluates to true; enter loop body.`,
        });
        if (i % 2 === 1) {
          sum += i;
          list.push({
            line: 3,
            i,
            sum,
            branch: `IF (${i} % 2 == 1) -> ODD BRANCH`,
            note: `${i} is odd: add ${i} to sum -> sum becomes ${sum}.`,
          });
        } else {
          list.push({
            line: 4,
            i,
            sum,
            branch: `ELSE (${i} is even) -> SKIP`,
            note: `${i} is even: skip addition via else branch.`,
          });
        }
      }
      list.push({
        line: 6,
        i: loopLimit + 1,
        sum,
        branch: `CHECK (${loopLimit + 1} <= ${loopLimit}) -> FALSE`,
        note: `Loop terminates cleanly. Final odd sum = ${sum}.`,
      });
      return list;
    }

    if (mode === 'pointers') {
      const arr = [10, 20, 30, 40];
      return arr.map((val, idx) => ({
        offset: idx,
        addr: `0x7ffd100${(idx * 4).toString(16).toUpperCase()}`,
        val,
        note: `Pointer (p + ${idx}) points to address 0x7ffd100${(idx * 4).toString(16).toUpperCase()} storing value ${val}.`,
      }));
    }

    if (mode === 'arrays') {
      const base = ['L', 'E', 'A', 'R', 'N', '\\0'];
      const steps: { arr: string[]; left: number; right: number; note: string }[] = [];
      const cur = [...base];
      let l = 0;
      let r = 4; // exclude '\0'
      steps.push({ arr: [...cur], left: l, right: r, note: 'Initial char array with null terminator \\0 at index 5.' });
      while (l < r) {
        steps.push({
          arr: [...cur],
          left: l,
          right: r,
          note: `Compare left=${l} ('${cur[l]}') and right=${r} ('${cur[r]}') before swapping.`,
        });
        const tmp = cur[l];
        cur[l] = cur[r];
        cur[r] = tmp;
        steps.push({
          arr: [...cur],
          left: l,
          right: r,
          note: `Swapped index ${l} and ${r} in-place. Null terminator \\0 remains untouched.`,
        });
        l++;
        r--;
      }
      steps.push({
        arr: [...cur],
        left: l,
        right: r,
        note: `Pointers met at index ${l}. Reversed string = "${cur.slice(0, 5).join('')}".`,
      });
      return steps;
    }

    if (mode === 'linked-list') {
      return linkedNodes.map((val, idx) => ({
        activeIdx: idx,
        note: `Visiting node #${idx + 1} (data = ${val}) -> following next pointer${
          idx + 1 < linkedNodes.length ? ` to ${linkedNodes[idx + 1]}` : ' to NULL'
        }.`,
      }));
    }

    if (mode === 'stack-queue') {
      if (sqSubMode === 'stack') {
        return stackItems.map((val, idx) => ({
          activeIdx: idx,
          note: `Stack slot [${idx}] holds ${val}${idx === stackItems.length - 1 ? ' (TOP - next to Pop)' : ''}.`,
        }));
      }
      return queueItems.map((val, idx) => ({
        activeIdx: idx,
        note: `Queue slot [${idx}] holds ${val}${idx === 0 ? ' (FRONT)' : ''}${
          idx === queueItems.length - 1 ? ' (REAR)' : ''
        }.`,
      }));
    }

    if (mode === 'trees-graphs') {
      if (tgSubMode === 'bst') {
        const order = [
          { node: 8, note: 'Start at root 8; recurse left subtree.' },
          { node: 3, note: 'Visit subtree root 3; recurse left child.' },
          { node: 1, note: 'Inorder visits leaf 1 first (smallest value).' },
          { node: 3, note: 'Backtrack and emit 3.' },
          { node: 6, note: 'Visit right child 6 -> Inorder output so far: 1, 3, 6.' },
          { node: 8, note: 'Backtrack to root 8 and emit 8.' },
          { node: 10, note: 'Visit right subtree root 10.' },
          { node: 14, note: 'Visit rightmost leaf 14 -> Complete sorted Inorder: 1, 3, 6, 8, 10, 14.' },
        ];
        return order;
      }
      return [
        { node: 0, queue: [0], visited: [0], note: 'BFS Start: enqueue source vertex 0, mark visited.' },
        { node: 1, queue: [1, 2], visited: [0, 1, 2], note: 'Dequeue 0; discover neighbors 1 and 2 into Queue.' },
        { node: 2, queue: [2, 3], visited: [0, 1, 2, 3], note: 'Dequeue 1; enqueue unvisited neighbor 3.' },
        { node: 3, queue: [3, 4], visited: [0, 1, 2, 3, 4], note: 'Dequeue 2; enqueue unvisited neighbor 4.' },
        { node: 4, queue: [], visited: [0, 1, 2, 3, 4], note: 'Dequeue 3 then 4. BFS order complete: 0 -> 1 -> 2 -> 3 -> 4.' },
      ];
    }

    // sorting-searching
    if (algoSubMode === 'binary-search') {
      const arr = [2, 5, 8, 12, 16, 23, 38, 56];
      const steps: { arr: number[]; lo: number; mid: number; hi: number; found: boolean; note: string }[] = [];
      let lo = 0;
      let hi = arr.length - 1;
      while (lo <= hi) {
        const mid = Math.floor((lo + hi) / 2);
        if (arr[mid] === searchTarget) {
          steps.push({
            arr,
            lo,
            mid,
            hi,
            found: true,
            note: `arr[${mid}] == ${searchTarget}! Target found at index ${mid} in ${steps.length + 1} comparisons.`,
          });
          break;
        } else if (arr[mid] < searchTarget) {
          steps.push({
            arr,
            lo,
            mid,
            hi,
            found: false,
            note: `arr[${mid}] = ${arr[mid]} < ${searchTarget}: discard left half, set lo = ${mid + 1}.`,
          });
          lo = mid + 1;
        } else {
          steps.push({
            arr,
            lo,
            mid,
            hi,
            found: false,
            note: `arr[${mid}] = ${arr[mid]} > ${searchTarget}: discard right half, set hi = ${mid - 1}.`,
          });
          hi = mid - 1;
        }
      }
      if (!steps.some((s) => s.found)) {
        steps.push({
          arr,
          lo,
          mid: -1,
          hi,
          found: false,
          note: `lo (${lo}) > hi (${hi}): target ${searchTarget} is not in the array (returns -1).`,
        });
      }
      return steps;
    }

    // bubble-sort
    const arr = [42, 18, 55, 11, 29, 8];
    const bSteps: { arr: number[]; cmp: [number, number]; sortedFrom: number; note: string }[] = [
      { arr: [...arr], cmp: [-1, -1], sortedFrom: arr.length, note: 'Initial unsorted array of 6 integers.' },
    ];
    for (let i = 0; i < arr.length - 1; i++) {
      for (let j = 0; j < arr.length - 1 - i; j++) {
        const willSwap = arr[j] > arr[j + 1];
        bSteps.push({
          arr: [...arr],
          cmp: [j, j + 1],
          sortedFrom: arr.length - i,
          note: `Compare arr[${j}]=${arr[j]} and arr[${j + 1}]=${arr[j + 1]}${willSwap ? ' -> SWAP' : ' -> keep order'}.`,
        });
        if (willSwap) {
          [arr[j], arr[j + 1]] = [arr[j + 1], arr[j]];
        }
      }
    }
    bSteps.push({
      arr: [...arr],
      cmp: [-1, -1],
      sortedFrom: 0,
      note: 'All passes complete! Array is sorted in ascending order.',
    });
    return bSteps;
  }, [mode, loopLimit, linkedNodes, sqSubMode, stackItems, queueItems, tgSubMode, algoSubMode, searchTarget]);

  const maxStep = Math.max(0, frames.length - 1);
  const safeStep = Math.min(stepIndex, maxStep);

  useEffect(() => {
    if (!playing) return;
    if (safeStep >= maxStep) {
      setPlaying(false);
      return;
    }
    const ms = Math.round(950 / speed);
    const id = setTimeout(() => {
      setStepIndex((s) => Math.min(maxStep, s + 1));
    }, ms);
    return () => clearTimeout(id);
  }, [playing, safeStep, maxStep, speed]);

  const currentFrame = frames[safeStep] as Record<string, unknown> | undefined;

  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
      {allowModeSwitch && (
        <div className="flex flex-wrap items-center gap-1.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 p-2.5">
          {MODES.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => {
                setMode(m.id);
                setStepIndex(0);
                setPlaying(false);
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                mode === m.id
                  ? 'bg-sky-600 text-white'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>
      )}

      <div className="grid lg:grid-cols-12">
        {/* Left/Top Stage (7 cols) */}
        <div className="lg:col-span-7 p-5 border-b lg:border-b-0 lg:border-r border-slate-200 dark:border-slate-800 flex flex-col justify-between min-h-[340px]">
          <div>
            <div className="flex items-center justify-between gap-4 mb-4">
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                Interactive Execution Stage · Step <span className="tabular-nums">{safeStep + 1}</span> /{' '}
                <span className="tabular-nums">{frames.length}</span>
              </span>
              <span className="text-xs font-mono text-sky-600 dark:text-sky-400">
                {playing ? '● RUNNING' : '❚❚ PAUSED'}
              </span>
            </div>

            {/* Stage Canvas per Mode */}
            {mode === 'loops' && currentFrame && (
              <div className="grid sm:grid-cols-2 gap-4">
                <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-950 text-slate-100 p-4 font-mono text-xs leading-6">
                  {[
                    '1  int sum = 0;',
                    `2  for (int i = 1; i <= ${loopLimit}; i++) {`,
                    '3      if (i % 2 == 1) sum += i;',
                    '4      else continue;',
                    '5  }',
                    '6  printf("%d", sum);',
                  ].map((txt, idx) => {
                    const lineNum = idx + 1;
                    const active = currentFrame.line === lineNum;
                    return (
                      <div
                        key={lineNum}
                        className={`px-2 rounded ${active ? 'bg-sky-500/25 text-sky-200 font-semibold' : 'text-slate-400'}`}
                      >
                        {txt}
                      </div>
                    );
                  })}
                </div>
                <div className="space-y-3">
                  <div className="grid grid-cols-2 gap-3">
                    <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-3 bg-slate-50 dark:bg-slate-950">
                      <div className="text-xs text-slate-500">Counter (i)</div>
                      <div className="text-2xl font-mono font-bold tabular-nums text-slate-900 dark:text-slate-100 mt-1">
                        {String(currentFrame.i)}
                      </div>
                    </div>
                    <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-3 bg-slate-50 dark:bg-slate-950">
                      <div className="text-xs text-slate-500">Accumulator (sum)</div>
                      <div className="text-2xl font-mono font-bold tabular-nums text-emerald-600 dark:text-emerald-400 mt-1">
                        {String(currentFrame.sum)}
                      </div>
                    </div>
                  </div>
                  <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-3 bg-slate-50 dark:bg-slate-950 text-xs font-mono text-slate-700 dark:text-slate-300">
                    {String(currentFrame.branch)}
                  </div>
                </div>
              </div>
            )}

            {mode === 'pointers' && (
              <div className="space-y-4">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {[10, 20, 30, 40].map((val, idx) => {
                    const activeIdx = playing ? safeStep : ptrOffset;
                    const isPointed = activeIdx === idx;
                    const addr = `0x7ffd100${(idx * 4).toString(16).toUpperCase()}`;
                    return (
                      <button
                        key={addr}
                        type="button"
                        onClick={() => {
                          setPlaying(false);
                          setPtrOffset(idx);
                          setStepIndex(idx);
                        }}
                        className={`rounded-lg border p-3 text-left transition-colors ${
                          isPointed
                            ? 'border-sky-500 bg-sky-50 dark:bg-sky-950/40'
                            : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950'
                        }`}
                      >
                        <div className="text-[11px] font-mono text-slate-500">{addr}</div>
                        <div className="text-xl font-mono font-bold tabular-nums text-slate-900 dark:text-slate-100 mt-1">
                          {val}
                        </div>
                        <div className="text-[11px] font-mono text-sky-600 dark:text-sky-400 mt-1">
                          arr[{idx}] {isPointed ? '<- *p' : ''}
                        </div>
                      </button>
                    );
                  })}
                </div>
                <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-3 bg-slate-50 dark:bg-slate-950 flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
                  <span>
                    Heap Block (`malloc(16)`):{' '}
                    <strong className={heapAllocated ? 'text-emerald-600' : 'text-amber-600'}>
                      {heapAllocated ? 'ALLOCATED (Active)' : 'FREED (free(ptr))'}
                    </strong>
                  </span>
                  <button
                    type="button"
                    onClick={() => setHeapAllocated((v) => !v)}
                    className="px-2.5 py-1 rounded border border-slate-300 dark:border-slate-700 hover:bg-slate-200 dark:hover:bg-slate-800"
                  >
                    {heapAllocated ? 'Call free(ptr)' : 'Call malloc(16)'}
                  </button>
                </div>
              </div>
            )}

            {mode === 'arrays' && currentFrame && (
              <div className="space-y-4">
                <div className="flex flex-wrap gap-2">
                  {(currentFrame.arr as string[]).map((ch, idx) => {
                    const isLeft = currentFrame.left === idx;
                    const isRight = currentFrame.right === idx;
                    const isNull = ch === '\\0';
                    return (
                      <div
                        key={idx}
                        className={`w-14 rounded-lg border p-2.5 text-center ${
                          isNull
                            ? 'border-amber-400 bg-amber-50 dark:bg-amber-950/30'
                            : isLeft || isRight
                              ? 'border-sky-500 bg-sky-50 dark:bg-sky-950/40'
                              : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950'
                        }`}
                      >
                        <div className="text-[11px] font-mono text-slate-500">[{idx}]</div>
                        <div className="text-lg font-mono font-bold text-slate-900 dark:text-slate-100 my-1">{ch}</div>
                        <div className="text-[10px] font-mono text-sky-600 dark:text-sky-400">
                          {isLeft ? 'L' : isRight ? 'R' : isNull ? 'NULL' : ' '}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {mode === 'linked-list' && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-mono font-semibold text-sky-600 dark:text-sky-400">HEAD -&gt;</span>
                  {linkedNodes.map((val, idx) => {
                    const active = safeStep === idx;
                    return (
                      <React.Fragment key={`${val}-${idx}`}>
                        <div
                          className={`flex items-center rounded-lg border font-mono text-xs ${
                            active
                              ? 'border-sky-500 bg-sky-50 dark:bg-sky-950/40 text-sky-700 dark:text-sky-200'
                              : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-200'
                          }`}
                        >
                          <span className="px-3 py-2 font-bold tabular-nums border-r border-slate-200 dark:border-slate-800">
                            {val}
                          </span>
                          <span className="px-2 py-2 text-[11px] text-slate-500">next</span>
                        </div>
                        <span className="font-mono text-xs text-slate-400">-&gt;</span>
                      </React.Fragment>
                    );
                  })}
                  <span className="text-xs font-mono text-amber-600 dark:text-amber-400">NULL</span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="number"
                    value={newNodeVal}
                    onChange={(e) => setNewNodeVal(Number(e.target.value))}
                    className="w-20 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-xs font-mono"
                    aria-label="New node value"
                  />
                  <button
                    type="button"
                    onClick={() => setLinkedNodes((n) => [newNodeVal, ...n.slice(0, 5)])}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-medium"
                  >
                    <Plus className="w-3.5 h-3.5" /> Insert Head
                  </button>
                  <button
                    type="button"
                    onClick={() => setLinkedNodes((n) => [...n.slice(0, 5), newNodeVal])}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium"
                  >
                    <Plus className="w-3.5 h-3.5" /> Insert Tail
                  </button>
                  <button
                    type="button"
                    onClick={() => setLinkedNodes((n) => (n.length > 1 ? n.slice(0, -1) : n))}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium"
                  >
                    <Minus className="w-3.5 h-3.5" /> Pop Tail
                  </button>
                </div>
              </div>
            )}

            {mode === 'stack-queue' && (
              <div className="space-y-4">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setSqSubMode('stack');
                      setStepIndex(0);
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium ${
                      sqSubMode === 'stack'
                        ? 'bg-sky-600 text-white'
                        : 'border border-slate-300 dark:border-slate-700'
                    }`}
                  >
                    Stack (LIFO)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSqSubMode('queue');
                      setStepIndex(0);
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium ${
                      sqSubMode === 'queue'
                        ? 'bg-sky-600 text-white'
                        : 'border border-slate-300 dark:border-slate-700'
                    }`}
                  >
                    Queue / Circular Queue (FIFO)
                  </button>
                </div>

                {sqSubMode === 'stack' ? (
                  <div className="flex items-end gap-6">
                    <div className="flex flex-col-reverse gap-1.5 min-w-[140px]">
                      {stackItems.map((val, idx) => (
                        <div
                          key={idx}
                          className={`rounded-lg border px-4 py-2 text-center font-mono text-sm font-semibold tabular-nums ${
                            idx === stackItems.length - 1
                              ? 'border-sky-500 bg-sky-50 dark:bg-sky-950/40 text-sky-700 dark:text-sky-200'
                              : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950'
                          }`}
                        >
                          {val} {idx === stackItems.length - 1 ? '<- TOP' : ''}
                        </div>
                      ))}
                    </div>
                    <div className="flex flex-col gap-2">
                      <button
                        type="button"
                        onClick={() => setStackItems((s) => (s.length < 6 ? [...s, (s[s.length - 1] ?? 10) + 15] : s))}
                        className="px-3 py-1.5 rounded-lg bg-sky-600 text-white text-xs font-medium"
                      >
                        Push
                      </button>
                      <button
                        type="button"
                        onClick={() => setStackItems((s) => (s.length > 0 ? s.slice(0, -1) : s))}
                        className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium"
                      >
                        Pop
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="flex flex-wrap gap-2">
                      {queueItems.map((val, idx) => (
                        <div
                          key={idx}
                          className={`rounded-lg border px-4 py-2 font-mono text-sm font-semibold tabular-nums ${
                            idx === 0
                              ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/30'
                              : idx === queueItems.length - 1
                                ? 'border-sky-500 bg-sky-50 dark:bg-sky-950/30'
                                : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950'
                          }`}
                        >
                          {val}
                          <div className="text-[10px] font-normal text-slate-500">
                            {idx === 0 ? 'FRONT' : idx === queueItems.length - 1 ? 'REAR' : `[${idx}]`}
                          </div>
                        </div>
                      ))}
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setQueueItems((q) => (q.length < 6 ? [...q, (q[q.length - 1] ?? 10) + 14] : q))}
                        className="px-3 py-1.5 rounded-lg bg-sky-600 text-white text-xs font-medium"
                      >
                        Enqueue
                      </button>
                      <button
                        type="button"
                        onClick={() => setQueueItems((q) => (q.length > 1 ? q.slice(1) : q))}
                        className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium"
                      >
                        Dequeue
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {mode === 'trees-graphs' && currentFrame && (
              <div className="space-y-3">
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setTgSubMode('bst');
                      setStepIndex(0);
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium ${
                      tgSubMode === 'bst' ? 'bg-sky-600 text-white' : 'border border-slate-300 dark:border-slate-700'
                    }`}
                  >
                    BST Inorder Traversal
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setTgSubMode('bfs');
                      setStepIndex(0);
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium ${
                      tgSubMode === 'bfs' ? 'bg-sky-600 text-white' : 'border border-slate-300 dark:border-slate-700'
                    }`}
                  >
                    Graph BFS Traversal
                  </button>
                </div>

                <svg viewBox="0 0 360 190" className="w-full max-w-md h-44 mx-auto">
                  {tgSubMode === 'bst' ? (
                    <>
                      {/* Edges */}
                      <line x1="180" y1="30" x2="100" y2="85" stroke="#64748b" strokeWidth="2" />
                      <line x1="180" y1="30" x2="260" y2="85" stroke="#64748b" strokeWidth="2" />
                      <line x1="100" y1="85" x2="55" y2="145" stroke="#64748b" strokeWidth="2" />
                      <line x1="100" y1="85" x2="140" y2="145" stroke="#64748b" strokeWidth="2" />
                      <line x1="260" y1="85" x2="305" y2="145" stroke="#64748b" strokeWidth="2" />
                      {[
                        { v: 8, x: 180, y: 30 },
                        { v: 3, x: 100, y: 85 },
                        { v: 10, x: 260, y: 85 },
                        { v: 1, x: 55, y: 145 },
                        { v: 6, x: 140, y: 145 },
                        { v: 14, x: 305, y: 145 },
                      ].map((n) => {
                        const active = currentFrame.node === n.v;
                        return (
                          <g key={n.v}>
                            <circle
                              cx={n.x}
                              cy={n.y}
                              r="18"
                              fill={active ? '#0284c7' : '#0f172a'}
                              stroke={active ? '#38bdf8' : '#475569'}
                              strokeWidth="2"
                            />
                            <text
                              x={n.x}
                              y={n.y + 5}
                              textAnchor="middle"
                              fill="#ffffff"
                              fontSize="13"
                              fontFamily="JetBrains Mono, monospace"
                            >
                              {n.v}
                            </text>
                          </g>
                        );
                      })}
                    </>
                  ) : (
                    <>
                      <line x1="80" y1="95" x2="160" y2="40" stroke="#64748b" strokeWidth="2" />
                      <line x1="80" y1="95" x2="160" y2="150" stroke="#64748b" strokeWidth="2" />
                      <line x1="160" y1="40" x2="260" y2="40" stroke="#64748b" strokeWidth="2" />
                      <line x1="160" y1="150" x2="260" y2="40" stroke="#64748b" strokeWidth="2" />
                      <line x1="160" y1="150" x2="260" y2="150" stroke="#64748b" strokeWidth="2" />
                      {[
                        { v: 0, x: 80, y: 95 },
                        { v: 1, x: 160, y: 40 },
                        { v: 2, x: 160, y: 150 },
                        { v: 3, x: 260, y: 40 },
                        { v: 4, x: 260, y: 150 },
                      ].map((n) => {
                        const visited = ((currentFrame.visited as number[]) || []).includes(n.v);
                        const active = currentFrame.node === n.v;
                        return (
                          <g key={n.v}>
                            <circle
                              cx={n.x}
                              cy={n.y}
                              r="18"
                              fill={active ? '#0284c7' : visited ? '#059669' : '#0f172a'}
                              stroke="#94a3b8"
                              strokeWidth="2"
                            />
                            <text
                              x={n.x}
                              y={n.y + 5}
                              textAnchor="middle"
                              fill="#ffffff"
                              fontSize="13"
                              fontFamily="JetBrains Mono, monospace"
                            >
                              {n.v}
                            </text>
                          </g>
                        );
                      })}
                    </>
                  )}
                </svg>
              </div>
            )}

            {mode === 'sorting-searching' && currentFrame && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setAlgoSubMode('binary-search');
                      setStepIndex(0);
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium ${
                      algoSubMode === 'binary-search'
                        ? 'bg-sky-600 text-white'
                        : 'border border-slate-300 dark:border-slate-700'
                    }`}
                  >
                    Binary Search
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAlgoSubMode('bubble-sort');
                      setStepIndex(0);
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium ${
                      algoSubMode === 'bubble-sort'
                        ? 'bg-sky-600 text-white'
                        : 'border border-slate-300 dark:border-slate-700'
                    }`}
                  >
                    Bubble Sort
                  </button>
                </div>

                {algoSubMode === 'binary-search' ? (
                  <div className="flex flex-wrap gap-2">
                    {(currentFrame.arr as number[]).map((val, idx) => {
                      const inWindow = idx >= (currentFrame.lo as number) && idx <= (currentFrame.hi as number);
                      const isMid = idx === (currentFrame.mid as number);
                      const isFound = isMid && Boolean(currentFrame.found);
                      return (
                        <div
                          key={idx}
                          className={`w-14 rounded-lg border p-2.5 text-center transition-colors ${
                            isFound
                              ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40'
                              : isMid
                                ? 'border-sky-500 bg-sky-50 dark:bg-sky-950/40'
                                : inWindow
                                  ? 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950'
                                  : 'border-slate-200 dark:border-slate-800 opacity-40'
                          }`}
                        >
                          <div className="text-[10px] font-mono text-slate-500">[{idx}]</div>
                          <div className="text-base font-mono font-bold tabular-nums">{val}</div>
                          <div className="text-[10px] font-mono text-sky-600 dark:text-sky-400">
                            {isFound ? 'FOUND' : isMid ? 'MID' : idx === currentFrame.lo ? 'LO' : idx === currentFrame.hi ? 'HI' : ''}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="flex items-end gap-2 h-40 pt-4">
                    {(currentFrame.arr as number[]).map((val, idx) => {
                      const cmp = (currentFrame.cmp as [number, number]) || [-1, -1];
                      const isCmp = cmp[0] === idx || cmp[1] === idx;
                      const isSorted = idx >= (currentFrame.sortedFrom as number);
                      return (
                        <div key={idx} className="flex-1 flex flex-col items-center gap-1">
                          <span className="text-xs font-mono tabular-nums text-slate-600 dark:text-slate-300">
                            {val}
                          </span>
                          <div
                            className={`w-full rounded-t-md transition-colors ${
                              isCmp
                                ? 'bg-amber-500'
                                : isSorted
                                  ? 'bg-emerald-600'
                                  : 'bg-sky-600'
                            }`}
                            style={{ height: `${Math.max(20, val * 2)}px` }}
                          />
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="mt-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3 text-sm text-slate-700 dark:text-slate-300">
            {String(currentFrame?.note ?? '')}
          </div>
        </div>

        {/* Right Control & Concept Deck (5 cols) */}
        <div className="lg:col-span-5 p-5 flex flex-col justify-between gap-4 bg-slate-50/60 dark:bg-slate-950/30">
          <div className="space-y-4">
            <div>
              <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Playback Controls</h4>
              <div className="flex flex-wrap items-center gap-2 mt-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setPlaying(false);
                    setStepIndex((s) => Math.max(0, s - 1));
                  }}
                  className="p-2 rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-200 dark:hover:bg-slate-800"
                  aria-label="Step back"
                >
                  <SkipBack className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (safeStep >= maxStep) setStepIndex(0);
                    setPlaying((p) => !p);
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold"
                >
                  {playing ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                  <span>{playing ? 'Pause' : 'Play'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPlaying(false);
                    setStepIndex((s) => Math.min(maxStep, s + 1));
                  }}
                  className="p-2 rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-200 dark:hover:bg-slate-800"
                  aria-label="Step forward"
                >
                  <SkipForward className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPlaying(false);
                    setStepIndex(0);
                  }}
                  className="p-2 rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-200 dark:hover:bg-slate-800"
                  aria-label="Reset visualization"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                <span>Animation Speed</span>
                <span className="font-mono tabular-nums">{speed}x</span>
              </div>
              <div className="flex gap-1.5">
                {[0.5, 1, 1.5, 2].map((sp) => (
                  <button
                    key={sp}
                    type="button"
                    onClick={() => setSpeed(sp)}
                    className={`flex-1 py-1.5 rounded-md text-xs font-mono ${
                      speed === sp
                        ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 font-semibold'
                        : 'border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {sp}x
                  </button>
                ))}
              </div>
            </div>

            {mode === 'loops' && (
              <div>
                <div className="flex justify-between text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  <span>Loop Upper Bound (N)</span>
                  <span className="font-mono tabular-nums">{loopLimit} iterations</span>
                </div>
                <input
                  type="range"
                  min={3}
                  max={8}
                  value={loopLimit}
                  onChange={(e) => {
                    setLoopLimit(Number(e.target.value));
                    setStepIndex(0);
                    setPlaying(false);
                  }}
                  className="w-full accent-sky-600"
                />
              </div>
            )}

            {mode === 'sorting-searching' && algoSubMode === 'binary-search' && (
              <div>
                <div className="flex justify-between text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  <span>Search Target</span>
                  <span className="font-mono tabular-nums">{searchTarget}</span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {[2, 8, 16, 23, 38, 99].map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => {
                        setSearchTarget(t);
                        setStepIndex(0);
                        setPlaying(false);
                      }}
                      className={`px-2.5 py-1 rounded text-xs font-mono ${
                        searchTarget === t
                          ? 'bg-sky-600 text-white'
                          : 'border border-slate-300 dark:border-slate-700'
                      }`}
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="text-xs text-slate-500 dark:text-slate-400 border-t border-slate-200 dark:border-slate-800 pt-3">
            Use Step Back / Step Forward to inspect invariants, or Play to watch automated state transitions at your chosen speed.
          </div>
        </div>
      </div>
    </div>
  );
};
