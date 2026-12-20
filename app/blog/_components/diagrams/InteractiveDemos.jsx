"use client";

import { useEffect, useRef, useState } from "react";
import { TbArrowBackUp, TbCheck, TbRefresh, TbX } from "react-icons/tb";
import { DiagramFrame, Inline, useInView } from "./shared";
import { ExecutionOrder, executionOutput, orderCode } from "./EventLoopDiagrams";
import Waiter from "./Waiter";

function useReducedMotion() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    let query;
    try {
      query = window.matchMedia("(prefers-reduced-motion: reduce)");
    } catch {
      return undefined;
    }
    const update = () => setReduced(query.matches);
    update();
    query.addEventListener?.("change", update);
    return () => query.removeEventListener?.("change", update);
  }, []);
  return reduced;
}

const ms = (value) => `${Math.round(value).toLocaleString("en-US")} ms`;

/* ------------------------------------------------------------------ */
/* Freeze this page: blocking the browser's own main thread            */
/* ------------------------------------------------------------------ */

const BLOCK_MS = 3000;
// A tap handled later than this was clearly stuck in the queue.
const QUEUED_AFTER_MS = 200;

// The same busy loop, run inside a Web Worker instead of on the main thread.
const WORKER_SOURCE = `
onmessage = (event) => {
  const start = performance.now();
  while (performance.now() - start < event.data) {}
  postMessage(performance.now() - start);
};
`;

/** Records the longest gap between animation frames until stopped. */
function startFrameWatch() {
  const watch = { longest: 0, last: performance.now(), raf: 0 };
  const tick = (now) => {
    watch.longest = Math.max(watch.longest, now - watch.last);
    watch.last = now;
    watch.raf = requestAnimationFrame(tick);
  };
  watch.raf = requestAnimationFrame(tick);
  return watch;
}

