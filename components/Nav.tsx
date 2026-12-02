"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { signOut } from "firebase/auth";
import LampIcon from "@/components/ui/LampIcon";
import {
  ChatIcon,
  CompassIcon,
  FlameIcon,
  GridIcon,
  HomeIcon,
  MoonIcon,
  ShieldIcon,
  SparkleIcon,
  SunIcon,
} from "@/components/ui/Icons";
import { auth, firebaseReady } from "@/lib/firebase";
import { useNestMate } from "@/lib/store";

const NAV_ITEMS = [
  { href: "/dashboard", label: "Dashboard", Icon: GridIcon },
  { href: "/discover", label: "Discover", Icon: CompassIcon },
  { href: "/listings", label: "Listings", Icon: HomeIcon },
  { href: "/chats", label: "Chats", Icon: ChatIcon },
  { href: "/wall", label: "Habit Wall", Icon: FlameIcon },
  { href: "/trust", label: "Trust & Safety", Icon: ShieldIcon },
];

export default function Nav() {
  const pathname = usePathname();
  const router = useRouter();
  const {
    user,
    authReady,
    state,
    allChats,
    theme,
    toggleTheme,
    setSafetyOpen,
    restartTour,
    showToast,
  } = useNestMate();
  const showAppNavigation = !firebaseReady || (authReady && !!user);
  const [menuOpen, setMenuOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  useEffect(() => {
    if (!showAppNavigation) setMenuOpen(false);
  }, [showAppNavigation]);

  const closeMenu = () => setMenuOpen(false);
  const displayName = user?.displayName || state.profile.name || "Profile";

  async function handleSignOut() {
    if (!auth) {
      showToast("Firebase Auth is unavailable. Could not sign out.");
      return;
    }

    setSigningOut(true);
    try {
      await signOut(auth);
      closeMenu();
      router.replace("/");
    } catch (error) {
      console.error("Sign out failed", error);
      showToast("Could not sign out. Please try again.");
    } finally {
      setSigningOut(false);
    }
  }

  return (
    <header className="nav">
      <div className="wrap row between">
        <Link href="/" className="brand" onClick={closeMenu}>
          <LampIcon size={24} glow={0.75} />
          <span>
            Nest<span>Mate</span>
          </span>
        </Link>

        <nav
          aria-label="Main navigation"
          className={`links${menuOpen ? " open" : ""}`}
          id="primary-navigation"
        >
          {showAppNavigation && NAV_ITEMS.map(({ href, label, Icon }) => {
            const active = pathname === href || pathname.startsWith(href + "/");
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? "page" : undefined}
                onClick={closeMenu}
              >
                <span className="row" style={{ gap: 6 }}>
                  <Icon size={14} />
                  <span>{label}</span>
                  {href === "/chats" && authReady && allChats.length > 0 && (
                    <span className="nav-count">{allChats.length}</span>
                  )}
                </span>
              </Link>
            );
          })}
          {showAppNavigation && menuOpen && (
            <>
              <Link
                href="/profile"
                aria-current={pathname === "/profile" ? "page" : undefined}
                onClick={closeMenu}
              >
                Profile
              </Link>
              <button
                type="button"
                className="nav-menu-signout"
                onClick={() => {
                  closeMenu();
                  restartTour();
                }}
              >
                Restart tour
              </button>
              {authReady && user && (
                <button
                  type="button"
                  className="nav-menu-signout"
                  disabled={signingOut}
                  onClick={handleSignOut}
                >
                  {signingOut ? "Signing out…" : "Sign out"}
                </button>
              )}
            </>
          )}
        </nav>

        <div className="nav-actions row gap">
          {showAppNavigation && (
            <>
              <button
                type="button"
                className="btn subtle small nav-login-hide"
                aria-label="Restart guided tour"
                title="Take a quick guided tour"
                onClick={restartTour}
              >
                <SparkleIcon size={14} color="var(--lamp-ink)" />
                <span>Tour</span>
              </button>

              <button
                type="button"
                className="btn subtle small"
                aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
                title={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
                onClick={toggleTheme}
              >
                {theme === "dark" ? (
                  <SunIcon size={15} color="var(--lamp-ink)" />
                ) : (
                  <MoonIcon size={15} color="var(--lamp-ink)" />
                )}
                <span className="nav-login-hide">{theme === "dark" ? "Light" : "Dark"}</span>
              </button>

              <button
                type="button"
                className="btn subtle small"
                aria-label="Safety controls: block, report, or hide"
                onClick={() => setSafetyOpen(true)}
              >
                <ShieldIcon size={14} color="var(--verified)" />
                <span className="nav-login-hide">Safety</span>
              </button>
            </>
          )}

          {!authReady ? (
            <span
              aria-hidden="true"
              style={{
                width: 86,
                height: 38,
                borderRadius: 6,
                background: "var(--surface-2)",
                border: "1px solid var(--line)",
                display: "inline-block",
              }}
            />
          ) : user ? (
            <>
              <Link className="btn small" href="/profile" onClick={closeMenu}>
                {displayName.split(" ")[0]}
              </Link>
              <button
                type="button"
                className="btn ghost small nav-signout"
                disabled={signingOut}
                onClick={handleSignOut}
              >
                {signingOut ? "Signing out…" : "Sign out"}
              </button>
            </>
          ) : (
            <>
              <Link className="btn ghost small" href="/login" onClick={closeMenu}>
                Sign in
              </Link>
              <Link className="btn small" href="/signup" onClick={closeMenu}>
                Get started
              </Link>
            </>
          )}

          {showAppNavigation && (
            <button
              aria-expanded={menuOpen}
              aria-controls="primary-navigation"
              className="btn subtle small menu-toggle"
              onClick={() => setMenuOpen((o) => !o)}
              type="button"
            >
              {menuOpen ? "Close" : "Menu"}
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
