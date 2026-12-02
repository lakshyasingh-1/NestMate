"use client";

import { useId } from "react";

export default function CompatibilityRings({
  score,
  width = 56,
  showScore = false,
}: {
  score: number;
  width?: number;
  showScore?: boolean;
}) {
  const id = useId().replace(/:/g, "");
  const color = score >= 70 ? "var(--match)" : "var(--friction)";
  const fillOpacity = Number((0.2 + score / 130).toFixed(2));
  const height = Math.round((width / 64) * 40);

  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 8, flex: "none" }}>
      <svg viewBox="0 0 64 40" width={width} height={height} aria-hidden="true">
        <defs>
          <clipPath id={`ring-${id}`}>
            <circle cx="24" cy="20" r="16" />
          </clipPath>
        </defs>
        <circle cx="24" cy="20" r="16" fill="none" stroke="var(--dim)" strokeWidth="2" />
        <circle cx="40" cy="20" r="16" fill="none" stroke={color} strokeWidth="2" />
        <circle
          cx="40"
          cy="20"
          r="16"
          fill="var(--lamp)"
          fillOpacity={fillOpacity}
          clipPath={`url(#ring-${id})`}
        />
      </svg>
      {showScore && (
        <span className="num" style={{ fontSize: Math.max(18, Math.round(width * 0.36)), color: "var(--lamp-ink)" }}>
          {score}
        </span>
      )}
    </span>
  );
}
