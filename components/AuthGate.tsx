"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { firebaseReady } from "@/lib/firebase";
import { useNestMate } from "@/lib/store";

const PUBLIC_PATHS = new Set(["/", "/login", "/signup", "/forgot-password", "/listings"]);

export default function AuthGate({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, authReady } = useNestMate();
  const requiresAuth = firebaseReady && !PUBLIC_PATHS.has(pathname);

  useEffect(() => {
    if (!requiresAuth || !authReady || user) return;
    const destination = `${pathname}${window.location.search}${window.location.hash}`;
    router.replace(`/login?next=${encodeURIComponent(destination)}`);
  }, [authReady, pathname, requiresAuth, router, user]);

  if (requiresAuth && (!authReady || !user)) {
    return (
      <main className="auth" aria-live="polite">
        <p className="dim">Checking sign-in…</p>
      </main>
    );
  }

  return children;
}