export function FreezeDemo() {
  const [frameRef, inView] = useInView(0.15);
  const reduced = useReducedMotion();
  const stageRef = useRef(null);
  const walkerRef = useRef(null);
  const parts = useRef({});
  const clockRef = useRef(null);
  const clockOrigin = useRef(null);
  const motion = useRef({ x: 0, dir: 1, walk: 0 });
  const workerRef = useRef(null);
  const queuedTaps = useRef(0);

  const [phase, setPhase] = useState("idle"); // idle | blocking | worker
  const [result, setResult] = useState(null);
  const [taps, setTaps] = useState({ count: 0, lastWait: null });

  // The waiter and the page clock are driven by requestAnimationFrame, which
  // runs on the main thread. When the main thread is blocked, they stop.
  useEffect(() => {
    if (!inView) return undefined;
    let raf = 0;
    let last = performance.now();
    // The clock keeps counting from the first time the demo was seen.
    if (clockOrigin.current === null) clockOrigin.current = last;
    const origin = clockOrigin.current;

    const frame = (now) => {
      // Clamp the step so the waiter resumes where it froze instead of jumping.
      const dt = Math.min(now - last, 50);
      last = now;
      if (clockRef.current) clockRef.current.textContent = `${((now - origin) / 1000).toFixed(2)} s`;

      const stage = stageRef.current;
      const walker = walkerRef.current;
      const p = parts.current;
      if (!reduced && stage && walker) {
        const m = motion.current;
        const maxX = Math.max(0, stage.clientWidth - walker.offsetWidth - 24);
        m.x += m.dir * dt * 0.09;
        if (m.x >= maxX) {
          m.x = maxX;
          m.dir = -1;
        } else if (m.x <= 0) {
          m.x = 0;
          m.dir = 1;
        }
        m.walk += dt * 0.012;
        const swing = Math.sin(m.walk) * 24;
        walker.style.transform = `translateX(${m.x}px)`;
        if (p.facing) p.facing.style.transform = `scaleX(${m.dir})`;
        if (p.legL) p.legL.style.transform = `rotate(${swing}deg)`;
        if (p.legR) p.legR.style.transform = `rotate(${-swing}deg)`;
        if (p.body) p.body.style.transform = `translateY(${-Math.abs(Math.sin(m.walk)) * 3}px)`;
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [inView, reduced]);

  useEffect(() => () => workerRef.current?.terminate(), []);

  // Waits two frames so the frame watch sees the gap, then reports.
  const finish = (watch, kind, elapsed) => {
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        cancelAnimationFrame(watch.raf);
        setResult({ kind, elapsed, gap: watch.longest, queued: queuedTaps.current });
        setPhase("idle");
      }),
    );
  };

  // Block only after the "busy" frame has been painted, so the reader sees
  // the strained waiter for the whole freeze.
  useEffect(() => {
    if (phase !== "blocking") return undefined;
    let inner = 0;
    const outer = requestAnimationFrame(() => {
      inner = requestAnimationFrame(() => {
        const watch = startFrameWatch();
        const start = performance.now();
        while (performance.now() - start < BLOCK_MS) {
          // Nothing else on this page can run until this loop ends.
        }
        finish(watch, "main", performance.now() - start);
      });
    });
    return () => {
      cancelAnimationFrame(outer);
      cancelAnimationFrame(inner);
    };
  }, [phase]);

  const blockMainThread = () => {
    if (phase !== "idle") return;
    queuedTaps.current = 0;
    setResult(null);
    setPhase("blocking");
  };

  const runInWorker = () => {
    if (phase !== "idle") return;
    let url;
    let worker;
    try {
      url = URL.createObjectURL(new Blob([WORKER_SOURCE], { type: "text/javascript" }));
      worker = new Worker(url);
    } catch {
      if (url) URL.revokeObjectURL(url);
      setResult({ kind: "unsupported" });
      return;
    }
    const cleanUp = () => {
      worker.terminate();
      URL.revokeObjectURL(url);
      workerRef.current = null;
    };
    queuedTaps.current = 0;
    setResult(null);
    setPhase("worker");
    const watch = startFrameWatch();
    worker.onmessage = (event) => {
      cleanUp();
      finish(watch, "worker", event.data);
    };
    worker.onerror = () => {
      cleanUp();
      cancelAnimationFrame(watch.raf);
      setResult({ kind: "unsupported" });
      setPhase("idle");
    };
    workerRef.current = worker;
    worker.postMessage(BLOCK_MS);
  };

  const tap = (event) => {
    // timeStamp is when the tap happened; now is when we finally got to handle it.
    const wait = performance.now() - event.nativeEvent.timeStamp;
    const valid = Number.isFinite(wait) && wait >= 0 && wait < 60_000;
    if (valid && wait > QUEUED_AFTER_MS) queuedTaps.current += 1;
    setTaps((t) => ({ count: t.count + 1, lastWait: valid ? wait : null }));
  };

  let note;
  if (phase === "blocking") {
    note = "Frozen. Try scrolling, or tapping the button.";
  } else if (phase === "worker") {
    note = "The worker is running the same 3-second loop. Tap the button: it still answers straight away.";
  } else if (!result) {
    note =
      "Press a button below, then try tapping \"Tap me\" or scrolling while it runs. Keep an eye on the waiter and the clock.";
  } else if (result.kind === "unsupported") {
    note = "Your browser couldn't start a Web Worker here, so this half of the demo can't run.";
  } else if (result.kind === "main") {
    note = `The loop held the main thread for ${ms(result.elapsed)}, and the page couldn't draw a single new frame for ${ms(result.gap)}. `;
    note +=
      result.queued > 0
        ? `Your ${result.queued === 1 ? "tap wasn't" : `${result.queued} taps weren't`} lost, though: ${result.queued === 1 ? "it" : "they"} waited in the queue and ran the moment the loop finished. Requests to a blocked Node server wait in exactly the same way.`
        : "Run it again and tap the button while it's frozen: watch how long the tap waits.";
  } else {
    note = `Same ${ms(result.elapsed)} loop, but in a Web Worker. The page kept drawing the whole time (the longest gap between frames was ${ms(result.gap)}), so the waiter kept walking and taps were handled right away. On a server, \`worker_threads\` does the same job.`;
  }

  const mainBusy = phase === "blocking";
  const workerBusy = phase === "worker";
  const tapWaitSlow = taps.lastWait !== null && taps.lastWait > QUEUED_AFTER_MS;

  return (
    <DiagramFrame
      frameRef={frameRef}
      eyebrow="Try it on this page"
      title="Freeze this page"
      description="Your browser runs this page's JavaScript on a single main thread too. The waiter and the clock are drawn by that thread, so here's the same mistake, done to the page you're reading."
      footer={
        <div className="diagram-controls freeze-controls">
          <button
            type="button"
            className="diagram-button is-danger"
            onClick={blockMainThread}
            disabled={phase !== "idle"}
          >
            Block the main thread for 3 s
          </button>
          <button
            type="button"
            className="diagram-button is-primary"
            onClick={runInWorker}
            disabled={phase !== "idle"}
          >
            Run the same loop in a Web Worker
          </button>
        </div>
      }
      caption="The first button really does freeze this tab for 3 seconds. It's harmless and stops on its own."
    >
      <div ref={stageRef} className={`freeze-stage ${mainBusy ? "is-blocked" : ""}`}>
        <p className="freeze-clock">
          Page clock <strong ref={clockRef}>0.00 s</strong>
        </p>
        <span className="freeze-place is-left" aria-hidden="true">
          Kitchen
        </span>
        <span className="freeze-place is-right" aria-hidden="true">
          Tables
        </span>
        <div ref={walkerRef} className="freeze-walker">
          <Waiter ref={parts} mood={mainBusy ? "strained" : "happy"} />
        </div>
        <div className="freeze-floor" aria-hidden="true" />
        {mainBusy && (
          <p className="freeze-banner" role="status">
            Main thread busy: <code>while (…) {"{}"}</code>
          </p>
        )}
      </div>

      <div className="freeze-row">
        <div className="freeze-threads" aria-label="Thread status">
          <span className={`freeze-thread ${mainBusy ? "is-busy" : "is-free"}`}>
            <span className="freeze-thread-dot" aria-hidden="true" />
            Main thread: {mainBusy ? "blocked" : "free"}
          </span>
          <span className={`freeze-thread ${workerBusy ? "is-working" : ""}`}>
            <span className="freeze-thread-dot" aria-hidden="true" />
            Web Worker: {workerBusy ? "busy" : "idle"}
            {workerBusy && <span className="freeze-thread-bar" aria-hidden="true" />}
          </span>
        </div>
        <div className="freeze-tap">
          <button type="button" className="diagram-button" onClick={tap}>
            Tap me
          </button>
          <span className="freeze-tap-stats" aria-live="polite">
            {taps.count === 0 ? (
              "Taps: 0"
            ) : (
              <>
                Taps: {taps.count}
                {taps.lastWait !== null && (
                  <>
                    {" · last one waited "}
                    <strong className={tapWaitSlow ? "is-slow" : "is-fast"}>{ms(taps.lastWait)}</strong>
                  </>
                )}
              </>
            )}
          </span>
        </div>
      </div>

      <p className="diagram-note mt-3" aria-live="polite">
        <Inline text={note} />
      </p>
    </DiagramFrame>
  );
}

