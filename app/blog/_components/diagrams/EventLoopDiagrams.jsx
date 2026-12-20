"use client";

import { useState } from "react";
import {
  ConsoleOutput,
  DiagramFrame,
  Inline,
  ModeSwitch,
  PlayButton,
  StepControls,
  useLoopClock,
  useStepper,
} from "./shared";

/* ------------------------------------------------------------------ */
/* The event loop phases                                               */
/* ------------------------------------------------------------------ */

const phases = [
  {
    name: "Timers",
    lines: ["Timers"],
    runs: "Runs `setTimeout()` and `setInterval()` callbacks whose time has come.",
    example: "setTimeout(cb, 0)",
  },
  {
    name: "Pending callbacks",
    lines: ["Pending", "callbacks"],
    runs: "Runs some system-level I/O callbacks that were deferred from the previous loop, like certain TCP errors.",
    example: null,
  },
  {
    name: "Idle, prepare",
    lines: ["Idle,", "prepare"],
    runs: "Used internally by Node. Your own callbacks don't run here.",
    example: null,
  },
  {
    name: "Poll",
    lines: ["Poll"],
    runs: "Picks up new I/O events and runs their callbacks: a finished file read, data arriving on a socket. If nothing else is scheduled, the loop waits here for new events.",
    example: 'fs.readFile("a.txt", cb)',
  },
  {
    name: "Check",
    lines: ["Check"],
    runs: "Runs `setImmediate()` callbacks, straight after the poll phase.",
    example: "setImmediate(cb)",
  },
  {
    name: "Close callbacks",
    lines: ["Close", "callbacks"],
    runs: "Runs close events, like a socket closing. If there's still work left (timers, open connections), the loop goes around again. If not, the process exits.",
    example: 'socket.on("close", cb)',
  },
];

// One step per phase, plus a "drain microtasks" step after every phase that runs JavaScript callbacks.
const loopSteps = phases.flatMap((phase, index) =>
  index === 2 ? [{ phase: index, micro: false }] : [{ phase: index, micro: false }, { phase: index, micro: true }],
);

const CX = 200;
const CY = 190;
const R = 140;
const angleOf = (i) => (-90 + i * 60) * (Math.PI / 180);
const pointOf = (i, r = R) => [CX + r * Math.cos(angleOf(i)), CY + r * Math.sin(angleOf(i))];

function arcPath(from, to) {
  const [x1, y1] = pointOf(from);
  const [x2, y2] = pointOf(to);
  return `M ${x1.toFixed(1)} ${y1.toFixed(1)} A ${R} ${R} 0 0 1 ${x2.toFixed(1)} ${y2.toFixed(1)}`;
}

