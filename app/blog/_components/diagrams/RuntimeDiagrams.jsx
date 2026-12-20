"use client";

import {
  ConsoleOutput,
  DiagramFrame,
  Inline,
  StepControls,
  useStepper,
} from "./shared";

/* ------------------------------------------------------------------ */
/* What Node.js is made of                                             */
/* ------------------------------------------------------------------ */

const layers = [
  {
    id: "app",
    name: "Your application",
    detail: "Express routes, business logic, the code you write",
    note: "This is the part I always thought of as \"Node.js\". It's really just the top layer.",
  },
  {
    id: "api",
    name: "Node.js APIs",
    detail: "fs · http · timers · streams · crypto",
    note: "Modules like `fs` and `http` come from Node.js, not from JavaScript itself. They are the bridge between your code and everything underneath.",
  },
  {
    id: "v8",
    name: "V8",
    detail: "Runs your JavaScript",
    note: "Google's JavaScript engine, the same one inside Chrome. It parses, compiles, and executes your code.",
  },
  {
    id: "libuv",
    name: "libuv",
    detail: "Event loop · async I/O · thread pool",
    note: "A C library that handles the event loop and asynchronous work, and hides the differences between operating systems.",
  },
  {
    id: "os",
    name: "Operating system",
    detail: "Files · network · processes",
    note: "Where files are actually read and network packets actually arrive.",
  },
];

function LayerBox({ layer, active, onSelect }) {
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={active}
      className={`arch-layer ${active ? "is-active" : ""}`}
    >
      <span className="arch-layer-name">{layer.name}</span>
      <span className="arch-layer-detail">{layer.detail}</span>
    </button>
  );
}

export function NodeArchitecture() {
  const stepper = useStepper(layers.length, 2600);
  const current = layers[stepper.step];
  const box = (index) => (
    <LayerBox
      layer={layers[index]}
      active={stepper.step === index}
      onSelect={() => stepper.goTo(index)}
    />
  );
  return (
    <DiagramFrame
      frameRef={stepper.ref}
      eyebrow="The pieces"
      title="What runs when you type node app.js"
      description="Select a layer, or let it play through from top to bottom."
      footer={<StepControls stepper={stepper} />}
    >
      <div className="grid gap-2">
        {box(0)}
        <span className="arch-arrow" aria-hidden="true" />
        {box(1)}
        <span className="arch-arrow" aria-hidden="true" />
        <div className="grid grid-cols-2 gap-2">
          {box(2)}
          {box(3)}
        </div>
        <span className="arch-arrow" aria-hidden="true" />
        {box(4)}
      </div>
      <p key={current.id} className="diagram-note diagram-fade" aria-live="polite">
        <Inline text={current.note} />
      </p>
    </DiagramFrame>
  );
}

/* ------------------------------------------------------------------ */
/* fs.readFile and the libuv thread pool                               */
/* ------------------------------------------------------------------ */

const readFileCode = [
  'console.log("Start");',
  'fs.readFile("data.txt", "utf8", callback);',
  'console.log("End");',
  '// callback → console.log("File reading completed");',
];

const poolSteps = [
  {
    line: 0,
    out: ["Start"],
    worker: "idle",
    libuv: false,
    queued: false,
    note: "The main thread runs synchronous code from top to bottom.",
  },
  {
    line: 1,
    out: ["Start"],
    worker: "idle",
    libuv: true,
    queued: false,
    note: "`fs.readFile()` is called. Instead of waiting, Node hands the file read to libuv.",
  },
  {
    line: 2,
    out: ["Start", "End"],
    worker: "busy",
    libuv: false,
    queued: false,
    note: "libuv gives the read to a thread-pool worker. Meanwhile, the main thread keeps going and prints End.",
  },
  {
    line: null,
    out: ["Start", "End"],
    worker: "busy",
    libuv: false,
    queued: false,
    note: "The main thread is now free. In a server, this is when it would be handling other requests.",
  },
  {
    line: null,
    out: ["Start", "End"],
    worker: "done",
    libuv: true,
    queued: true,
    note: "The read finishes on the worker thread. Its callback is queued for the event loop.",
  },
  {
    line: 3,
    out: ["Start", "End", "File reading completed"],
    worker: "idle",
    libuv: false,
    queued: false,
    note: "The event loop picks up the callback and runs it on the main thread.",
  },
];