/* ------------------------------------------------------------------ */
/* Predict the output, then step through it                             */
/* ------------------------------------------------------------------ */

// A fixed shuffle (not random, so the server and browser render the same thing).
const SHUFFLED = [3, 5, 1, 4, 0, 2].map((i) => executionOutput[i]);
const [SYNC_START, SYNC_END, TICK, PROMISE, TIMEOUT, IMMEDIATE] = executionOutput;

/** The last two lines may print in either order from the main module, so both count. */
function isCorrect(guess, index) {
  if (index >= 4) return guess[index] === TIMEOUT || guess[index] === IMMEDIATE;
  return guess[index] === executionOutput[index];
}

function feedbackFor(guess) {
  const at = (line) => guess.indexOf(line);
  const notes = [];
  if (Math.max(at(SYNC_START), at(SYNC_END)) > 1) {
    notes.push("Both synchronous logs come first: nothing that was queued can run until the call stack is empty.");
  }
  if (at(TICK) > at(PROMISE)) {
    notes.push("`process.nextTick()` beats the Promise. Node empties the whole nextTick queue before it touches the Promise queue.");
  }
  if (Math.max(at(TICK), at(PROMISE)) > Math.min(at(TIMEOUT), at(IMMEDIATE))) {
    notes.push("Microtasks run as soon as the stack is empty, before the event loop moves on to timers or the check phase.");
  }
  if (at(IMMEDIATE) === 4 && at(TIMEOUT) === 5) {
    notes.push("You put `setImmediate` before `setTimeout`. I counted that as right: from the main module, Node doesn't guarantee that order (more on this below).");
  }
  if (notes.length === 0) {
    notes.push("Every line in the right place. You clearly know your queues.");
  }
  return notes;
}