export function EventLoopCycle() {
  const stepper = useStepper(loopSteps.length, (step) => (loopSteps[step].micro ? 1900 : 2600));
  const { phase, micro } = loopSteps[stepper.step];
  const current = phases[phase];
  const previous = (phase + 5) % 6;

  return (
    <DiagramFrame
      frameRef={stepper.ref}
      eyebrow="The diagram from my notes"
      title="One trip around the event loop"
      description="Each phase has its own queue of callbacks. The microtask queues are drained after every callback, before the loop moves on."
      footer={<StepControls stepper={stepper} />}
    >
      <div className="grid items-center gap-4">
        <svg
          viewBox="0 0 400 380"
          className="mx-auto w-full max-w-[27rem]"
          role="img"
          aria-label={`Event loop diagram. Current phase: ${current.name}${micro ? ", draining microtasks" : ""}.`}
        >
          <defs>
            <marker id="loop-arrow" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
              <path d="M 0 0 L 10 5 L 0 10 z" fill="#8fb9a6" />
            </marker>
          </defs>
          <circle cx={CX} cy={CY} r={R} fill="none" stroke="#c4daca" strokeWidth="2" strokeDasharray="4 7" />
          {phases.map((_, i) => {
            // Small direction arrows halfway between phases.
            const mid = (-90 + i * 60 + 30) * (Math.PI / 180);
            const x = CX + R * Math.cos(mid);
            const y = CY + R * Math.sin(mid);
            const deg = -90 + i * 60 + 30 + 90;
            return (
              <path
                key={`arrow-${i}`}
                d="M -5 -5 L 4 0 L -5 5"
                transform={`translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${deg})`}
                fill="none"
                stroke="#8fb9a6"
                strokeWidth="2"
                strokeLinecap="round"
              />
            );
          })}
          {!micro && (
            <path key={`arc-${stepper.step}`} d={arcPath(previous, phase)} className="loop-arc" fill="none" stroke="#167765" strokeWidth="4" strokeLinecap="round" />
          )}

          {/* Microtask hub */}
          <g className={micro ? "loop-hub is-active" : "loop-hub"}>
            <circle cx={CX} cy={CY} r="68" />
            <text x={CX} y={CY - 22} textAnchor="middle" className="loop-hub-title">
              Microtasks
            </text>
            <text x={CX} y={CY + 2} textAnchor="middle" className="loop-hub-line">
              1. nextTick queue
            </text>
            <text x={CX} y={CY + 22} textAnchor="middle" className="loop-hub-line">
              2. Promise queue
            </text>
          </g>
          {micro && (
            <g key={`pulse-${stepper.step}`}>
              <line
                x1={pointOf(phase, R - 30)[0]}
                y1={pointOf(phase, R - 30)[1]}
                x2={pointOf(phase, 74)[0]}
                y2={pointOf(phase, 74)[1]}
                stroke="#167765"
                strokeWidth="2.5"
                strokeDasharray="4 4"
                markerEnd="url(#loop-arrow)"
                className="loop-link"
              />
            </g>
          )}

          {phases.map((p, i) => {
            const [x, y] = pointOf(i);
            const active = i === phase;
            const width = 104;
            const height = p.lines.length > 1 ? 46 : 34;
            return (
              <g key={p.name} className={active ? "loop-node is-active" : "loop-node"}>
                <rect x={x - width / 2} y={y - height / 2} width={width} height={height} rx="17" />
                {p.lines.map((line, j) => (
                  <text
                    key={line}
                    x={x}
                    y={y + (j - (p.lines.length - 1) / 2) * 16 + 5}
                    textAnchor="middle"
                  >
                    {line}
                  </text>
                ))}
              </g>
            );
          })}
        </svg>

        <div key={stepper.step} className="diagram-panel is-active diagram-fade" aria-live="polite">
          {micro ? (
            <>
              <p className="diagram-panel-title">Between callbacks</p>
              <p className="diagram-lead">Drain the microtasks</p>
              <p className="diagram-small">
                <Inline text={`After each ${current.name.toLowerCase()} callback, Node runs every queued \`process.nextTick()\` callback, then every resolved Promise callback. Only then does it continue.`} />
              </p>
            </>
          ) : (
            <>
              <p className="diagram-panel-title">Phase {phase + 1} of 6</p>
              <p className="diagram-lead">{current.name}</p>
              <p className="diagram-small">
                <Inline text={current.runs} />
              </p>
              {current.example && <code className="diagram-example">{current.example}</code>}
            </>
          )}
        </div>
      </div>
    </DiagramFrame>
  );
}

/* ------------------------------------------------------------------ */
/* Guess the output                                                    */
/* ------------------------------------------------------------------ */

export const orderCode = [
  'console.log("1. Synchronous: start");',
  'setTimeout(() => console.log("Timer: setTimeout"), 0);',
  'setImmediate(() => console.log("Check: setImmediate"));',
  'Promise.resolve().then(() => console.log("Microtask: promise"));',
  'process.nextTick(() => console.log("Microtask: nextTick"));',
  'console.log("2. Synchronous: end");',
];

export const executionOutput = [
  "1. Synchronous: start",
  "2. Synchronous: end",
  "Microtask: nextTick",
  "Microtask: promise",
  "Timer: setTimeout",
  "Check: setImmediate",
];

const q = (tick = [], promise = [], timers = [], check = []) => ({ tick, promise, timers, check });