export function ThreadPoolFlow() {
  const stepper = useStepper(poolSteps.length, (step) => (step === poolSteps.length - 1 ? 3600 : 2300));
  const s = poolSteps[stepper.step];
  return (
    <DiagramFrame
      frameRef={stepper.ref}
      eyebrow="Follow the file read"
      title="Who actually reads the file?"
      footer={<StepControls stepper={stepper} />}
      caption="Simplified. Network I/O is handled differently: the operating system notifies Node when a socket is ready, so it doesn't use the thread pool."
    >
      <div className="grid gap-3">
        <div className={`diagram-panel ${s.line !== null ? "is-active" : ""}`}>
          <p className="diagram-panel-title">
            Main thread · your JavaScript
            {s.line === null && <span className="diagram-free"> · free for other work</span>}
          </p>
          <ol className="diagram-code-lines">
            {readFileCode.map((line, i) => (
              <li key={line} className={s.line === i ? "is-current" : ""}>
                {line}
              </li>
            ))}
          </ol>
        </div>
        <div className="grid gap-3 sm:grid-cols-[1fr_1.3fr]">
          <div className={`diagram-panel ${s.libuv ? "is-active" : ""}`}>
            <p className="diagram-panel-title">libuv</p>
            <p className="diagram-small">
              {s.queued ? (
                <span className="diagram-chip is-ready diagram-pop">callback ready</span>
              ) : s.libuv ? (
                "Scheduling the file read…"
              ) : (
                "Event loop running"
              )}
            </p>
          </div>
          <div className="diagram-panel">
            <p className="diagram-panel-title">Thread pool (4 threads by default)</p>
            <div className="grid grid-cols-4 gap-1.5">
              {[1, 2, 3, 4].map((n) => {
                const state = n === 1 ? s.worker : "idle";
                return (
                  <div key={n} className={`pool-worker is-${state}`}>
                    <span>T{n}</span>
                    {state === "busy" && <span className="pool-progress" aria-hidden="true" />}
                    <span className="sr-only">{state}</span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
      <div className="mt-3 grid gap-3 sm:grid-cols-[1fr_1.3fr]">
        <p key={stepper.step} className="diagram-note diagram-fade" aria-live="polite">
          <Inline text={s.note} />
        </p>
        <ConsoleOutput lines={s.out} />
      </div>
    </DiagramFrame>
  );
}

/* ------------------------------------------------------------------ */
/* The call stack                                                      */
/* ------------------------------------------------------------------ */

const stackCode = [
  "function first() {",
  '    console.log("First");',
  "    second();",
  "}",
  "",
  "function second() {",
  '    console.log("Second");',
  "}",
  "",
  "first();",
  "",
  'console.log("Third");',
];

const stackSteps = [
  { line: null, stack: [], out: [], note: "Nothing is running yet. The functions are only defined." },
  { line: 9, stack: ["first()"], out: [], note: "`first()` is called, so it's pushed onto the stack." },
  { line: 1, stack: ["first()"], out: ["First"], note: "`first()` logs First." },
  { line: 2, stack: ["first()", "second()"], out: ["First"], note: "`first()` calls `second()`. Now `second()` sits on top, and `first()` waits underneath." },
  { line: 6, stack: ["first()", "second()"], out: ["First", "Second"], note: "Only the function on top runs. `second()` logs Second." },
  { line: 7, stack: ["first()"], out: ["First", "Second"], note: "`second()` finishes and is popped off. Control goes back to `first()`." },
  { line: 3, stack: [], out: ["First", "Second"], note: "`first()` finishes too. The stack is empty again." },
  { line: 11, stack: [], out: ["First", "Second", "Third"], note: "The last line runs and logs Third." },
];

export function CallStackStepper() {
  const stepper = useStepper(stackSteps.length, (step) => (step === stackSteps.length - 1 ? 3400 : 2100));
  const s = stackSteps[stepper.step];
  return (
    <DiagramFrame
      frameRef={stepper.ref}
      eyebrow="Step through it"
      title="Push, run, pop"
      footer={<StepControls stepper={stepper} />}
      caption="console.log() calls also go on the stack for a moment. I've left them out to keep it readable."
    >
      <div className="grid gap-3 sm:grid-cols-[1.4fr_1fr]">
        <div className="diagram-panel">
          <p className="diagram-panel-title">Code</p>
          <ol className="diagram-code-lines is-numbered">
            {stackCode.map((line, i) => (
              <li key={i} className={s.line === i ? "is-current" : ""}>
                {line || " "}
              </li>
            ))}
          </ol>
        </div>
        <div className="grid content-start gap-3">
          <div className="diagram-panel">
            <p className="diagram-panel-title">Call stack</p>
            <div className="stack-well">
              {s.stack.length === 0 && <p className="stack-empty">Empty</p>}
              {s.stack.map((frame, i) => (
                <div
                  key={frame}
                  className={`stack-frame diagram-pop ${i === s.stack.length - 1 ? "is-top" : ""}`}
                >
                  {frame}
                </div>
              ))}
            </div>
          </div>
          <ConsoleOutput lines={s.out} />
        </div>
      </div>
      <p key={stepper.step} className="diagram-note diagram-fade mt-3" aria-live="polite">
        <Inline text={s.note} />
      </p>
    </DiagramFrame>
  );
}