export function PredictExecutionOrder() {
  const [stage, setStage] = useState("guess"); // guess | checked | reveal
  const [guess, setGuess] = useState([]);

  const remaining = SHUFFLED.filter((line) => !guess.includes(line));
  const score = guess.reduce((total, _, i) => total + (isCorrect(guess, i) ? 1 : 0), 0);

  const reset = () => {
    setGuess([]);
    setStage("guess");
  };

  if (stage === "reveal") {
    return (
      <ExecutionOrder
        eyebrow="Now step through why"
        banner={
          <div className="predict-banner">
            <p>
              {guess.length === executionOutput.length ? (
                <>
                  Your guess: <strong>{score} of 6</strong> in the right place.
                </>
              ) : (
                "Skipped the guess? You can still try it."
              )}
            </p>
            <button type="button" className="diagram-button" onClick={reset}>
              <TbRefresh aria-hidden="true" className="h-4 w-4" />
              {guess.length === executionOutput.length ? "Guess again" : "Make a guess"}
            </button>
          </div>
        }
      />
    );
  }

  const checked = stage === "checked";

  return (
    <DiagramFrame
      eyebrow="Your turn"
      title="What order will these print in?"
      description={
        checked
          ? null
          : "Tap the six console lines in the order you think they'll print. Tap a line in your guess to take it back."
      }
      footer={
        <div className="diagram-controls">
          {checked ? (
            <>
              <button type="button" className="diagram-button" onClick={reset}>
                <TbRefresh aria-hidden="true" className="h-4 w-4" />
                Try again
              </button>
              <button type="button" className="diagram-button is-primary" onClick={() => setStage("reveal")}>
                Step through why
              </button>
            </>
          ) : (
            <>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  className="diagram-button"
                  onClick={() => setGuess((g) => g.slice(0, -1))}
                  disabled={guess.length === 0}
                >
                  <TbArrowBackUp aria-hidden="true" className="h-4 w-4" />
                  Undo
                </button>
                <button type="button" className="diagram-button" onClick={() => setStage("reveal")}>
                  Skip, just show me
                </button>
              </div>
              <button
                type="button"
                className="diagram-button is-primary"
                onClick={() => setStage("checked")}
                disabled={guess.length !== executionOutput.length}
              >
                Check my guess
              </button>
            </>
          )}
        </div>
      }
    >
      <div className="diagram-panel">
        <p className="diagram-panel-title">order.js</p>
        <ol className="diagram-code-lines is-numbered">
          {orderCode.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ol>
      </div>

      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <div className="predict-column">
          <p className="predict-heading">{checked ? "Your guess" : `Your guess (${guess.length}/6)`}</p>
          <ol className="predict-guess">
            {executionOutput.map((_, i) => {
              const line = guess[i];
              if (!line) {
                return (
                  <li key={`slot-${i}`} className="predict-slot is-empty">
                    <span className="predict-index">{i + 1}</span>
                    <span className="predict-placeholder">…</span>
                  </li>
                );
              }
              const right = isCorrect(guess, i);
              return (
                <li
                  key={line}
                  className={`predict-slot diagram-pop ${checked ? (right ? "is-right" : "is-wrong") : ""}`}
                >
                  <span className="predict-index">{i + 1}</span>
                  {checked ? (
                    <span className="predict-line">
                      <code>{line}</code>
                      {!right && (
                        <span className="predict-actual">
                          actually: <code>{executionOutput[i]}</code>
                        </span>
                      )}
                    </span>
                  ) : (
                    <button
                      type="button"
                      className="predict-line is-button"
                      onClick={() => setGuess((g) => g.filter((item) => item !== line))}
                      aria-label={`Remove "${line}" from your guess`}
                    >
                      <code>{line}</code>
                    </button>
                  )}
                  {checked &&
                    (right ? (
                      <TbCheck aria-label="Right" className="predict-mark is-right" />
                    ) : (
                      <TbX aria-label="Wrong" className="predict-mark is-wrong" />
                    ))}
                </li>
              );
            })}
          </ol>
        </div>

        {checked ? (
          <div className="predict-column" aria-live="polite">
            <p className="predict-score">
              <strong>{score}</strong>
              <span>/6</span>
            </p>
            <p className="predict-verdict">
              {score === 6 ? "Perfect." : score >= 4 ? "Close!" : "Most people get this one wrong."}
            </p>
            <ul className="predict-feedback">
              {feedbackFor(guess).map((text) => (
                <li key={text}>
                  <Inline text={text} />
                </li>
              ))}
            </ul>
          </div>
        ) : (
          <div className="predict-column">
            <p className="predict-heading">Console lines</p>
            <div className="predict-pool">
              {remaining.length === 0 ? (
                <p className="predict-done">All placed. Check your guess when you&apos;re ready.</p>
              ) : (
                remaining.map((line) => (
                  <button
                    key={line}
                    type="button"
                    className="predict-choice"
                    onClick={() => setGuess((g) => [...g, line])}
                  >
                    <code>{line}</code>
                  </button>
                ))
              )}
            </div>
          </div>
        )}
      </div>
    </DiagramFrame>
  );
}