const orderSteps = [
  { line: 0, stage: "Running synchronous code", running: "console.log()", queues: q(), out: executionOutput.slice(0, 1) },
  { line: 1, stage: "Running synchronous code", running: "setTimeout()", queues: q([], [], ["timeout cb"]), out: executionOutput.slice(0, 1) },
  { line: 2, stage: "Running synchronous code", running: "setImmediate()", queues: q([], [], ["timeout cb"], ["immediate cb"]), out: executionOutput.slice(0, 1) },
  { line: 3, stage: "Running synchronous code", running: "Promise.then()", queues: q([], ["promise cb"], ["timeout cb"], ["immediate cb"]), out: executionOutput.slice(0, 1) },
  { line: 4, stage: "Running synchronous code", running: "process.nextTick()", queues: q(["tick cb"], ["promise cb"], ["timeout cb"], ["immediate cb"]), out: executionOutput.slice(0, 1) },
  { line: 5, stage: "Running synchronous code", running: "console.log()", queues: q(["tick cb"], ["promise cb"], ["timeout cb"], ["immediate cb"]), out: executionOutput.slice(0, 2) },
  { line: null, stage: "Stack empty: draining microtasks", running: "tick cb", queues: q([], ["promise cb"], ["timeout cb"], ["immediate cb"]), out: executionOutput.slice(0, 3) },
  { line: null, stage: "Stack empty: draining microtasks", running: "promise cb", queues: q([], [], ["timeout cb"], ["immediate cb"]), out: executionOutput.slice(0, 4) },
  { line: null, stage: "Event loop: timers phase", running: "timeout cb", queues: q([], [], [], ["immediate cb"]), out: executionOutput.slice(0, 5) },
  { line: null, stage: "Event loop: check phase", running: "immediate cb", queues: q(), out: executionOutput.slice(0, 6) },
];

function Queue({ label, items, hint }) {
  return (
    <div className="queue-box">
      <p className="queue-label">
        {label} <span>{hint}</span>
      </p>
      <div className="queue-items">
        {items.length === 0 ? (
          <span className="queue-empty">empty</span>
        ) : (
          items.map((item) => (
            <span key={item} className="diagram-chip diagram-pop">
              {item}
            </span>
          ))
        )}
      </div>
    </div>
  );
}

export function ExecutionOrder({ eyebrow = "Guess, then step through", banner = null }) {
  const stepper = useStepper(orderSteps.length, (step) => (step === orderSteps.length - 1 ? 4200 : 2200));
  const s = orderSteps[stepper.step];
  return (
    <DiagramFrame
      frameRef={stepper.ref}
      eyebrow={eyebrow}
      title="Where every callback waits"
      footer={<StepControls stepper={stepper} />}
      caption="Output from running this file on Node.js 20 (CommonJS). The last two lines can swap places on another run: see below."
    >
      {banner}
      <div className="diagram-panel">
        <p className="diagram-panel-title">order.js</p>
        <ol className="diagram-code-lines is-numbered">
          {orderCode.map((line, i) => (
            <li key={line} className={s.line === i ? "is-current" : ""}>
              {line}
            </li>
          ))}
        </ol>
      </div>
      <div className="mt-3 grid gap-3 sm:grid-cols-[1fr_1fr]">
        <div className="grid content-start gap-3">
          <div className="diagram-panel is-active">
            <p className="diagram-panel-title">{s.stage}</p>
            <p key={stepper.step} className="diagram-running diagram-pop">
              Running: <code className="diagram-code">{s.running}</code>
            </p>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <Queue label="nextTick" hint="microtask" items={s.queues.tick} />
            <Queue label="Promise" hint="microtask" items={s.queues.promise} />
            <Queue label="Timers" hint="phase" items={s.queues.timers} />
            <Queue label="Check" hint="phase" items={s.queues.check} />
          </div>
        </div>
        <ConsoleOutput lines={s.out} minLines={6} />
      </div>
    </DiagramFrame>
  );
}

/* ------------------------------------------------------------------ */
/* Blocking the event loop                                             */
/* ------------------------------------------------------------------ */

