"use client";

import { useNestMate } from "@/lib/store";

export default function ToastBanner() {
  const { toastMsg } = useNestMate();
  if (!toastMsg) return null;
  return (
    <div className="toast-pill" role="status" aria-live="polite">
      {toastMsg}
    </div>
  );
}
