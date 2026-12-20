"use client";

import { forwardRef } from "react";

/**
 * The post's mascot: the one waiter (main thread) who serves every table.
 *
 * Parts that move are exposed through `parts` refs so a requestAnimationFrame
 * loop can animate them without re-rendering React on every frame:
 *   parts.current.body  – bobs up and down
 *   parts.current.legL / legR – swing while walking
 *   parts.current.facing – flipped with scaleX(-1) to face left
 */
const Waiter = forwardRef(function Waiter({ mood = "happy", className = "" }, parts) {
  const set = (key) => (node) => {
    if (!parts) return;
    if (!parts.current) parts.current = {};
    parts.current[key] = node;
  };
  const strained = mood === "strained";

  return (
    <svg
      viewBox="0 0 80 92"
      className={`waiter ${strained ? "is-strained" : ""} ${className}`}
      role="img"
      aria-label={strained ? "The waiter, frozen and straining" : "The waiter, walking with a tray"}
    >
      <g ref={set("facing")} style={{ transformOrigin: "36px 50px" }}>
        {/* Legs */}
        <g ref={set("legL")} style={{ transformOrigin: "29px 70px" }}>
          <rect x="26" y="68" width="7" height="18" rx="3.5" fill="#105447" />
          <rect x="24" y="83" width="11" height="5" rx="2.5" fill="#12302a" />
        </g>
        <g ref={set("legR")} style={{ transformOrigin: "42px 70px" }}>
          <rect x="39" y="68" width="7" height="18" rx="3.5" fill="#105447" />
          <rect x="37" y="83" width="11" height="5" rx="2.5" fill="#12302a" />
        </g>

        <g ref={set("body")}>
          {/* Back arm */}
          <path d="M17 50 Q10 56 11 63" stroke="#105447" strokeWidth="6" strokeLinecap="round" fill="none" />

          {/* Body */}
          <rect x="14" y="20" width="44" height="54" rx="22" fill="#167765" />
          {/* Apron */}
          <path d="M22 54 H50 V66 Q50 72 44 72 H28 Q22 72 22 66 Z" fill="#fafaf6" />
          <path d="M28 58 H44" stroke="#d3dfd6" strokeWidth="2" strokeLinecap="round" />
          {/* Bow tie */}
          <path d="M29 47 L36 50.5 L29 54 Z M43 47 L36 50.5 L43 54 Z" fill="#c99a3b" />
          <circle cx="36" cy="50.5" r="2.2" fill="#a87d27" />

          {/* Face */}
          {strained ? (
            <g stroke="#fafaf6" strokeWidth="2.6" strokeLinecap="round" fill="none">
              <path d="M24 32 L30 35 L24 38" />
              <path d="M48 32 L42 35 L48 38" />
              <path d="M28 43 Q31 41 34 43 Q37 45 40 43 Q43 41 44 43" />
            </g>
          ) : (
            <g>
              <circle cx="28" cy="35" r="5" fill="#fafaf6" />
              <circle cx="44" cy="35" r="5" fill="#fafaf6" />
              <circle cx="29.5" cy="35.5" r="2.4" fill="#12302a" />
              <circle cx="45.5" cy="35.5" r="2.4" fill="#12302a" />
              <path d="M30 42 Q36 47 42 42" stroke="#fafaf6" strokeWidth="2.6" strokeLinecap="round" fill="none" />
            </g>
          )}
          {strained && (
            <path d="M60 18 Q64 24 60 27 Q56 24 60 18 Z" fill="#7cc4e4" className="waiter-sweat" />
          )}

          {/* Front arm holding the tray up */}
          <path d="M54 44 Q63 36 63 20" stroke="#167765" strokeWidth="6" strokeLinecap="round" fill="none" />
          {/* Tray with a covered dish */}
          <ellipse cx="63" cy="17" rx="15" ry="3.2" fill="#9fb3a8" />
          <path d="M52 15.5 Q63 2 74 15.5 Z" fill="#e8efe9" stroke="#9fb3a8" strokeWidth="1.5" />
          <circle cx="63" cy="7" r="1.8" fill="#9fb3a8" />
        </g>
      </g>
    </svg>
  );
});

export default Waiter;