const DURATION = 7;
const ARRIVALS = [0.5, 1.5, 2.5, 3.5];
const HANDLE = 0.15;
const BLOCK_END = 5;

function schedule(mode) {
  let free = mode === "blocking" ? BLOCK_END : 0;
  return ARRIVALS.map((arrival) => {
    const start = Math.max(arrival, free);
    free = start + HANDLE;
    return { arrival, start, end: start + HANDLE };
  });
}

const pct = (t) => `${(Math.min(DURATION, Math.max(0, t)) / DURATION) * 100}%`;

export function BlockingTimeline() {
  const [mode, setMode] = useState("blocking");
  const clock = useLoopClock(DURATION, { tick: 80, hold: 2200 });
  const t = clock.time;
  const jobs = schedule(mode);

  return (
    <DiagramFrame
      frameRef={clock.ref}
      eyebrow="Watch the requests wait"
      title="Four requests, one main thread"
      description="Requests arrive every second. Switch between a server doing normal async work and one stuck in a 5-second synchronous loop."
      footer={
        <div className="diagram-controls">
          <PlayButton playing={clock.playing} onClick={clock.toggle} />
          <ModeSwitch
            label="Server behaviour"
            value={mode}
            onChange={(value) => {
              setMode(value);
              clock.restart();
            }}
            options={[
              { value: "nonblocking", label: "Non-blocking" },
              { value: "blocking", label: "Blocked for 5s" },
            ]}
          />
        </div>
      }
      caption="Illustrative timings."
    >
      <div className="timeline" aria-label={`Timeline at ${t.toFixed(1)} seconds`}>
        <div className="timeline-row">
          <span className="timeline-label">Main thread</span>
          <div className="timeline-track">
            {mode === "blocking" && (
              <span className="timeline-block is-blocking" style={{ left: 0, width: pct(Math.min(t, BLOCK_END)) }}>
                {t > 1.2 && "while loop"}
              </span>
            )}
            {jobs.map(
              (job, i) =>
                t >= job.start && (
                  <span
                    key={i}
                    className="timeline-block is-work"
                    style={{ left: pct(job.start), width: pct(Math.min(t, job.end) - job.start) }}
                  />
                ),
            )}
            <span className="timeline-cursor" style={{ left: pct(t) }} />
          </div>
        </div>
        {jobs.map((job, i) => {
          const arrived = t >= job.arrival;
          const done = t >= job.end;
          const waitingUntil = Math.min(t, job.start);
          const response = job.end - job.arrival;
          return (
            <div key={i} className="timeline-row">
              <span className="timeline-label">Request {i + 1}</span>
              <div className="timeline-track is-light">
                {arrived && (
                  <>
                    <span className="timeline-dot" style={{ left: pct(job.arrival) }} />
                    {waitingUntil > job.arrival && (
                      <span
                        className="timeline-wait"
                        style={{ left: pct(job.arrival), width: pct(waitingUntil - job.arrival) }}
                      />
                    )}
                    {done && <span className="timeline-done" style={{ left: pct(job.end) }} />}
                  </>
                )}
                <span className="timeline-cursor is-faint" style={{ left: pct(t) }} />
              </div>
              <span className={`timeline-status ${done ? (response > 1 ? "is-slow" : "is-fast") : ""}`}>
                {!arrived
                  ? "–"
                  : done
                    ? `${(response * 1000).toFixed(0)} ms`
                    : t < job.start
                      ? "waiting…"
                      : "handling"}
              </span>
            </div>
          );
        })}
        <div className="timeline-axis" aria-hidden="true">
          {Array.from({ length: DURATION + 1 }, (_, s) => (
            <span key={s} style={{ left: pct(s) }}>
              {s}s
            </span>
          ))}
        </div>
      </div>
      <p className="diagram-note mt-3" aria-live="polite">
        {mode === "blocking"
          ? "Every request that arrives during the loop has to wait until it ends, even though each one only needs a moment of work."
          : "Each request is handled almost as soon as it arrives, because the main thread never stays busy for long."}
      </p>
    </DiagramFrame>
  );
}
