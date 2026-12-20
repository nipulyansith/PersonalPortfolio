"use client";

import { useEffect, useRef, useState } from "react";
import {
  TbChevronLeft,
  TbChevronRight,
  TbPlayerPauseFilled,
  TbPlayerPlayFilled,
} from "react-icons/tb";

function prefersReducedMotion() {
  try {
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  } catch {
    return false;
  }
}

/** Tracks whether an element is on screen, so animations only run while visible. */
export function useInView(threshold = 0.3) {
  const ref = useRef(null);
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const element = ref.current;
    if (!element || typeof IntersectionObserver === "undefined") {
      setInView(true);
      return undefined;
    }
    const observer = new IntersectionObserver(
      ([entry]) => setInView(entry.isIntersecting),
      { threshold },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [threshold]);
  return [ref, inView];
}

/** Autoplays when visible (unless the reader prefers reduced motion); manual steps pause it. */
export function useAutoplay() {
  const [playing, setPlaying] = useState(false);
  useEffect(() => {
    if (!prefersReducedMotion()) setPlaying(true);
  }, []);
  return [playing, setPlaying];
}

/**
 * A looping step sequence, like a GIF the reader can pause and step through.
 * `interval` may be a number of milliseconds or a function of the step.
 */
export function useStepper(count, interval = 2200) {
  const [ref, inView] = useInView();
  const [playing, setPlaying] = useAutoplay();
  const [step, setStep] = useState(0);

  useEffect(() => {
    if (!playing || !inView) return undefined;
    const delay = typeof interval === "function" ? interval(step) : interval;
    const id = setTimeout(() => setStep((s) => (s + 1) % count), delay);
    return () => clearTimeout(id);
  }, [playing, inView, step, count, interval]);

  return {
    ref,
    step,
    count,
    playing,
    goTo: (index) => {
      setPlaying(false);
      setStep(index);
    },
    next: () => {
      setPlaying(false);
      setStep((s) => (s + 1) % count);
    },
    prev: () => {
      setPlaying(false);
      setStep((s) => (s - 1 + count) % count);
    },
    toggle: () => setPlaying((p) => !p),
  };
}

/** A continuous clock (in seconds) that loops between 0 and `duration`. */
export function useLoopClock(duration, { tick = 100, hold = 1500 } = {}) {
  const [ref, inView] = useInView();
  const [playing, setPlaying] = useAutoplay();
  const [time, setTime] = useState(duration);
  const started = useRef(false);

  useEffect(() => {
    if (playing && !started.current) {
      started.current = true;
      setTime(0);
    }
  }, [playing]);

  useEffect(() => {
    if (!playing || !inView) return undefined;
    const atEnd = time >= duration;
    const id = setTimeout(
      () => setTime((t) => (t >= duration ? 0 : Math.min(duration, t + tick / 1000))),
      atEnd ? hold : tick,
    );
    return () => clearTimeout(id);
  }, [playing, inView, time, duration, tick, hold]);

  return {
    ref,
    time,
    playing,
    toggle: () => setPlaying((p) => !p),
    restart: () => {
      setTime(0);
      setPlaying(true);
    },
  };
}

export function DiagramFrame({
  frameRef,
  eyebrow = "See it in motion",
  title,
  description,
  caption,
  children,
  footer,
}) {
  return (
    <figure ref={frameRef} className="blog-diagram">
      <div className="blog-diagram-head">
        <p className="blog-interactive-eyebrow">{eyebrow}</p>
        <h3 className="blog-diagram-title">{title}</h3>
        {description && <p className="blog-diagram-desc">{description}</p>}
      </div>
      <div className="blog-diagram-stage">{children}</div>
      {footer}
      {caption && <figcaption className="blog-diagram-caption">{caption}</figcaption>}
    </figure>
  );
}

export function PlayButton({ playing, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="diagram-button"
      aria-label={playing ? "Pause animation" : "Play animation"}
    >
      {playing ? (
        <TbPlayerPauseFilled aria-hidden="true" className="h-4 w-4" />
      ) : (
        <TbPlayerPlayFilled aria-hidden="true" className="h-4 w-4" />
      )}
      {playing ? "Pause" : "Play"}
    </button>
  );
}

export function StepControls({ stepper }) {
  const { step, count, playing, toggle, next, prev } = stepper;
  return (
    <div className="diagram-controls">
      <PlayButton playing={playing} onClick={toggle} />
      <span className="diagram-step-count" aria-live="off">
        Step {step + 1} of {count}
      </span>
      <div className="flex gap-2">
        <button type="button" onClick={prev} className="diagram-button" aria-label="Previous step">
          <TbChevronLeft aria-hidden="true" className="h-4 w-4" />
          Back
        </button>
        <button type="button" onClick={next} className="diagram-button" aria-label="Next step">
          Next
          <TbChevronRight aria-hidden="true" className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}

/** Tab-like toggle between two or more modes. */
export function ModeSwitch({ options, value, onChange, label }) {
  return (
    <div role="radiogroup" aria-label={label} className="diagram-switch">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          role="radio"
          aria-checked={value === option.value}
          onClick={() => onChange(option.value)}
          className="diagram-switch-option"
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

/** Renders `inline code` segments inside short diagram strings. */
export function Inline({ text }) {
  return String(text)
    .split(/(`[^`]+`)/g)
    .map((part, i) =>
      part.startsWith("`") && part.endsWith("`") ? (
        <code key={i} className="diagram-code">
          {part.slice(1, -1)}
        </code>
      ) : (
        part
      ),
    );
}

export function ConsoleOutput({ lines, title = "Console", minLines = 3 }) {
  const padded = [...lines];
  while (padded.length < minLines) padded.push(null);
  return (
    <div className="diagram-console" aria-label={`${title} output`}>
      <p className="diagram-console-title">{title}</p>
      <ol>
        {padded.map((line, i) =>
          line ? (
            <li key={`${i}-${line}`} className="diagram-console-line">
              <span aria-hidden="true">&gt;</span> {line}
            </li>
          ) : (
            <li key={`empty-${i}`} aria-hidden="true" className="diagram-console-empty">
              &nbsp;
            </li>
          ),
        )}
      </ol>
    </div>
  );
}
