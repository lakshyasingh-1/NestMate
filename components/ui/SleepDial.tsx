"use client";

import { useCallback, useRef } from "react";
import { formatHour, sharedSleepHours } from "@/lib/nestmate-data";

interface SleepDialProps {
  bedtime: number;
  waketime: number;
  onChange?: (next: { sb: number; sw: number }) => void;
  otherBedtime?: number;
  otherWaketime?: number;
  otherName?: string;
  size?: number;
  interactive?: boolean;
}

const C = 150;
const TICKS = [0, 3, 6, 9, 12, 15, 18, 21];

function polar(h: number, r: number): [number, number] {
  const a = (h / 24) * 2 * Math.PI - Math.PI / 2;
  return [C + r * Math.cos(a), C + r * Math.sin(a)];
}

function arcPath(b: number, w: number, r: number): string {
  const [ax, ay] = polar(b, r);
  const [cx, cy] = polar(w, r);
  const span = (w - b + 24) % 24;
  return `M${ax} ${ay}A${r} ${r} 0 ${span > 12 ? 1 : 0} 1 ${cx} ${cy}`;
}

export default function SleepDial({
  bedtime,
  waketime,
  onChange,
  otherBedtime,
  otherWaketime,
  otherName,
  size = 280,
  interactive = true,
}: SleepDialProps) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const dragging = useRef<"b" | "w" | null>(null);

  const updateFromPointer = useCallback(
    (clientX: number, clientY: number, key: "b" | "w") => {
      if (!svgRef.current || !onChange) return;
      const rect = svgRef.current.getBoundingClientRect();
      const x = ((clientX - rect.left) / rect.width) * 300 - C;
      const y = ((clientY - rect.top) / rect.height) * 300 - C;
      const raw = (((Math.atan2(y, x) + Math.PI / 2 + 2 * Math.PI) % (2 * Math.PI)) / (2 * Math.PI)) * 24;
      const snapped = (Math.round(raw * 2) / 2) % 24;
      if (key === "b") onChange({ sb: snapped, sw: waketime });
      else onChange({ sb: bedtime, sw: snapped });
    },
    [bedtime, onChange, waketime]
  );

  const handleKey = (key: "b" | "w", e: React.KeyboardEvent) => {
    if (!interactive || !onChange) return;
    const delta = e.key === "ArrowRight" || e.key === "ArrowUp" ? 0.5 : e.key === "ArrowLeft" || e.key === "ArrowDown" ? -0.5 : 0;
    if (!delta) return;
    e.preventDefault();
    if (key === "b") onChange({ sb: (bedtime + delta + 24) % 24, sw: waketime });
    else onChange({ sb: bedtime, sw: (waketime + delta + 24) % 24 });
  };

  const hasOther = otherBedtime !== undefined && otherWaketime !== undefined;
  const durationHours = ((waketime - bedtime + 24) % 24) || 24;
  const sharedOverlapHours = hasOther
    ? sharedSleepHours({ sb: bedtime, sw: waketime }, { sb: otherBedtime!, sw: otherWaketime! }).hours
    : durationHours;

  const [bx, by] = polar(bedtime, 100);
  const [wx, wy] = polar(waketime, 100);

  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 10 }}>
      <div style={{ position: "relative", width: "100%", maxWidth: size }}>
        <svg
          ref={svgRef}
          viewBox="0 0 300 300"
          role="group"
          aria-label="24-hour sleep dial"
          style={{ width: "100%", display: "block", touchAction: "none" }}
          onPointerMove={(e) => {
            if (dragging.current) updateFromPointer(e.clientX, e.clientY, dragging.current);
          }}
          onPointerUp={() => {
            dragging.current = null;
          }}
          onPointerCancel={() => {
            dragging.current = null;
          }}
          onLostPointerCapture={() => {
            dragging.current = null;
          }}
        >
          <circle cx="150" cy="150" r="120" fill="none" stroke="var(--line)" strokeWidth="1" />
          <circle cx="150" cy="150" r="100" fill="none" stroke="var(--surface-2)" strokeWidth="16" />
          {hasOther && (
            <circle cx="150" cy="150" r="78" fill="none" stroke="var(--surface-2)" strokeWidth="10" />
          )}

          {TICKS.map((h) => {
            const [x1, y1] = polar(h, 128);
            const [x2, y2] = polar(h, 134);
            const [tx, ty] = polar(h, 146);
            return (
              <g key={h}>
                <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="var(--dim)" />
                <text
                  x={tx}
                  y={ty + 4}
                  textAnchor="middle"
                  fontFamily="JetBrains Mono, monospace"
                  fontSize="10"
                  fill="var(--dim)"
                >
                  {h}
                </text>
              </g>
            );
          })}

          {hasOther && (
            <path
              d={arcPath(otherBedtime!, otherWaketime!, 78)}
              fill="none"
              stroke="var(--match)"
              strokeWidth="10"
              strokeLinecap="round"
              opacity="0.85"
            />
          )}

          <path
            d={arcPath(bedtime, waketime, 100)}
            fill="none"
            stroke="var(--lamp)"
            strokeWidth="16"
            strokeLinecap="round"
          />

          {interactive && (
            <>
              <circle
                cx={bx}
                cy={by}
                r="14"
                fill="var(--bg)"
                stroke="var(--lamp-ink)"
                strokeWidth="3"
                tabIndex={0}
                role="slider"
                aria-label="Bedtime"
                aria-valuetext={formatHour(bedtime)}
                style={{ cursor: "grab" }}
                onPointerDown={(e) => {
                  dragging.current = "b";
                  (e.currentTarget as SVGCircleElement).setPointerCapture(e.pointerId);
                }}
                onKeyDown={(e) => handleKey("b", e)}
              />
              <circle
                cx={wx}
                cy={wy}
                r="14"
                fill="var(--lamp)"
                stroke="var(--bg)"
                strokeWidth="3"
                tabIndex={0}
                role="slider"
                aria-label="Wake time"
                aria-valuetext={formatHour(waketime)}
                style={{ cursor: "grab" }}
                onPointerDown={(e) => {
                  dragging.current = "w";
                  (e.currentTarget as SVGCircleElement).setPointerCapture(e.pointerId);
                }}
                onKeyDown={(e) => handleKey("w", e)}
              />
            </>
          )}
        </svg>

        <div
          style={{
            position: "absolute",
            inset: 0,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            pointerEvents: "none",
            textAlign: "center",
          }}
        >
          <b className="num" style={{ fontSize: 26, color: "var(--lamp-ink)" }}>
            {hasOther ? `${sharedOverlapHours.toFixed(1)}h` : `${durationHours}h`}
          </b>
          <span className="dim" style={{ fontSize: 12 }}>
            {hasOther ? "shared sleep" : "hours of sleep"}
          </span>
        </div>
      </div>

      <div className="row-wrap sm" style={{ justifyContent: "center", gap: 16 }}>
        <span>
          <i
            style={{
              display: "inline-block",
              width: 10,
              height: 10,
              borderRadius: "50%",
              background: "var(--lamp)",
              marginRight: 6,
            }}
          />
          You{" "}
          <span className="num">
            {formatHour(bedtime)}–{formatHour(waketime)}
          </span>
        </span>
        {hasOther && (
          <span>
            <i
              style={{
                display: "inline-block",
                width: 10,
                height: 10,
                borderRadius: "50%",
                background: "var(--match)",
                marginRight: 6,
              }}
            />
            {otherName || "Match"}{" "}
            <span className="num">
              {formatHour(otherBedtime!)}–{formatHour(otherWaketime!)}
            </span>
          </span>
        )}
      </div>
    </div>
  );
}
