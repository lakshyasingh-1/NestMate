"use client";

import { useId } from "react";

export default function LampIcon({
  size = 28,
  glow = 0.55,
}: {
  size?: number;
  glow?: number;
}) {
  const id = useId().replace(/:/g, "");
  const height = Math.round((size / 64) * 72);
  const clampedGlow = Math.max(0.1, Math.min(1, glow));
  const shadeOpacity = Math.max(0.2, Math.min(0.95, 0.2 + clampedGlow * 0.75));
  return (
    <svg width={size} height={height} viewBox="0 0 64 72" aria-hidden="true" style={{ flex: "none" }}>
      <defs>
        <radialGradient id={`lamp-glow-${id}`}>
          <stop offset="0" stopColor="var(--lamp)" stopOpacity="0.9" />
          <stop offset="1" stopColor="var(--lamp)" stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx="32" cy="34" r="30" fill={`url(#lamp-glow-${id})`} opacity={clampedGlow} />
      <path
        d="M18 40 L26 14 H38 L46 40 Z"
        fill="var(--lamp)"
        fillOpacity={shadeOpacity}
        stroke="var(--lamp-ink)"
        strokeWidth="3"
        strokeLinejoin="round"
      />
      <path d="M32 40 V62 M20 64 H44" stroke="var(--dim)" strokeWidth="4" strokeLinecap="round" />
    </svg>
  );
}
