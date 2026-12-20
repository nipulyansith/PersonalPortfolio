"use client";

import { useEffect, useRef, useState } from "react";
import {
  DiagramFrame,
  Inline,
  ModeSwitch,
  PlayButton,
  StepControls,
  useAutoplay,
  useInView,
  useLoopClock,
  useStepper,
} from "./shared";

/* ------------------------------------------------------------------ */
/* readFile vs createReadStream memory                                 */
/* ------------------------------------------------------------------ */

const FILE_MB = 1024;
const READ_SECONDS = 6;

function formatMb(mb) {
  return mb >= 1 ? `${Math.round(mb).toLocaleString()} MB` : `${Math.round(mb * 1024)} KB`;
}

function MemoryColumn({ title, code, progress, memoryMb, processedMb, note, streaming }) {
  const memoryPct = Math.max(1.2, (memoryMb / FILE_MB) * 100);
  return (
    <div className="diagram-panel">
      <p className="diagram-panel-title">
        <code className="diagram-code">{code}</code>
      </p>
      <p className="diagram-lead">{title}</p>
      <div className="mem-meter">
        <p className="mem-label">
          File read <span>{formatMb(progress * FILE_MB)} / 1 GB</span>
        </p>
        <div className="mem-bar">
          <span className="is-read" style={{ width: `${progress * 100}%` }} />
        </div>
      </div>
      <div className="mem-meter">
        <p className="mem-label">
          Held in memory <span>{formatMb(memoryMb)}</span>
        </p>
        <div className="mem-bar">
          <span className={memoryMb > 200 ? "is-heavy" : "is-light"} style={{ width: `${memoryPct}%` }} />
        </div>
      </div>
      <div className="mem-meter">
        <p className="mem-label">
          Processed so far <span>{formatMb(processedMb)}</span>
        </p>
        <div className="mem-bar">
          <span className="is-read" style={{ width: `${(processedMb / FILE_MB) * 100}%` }} />
        </div>
      </div>
      {streaming && progress > 0 && progress < 1 && (
        <div className="chunk-lane" aria-hidden="true">
          <span />
          <span />
          <span />
        </div>
      )}
      <p className="diagram-small mt-2">{note}</p>
    </div>
  );
}

export function MemoryComparison() {
  const clock = useLoopClock(READ_SECONDS + 1, { tick: 80, hold: 2400 });
  const progress = Math.min(1, clock.time / READ_SECONDS);
  const finished = progress >= 1;
  const processedWhole = finished ? Math.min(FILE_MB, ((clock.time - READ_SECONDS) / 0.6) * FILE_MB) : 0;
  return (
    <DiagramFrame
      frameRef={clock.ref}
      eyebrow="Same file, two approaches"
      title="Reading a 1 GB file"
      footer={
        <div className="diagram-controls">
          <PlayButton playing={clock.playing} onClick={clock.toggle} />
          <button type="button" className="diagram-button" onClick={clock.restart}>
            Restart
          </button>
        </div>
      }
      caption="Simplified. A file stream's default chunk size is 64 KB, so only a few chunks are in memory at any moment."
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <MemoryColumn
          title="Everything, then the callback"
          code="fs.readFile()"
          progress={progress}
          memoryMb={progress * FILE_MB}
          processedMb={Math.max(0, processedWhole)}
          note={finished ? "Now the callback finally runs, with the whole file in memory." : "Nothing can be processed until the whole file is loaded."}
        />
        <MemoryColumn
          title="Chunk by chunk"
          code="fs.createReadStream()"
          progress={progress}
          memoryMb={progress > 0 && progress < 1 ? 0.0625 * 3 : 0}
          processedMb={progress * FILE_MB}
          note="Each chunk is handled as it arrives, then released."
          streaming
        />
      </div>
    </DiagramFrame>
  );
}

/* ------------------------------------------------------------------ */
/* Backpressure                                                        */
/* ------------------------------------------------------------------ */

const HIGH_WATER = 8;
const TANK = 16;

function useBackpressureSim(respect) {
  const [ref, inView] = useInView();
  const [playing, setPlaying] = useAutoplay();
  const [state, setState] = useState({ buffer: 0, paused: false, log: [], seq: 0 });
  const respectRef = useRef(respect);

  useEffect(() => {
    respectRef.current = respect;
    setState((prev) => ({ buffer: 0, paused: false, log: [], seq: prev.seq }));
  }, [respect]);

  useEffect(() => {
    if (!playing || !inView) return undefined;
    const id = setInterval(() => {
      setState((prev) => {
        let { buffer, paused, log, seq } = prev;
        let entry = null;
        if (!paused) buffer += 3; // fast producer
        buffer = Math.max(0, buffer - 1); // slow consumer
        if (respectRef.current) {
          if (!paused && buffer >= HIGH_WATER) {
            paused = true;
            entry = "write() returned false → readable.pause()";
          } else if (paused && buffer === 0) {
            paused = false;
            entry = '"drain" emitted → readable.resume()';
          }
        } else if (buffer > 42) {
          buffer = 0;
          entry = "(restarting the demo)";
        }
        if (entry) {
          seq += 1;
          log = [{ id: seq, text: entry }, ...log].slice(0, 3);
        }
        return { buffer, paused, log, seq };
      });
    }, 420);
    return () => clearInterval(id);
  }, [playing, inView]);

  return { ref, state, playing, toggle: () => setPlaying((p) => !p) };
}

