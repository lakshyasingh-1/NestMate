"use client";

export default function VerificationBadge({
  label,
  tip,
  verified = true,
}: {
  label: string;
  tip: string;
  verified?: boolean;
}) {
  return (
    <span className={`badge${verified ? "" : " unverified"}`} tabIndex={0}>
      <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
        <path
          d="M7 1l5 2v4c0 3-2 5-5 6-3-1-5-3-5-6V3z"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
        />
        {verified && (
          <path d="M4.5 7l2 2 3-4" fill="none" stroke="currentColor" strokeWidth="1.5" />
        )}
      </svg>
      {label}
      <span className="tip">{tip}</span>
    </span>
  );
}