export function BackpressureSim() {
  const [mode, setMode] = useState("respect");
  const respect = mode === "respect";
  const sim = useBackpressureSim(respect);
  const { buffer, paused, log } = sim.state;
  const visible = Math.min(buffer, TANK);
  const overflow = buffer - TANK;
  const over = buffer >= HIGH_WATER;

  return (
    <DiagramFrame
      frameRef={sim.ref}
      eyebrow="Fast producer, slow consumer"
      title="What backpressure actually does"
      description="The reader produces three chunks for every one the writer can handle. Unwritten chunks wait in the writable stream's buffer."
      footer={
        <div className="diagram-controls">
          <PlayButton playing={sim.playing} onClick={sim.toggle} />
          <ModeSwitch
            label="Backpressure handling"
            value={mode}
            onChange={setMode}
            options={[
              { value: "respect", label: "Respect write()" },
              { value: "ignore", label: "Ignore it" },
            ]}
          />
        </div>
      }
    >
      <div className="bp-grid">
        <div className={`diagram-panel bp-end ${paused ? "is-paused" : "is-active"}`}>
          <p className="diagram-panel-title">Readable</p>
          <p className="diagram-lead">{paused ? "Paused" : "Flowing"}</p>
          <p className="diagram-small">3 chunks / tick</p>
        </div>
        <div className="bp-pipe" aria-hidden="true">
          {!paused && <span className="bp-pipe-chunk" />}
        </div>
        <div className="bp-tank-wrap">
          <div
            className={`bp-tank ${!respect && overflow > 0 ? "is-overflow" : ""}`}
            role="img"
            aria-label={`Buffer holds ${buffer} chunks; high water mark is ${HIGH_WATER}`}
          >
            <span className="bp-hwm" style={{ bottom: `${(HIGH_WATER / TANK) * 100}%` }} />
            {Array.from({ length: visible }, (_, i) => (
              <span key={i} className={`bp-cell ${i >= HIGH_WATER ? "is-over" : ""}`} style={{ bottom: `${(i / TANK) * 100}%` }} />
            ))}
          </div>
          <p className={`bp-count ${over ? "is-over" : ""}`}>
            {buffer} buffered
            {overflow > 0 && ` (+${overflow} off the chart)`}
          </p>
          <p className="bp-legend">
            <span aria-hidden="true" /> highWaterMark
          </p>
        </div>
        <div className="bp-pipe" aria-hidden="true">
          {buffer > 0 && <span className="bp-pipe-chunk is-slow" />}
        </div>
        <div className="diagram-panel bp-end">
          <p className="diagram-panel-title">Writable</p>
          <p className="diagram-lead">Writing</p>
          <p className="diagram-small">1 chunk / tick</p>
        </div>
      </div>
      <div className="mt-3 grid gap-3 sm:grid-cols-[1fr_1fr]">
        <p className="diagram-note">
          {respect
            ? "When the buffer reaches the highWaterMark, write() returns false. We pause the reader, let the buffer empty, and resume on \"drain\"."
            : "Nothing tells the reader to slow down, so the buffer keeps growing. In a real app, that's memory usage climbing until something breaks."}
        </p>
        <div className="diagram-console">
          <p className="diagram-console-title">Events</p>
          <ol>
            {log.length === 0 && <li className="diagram-console-empty">Waiting…</li>}
            {log.map((entry, i) => (
              <li key={entry.id} className={`diagram-console-line ${i === 0 ? "diagram-pop" : "opacity-60"}`}>
                <span aria-hidden="true">&gt;</span> {entry.text}
              </li>
            ))}
          </ol>
        </div>
      </div>
    </DiagramFrame>
  );
}

/* ------------------------------------------------------------------ */
/* Worker threads vs cluster                                           */
/* ------------------------------------------------------------------ */

const workerSteps = [
  { from: null, note: "The main thread handles requests on the event loop, as usual.", busy: false, result: false },
  { from: "main", note: "A CPU-heavy job comes in. The main thread sends it to a worker with `postMessage()` instead of running it itself.", busy: false, result: false },
  { from: null, note: "The worker crunches numbers on its own thread. The main thread keeps serving other requests.", busy: true, result: false },
  { from: "worker", note: "The worker posts the result back. The main thread receives it as a `message` event.", busy: false, result: true },
];

function WorkerThreadsView() {
  const stepper = useStepper(workerSteps.length, 2400);
  const s = workerSteps[stepper.step];
  return (
    <div ref={stepper.ref}>
      <div className="process-box">
        <p className="process-label">One Node.js process</p>
        <div className="grid items-center gap-2 sm:grid-cols-[1fr_auto_1fr]">
          <div className={`diagram-panel ${s.from !== "worker" ? "is-active" : ""}`}>
            <p className="diagram-panel-title">Main thread</p>
            <p className="diagram-lead">Event loop</p>
            <p className="diagram-small">Handling requests{s.busy ? " (still responsive)" : ""}</p>
            {s.result && <span className="diagram-chip is-ready diagram-pop mt-2">result received</span>}
          </div>
          <div className="msg-lane" aria-hidden="true">
            {s.from === "main" && <span key={`m${stepper.step}`} className="msg-dot is-right" />}
            {s.from === "worker" && <span key={`w${stepper.step}`} className="msg-dot is-left" />}
            <span className="msg-label">messages</span>
          </div>
          <div className="grid gap-2">
            <div className={`diagram-panel ${s.busy || s.from === "worker" ? "is-active" : ""}`}>
              <p className="diagram-panel-title">Worker 1</p>
              <p className="diagram-lead">{s.busy ? "Crunching…" : s.from === "main" ? "Job received" : "Waiting for work"}</p>
              <p className="diagram-small">Own V8 isolate and event loop</p>
              {s.busy && <span className="pool-progress mt-2 block" aria-hidden="true" />}
            </div>
            <div className="diagram-panel">
              <p className="diagram-panel-title">Worker 2</p>
              <p className="diagram-small">Waiting for work</p>
            </div>
          </div>
        </div>
        <p className="shared-strip">Optional shared memory (SharedArrayBuffer)</p>
      </div>
      <p key={stepper.step} className="diagram-note diagram-fade mt-3" aria-live="polite">
        <Inline text={s.note} />
      </p>
      <StepControls stepper={stepper} />
    </div>
  );
}

function ClusterView() {
  const [ref, inView] = useInView();
  const [playing, setPlaying] = useAutoplay();
  const [{ served, last }, setCluster] = useState({ served: [0, 0, 0, 0], last: -1 });
  const total = served.reduce((a, b) => a + b, 0);

  useEffect(() => {
    if (!playing || !inView) return undefined;
    const id = setInterval(() => {
      setCluster((prev) => {
        const nextWorker = (prev.last + 1) % 4;
        return {
          last: nextWorker,
          served: prev.served.map((c, i) => (i === nextWorker ? c + 1 : c)),
        };
      });
    }, 1100);
    return () => clearInterval(id);
  }, [playing, inView]);

  return (
    <div ref={ref}>
      <div className="cluster-top">
        <div className="diagram-panel is-active">
          <p className="diagram-panel-title">Primary process</p>
          <p className="diagram-small">Starts the workers and passes connections to them</p>
        </div>
        <p className="cluster-port">
          Port 3000 {total > 0 && <span key={total} className="diagram-pop">· request #{total} → worker {last + 1}</span>}
        </p>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {served.map((count, i) => (
          <div key={i} className={`diagram-panel cluster-worker ${last === i ? "is-active" : ""}`}>
            <p className="diagram-panel-title">Worker {i + 1}</p>
            <p className="diagram-small">Own memory, V8 and event loop</p>
            <p className="cluster-count">{count} served</p>
          </div>
        ))}
      </div>
      <p className="diagram-note mt-3">
        Each worker is a full copy of the app in its own process. Here connections are handed out in turn (round-robin), which is the default everywhere except Windows.
      </p>
      <div className="diagram-controls">
        <PlayButton playing={playing} onClick={() => setPlaying((p) => !p)} />
      </div>
    </div>
  );
}

export function WorkersVsCluster() {
  const [mode, setMode] = useState("threads");
  return (
    <DiagramFrame
      eyebrow="Side by side"
      title="More threads, or more processes?"
      description="Worker threads add threads inside one process. A cluster runs several copies of the whole app."
    >
      <div className="mb-3">
        <ModeSwitch
          label="Scaling model"
          value={mode}
          onChange={setMode}
          options={[
            { value: "threads", label: "Worker threads" },
            { value: "cluster", label: "Cluster" },
          ]}
        />
      </div>
      {mode === "threads" ? <WorkerThreadsView /> : <ClusterView />}
    </DiagramFrame>
  );
}
