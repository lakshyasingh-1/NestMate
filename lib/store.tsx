"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { onAuthStateChanged, type User } from "firebase/auth";
import {
  collectionGroup,
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  orderBy,
  runTransaction,
  query,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from "firebase/firestore";
import { auth, db } from "@/lib/firebase";
import {
  type BadgesState,
  type ChatMessage,
  type ChatThread,
  type DealbreakerKey,
  DEFAULT_USER_PROFILE,
  type HabitStory,
  type HouseRules,
  type RoomListing,
  SEED_CHATS,
  SEED_LISTINGS,
  SEED_STORIES,
  type SeedProfile,
  VIDEO_CALL_INVITE_PREFIX,
  userProfileToSeedProfile,
  type UserProfile,
} from "@/lib/nestmate-data";

export type ThemeMode = "dark" | "light";

export interface NestMateState {
  profile: UserProfile;
  onboarded: boolean;
  badges: BadgesState;
  hidden: boolean;
  blocked: string[];
  likedIds: string[];
  savedIds: string[];
  passedIds: string[];
  chats: ChatThread[];
  listings: RoomListing[];
  stories: HabitStory[];
  upvotedStoryIds: number[];
  isPlus: boolean;
}

export interface BlockedPerson {
  uid?: string;
  name: string;
}

const DEFAULT_DEMO_STATE: NestMateState = {
  profile: DEFAULT_USER_PROFILE,
  onboarded: false,
  badges: { phone: true, id: false, selfie: false, work: false },
  hidden: false,
  blocked: ["Aditya"],
  likedIds: [],
  savedIds: [],
  passedIds: [],
  chats: SEED_CHATS,
  listings: SEED_LISTINGS,
  stories: SEED_STORIES,
  upvotedStoryIds: [],
  isPlus: false,
};

function createFreshAccountState(displayName: string, emailVerified: boolean): NestMateState {
  return {
    profile: {
      ...DEFAULT_USER_PROFILE,
      name: displayName.trim() || "New Flatmate",
      occ: "",
      bio: "",
      about: "",
      photos: [],
      db: [],
    },
    onboarded: false,
    badges: { phone: emailVerified, id: false, selfie: false, work: false },
    hidden: false,
    blocked: [],
    likedIds: [],
    savedIds: [],
    passedIds: [],
    chats: [],
    listings: SEED_LISTINGS,
    stories: SEED_STORIES,
    upvotedStoryIds: [],
    isPlus: false,
  };
}

const STORAGE_PREFIX = "nestmate_state_v2_";
const THEME_KEY = "nestmate_theme";
const TOUR_PREFIX = "nestmate_tour_done_";
const CHAT_REPLIES = [
  "Ha, fair. Same here.",
  "Good question. I’m flexible, honestly.",
  "That works for me!",
  "Let’s talk about it when we meet.",
];
const DEMO_CHAT_IDS = new Set(SEED_CHATS.map((chat) => chat.id));

function messagePreview(message: ChatMessage) {
  if (message.text.startsWith(VIDEO_CALL_INVITE_PREFIX)) return "Video call invitation";
  return message.text || (message.image ? "Shared a photo" : "");
}

export function makePairChatId(uidA: string, uidB: string): string {
  return [uidA, uidB].sort().join("__");
}

interface NestMateContextValue {
  user: User | null;
  authReady: boolean;
  emailVerified: boolean;
  refreshAuthUser: () => Promise<boolean>;
  state: NestMateState;
  allChats: ChatThread[];
  publicUsers: SeedProfile[];
  blockedUids: string[];
  blockedByUids: string[];
  blockedPeople: BlockedPerson[];
  incomingLikeUids: string[];
  cloudSynced: boolean;
  theme: ThemeMode;
  toggleTheme: () => void;
  toastMsg: string | null;
  showToast: (msg: string) => void;
  safetyOpen: boolean;
  setSafetyOpen: (open: boolean) => void;
  tourOpen: boolean;
  setTourOpen: (open: boolean) => void;
  completeTour: () => void;
  restartTour: () => void;
  activeChatId: string;
  setActiveChatId: (chatId: string) => void;
  updateProfile: (updater: (prev: UserProfile) => UserProfile) => void;
  completeOnboarding: (profile: UserProfile) => void;
  toggleDealbreaker: (key: DealbreakerKey) => boolean;
  swipeProfile: (profile: SeedProfile, score: number, action: "like" | "pass" | "save") => { mutual: boolean };
  resetSwipes: () => void;
  sendMessage: (
    chatId: string,
    text: string,
    image?: string,
    kind?: "me" | "sys"
  ) => Promise<boolean>;
  editMessage: (chatId: string, messageId: string, text: string) => Promise<boolean>;
  deleteMessage: (chatId: string, messageId: string) => Promise<boolean>;
  advanceLadder: (chatId: string) => void;
  requestPhotos: (chatId: string) => void;
  updateHouseRules: (chatId: string, patch: Partial<HouseRules>) => void;
  agreeHouseRules: (chatId: string) => void;
  resetHouseRulesAgreement: (chatId: string) => void;
  addListing: (listing: RoomListing) => void;
  activatePlus: () => void;
  addStory: (text: string, category: string) => void;
  toggleUpvote: (storyId: number) => void;
  verifyBadge: (badge: keyof BadgesState) => void;
  toggleHidden: () => void;
  blockUser: (name: string, uid?: string) => Promise<boolean>;
  unblockUser: (name: string, uid?: string) => Promise<boolean>;
  exportUserData: () => Record<string, unknown>;
  deleteAllUserData: () => Promise<void>;
}

const NestMateContext = createContext<NestMateContextValue | null>(null);

function stripUndefined<T>(val: T): T {
  if (Array.isArray(val)) return val.map(stripUndefined) as unknown as T;
  if (val && typeof val === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(val)) {
      if (v !== undefined) out[k] = stripUndefined(v);
    }
    return out as T;
  }
  return val;
}

function dedupeChats(list: ChatThread[]): ChatThread[] {
  const seen = new Set<string>();
  const out: ChatThread[] = [];
  for (const c of list) {
    if (!c?.id || seen.has(c.id)) continue;
    seen.add(c.id);
    // Deduplicate messages inside the thread as well
    const msgSeen = new Set<string>();
    const msgs: ChatMessage[] = [];
    for (const m of c.msgs || []) {
      if (!m?.id || msgSeen.has(m.id)) continue;
      msgSeen.add(m.id);
      msgs.push(m);
    }
    out.push({ ...c, msgs });
  }
  return out;
}

function mergeState(raw: Partial<NestMateState> | null | undefined, fallback: NestMateState): NestMateState {
  if (!raw) return fallback;
  return {
    ...fallback,
    ...raw,
    profile: {
      ...fallback.profile,
      ...(raw.profile || {}),
      health: { ...fallback.profile.health, ...(raw.profile?.health || {}) },
      ls: { ...fallback.profile.ls, ...(raw.profile?.ls || {}) },
    },
    badges: { ...fallback.badges, ...(raw.badges || {}) },
    chats: Array.isArray(raw.chats) ? dedupeChats(raw.chats) : fallback.chats,
    listings: Array.isArray(raw.listings) && raw.listings.length ? raw.listings : fallback.listings,
    stories: Array.isArray(raw.stories) && raw.stories.length ? raw.stories : fallback.stories,
    likedIds: Array.isArray(raw.likedIds) ? Array.from(new Set(raw.likedIds)) : [],
    savedIds: Array.isArray(raw.savedIds) ? Array.from(new Set(raw.savedIds)) : [],
    passedIds: Array.isArray(raw.passedIds) ? Array.from(new Set(raw.passedIds)) : [],
    blocked: Array.isArray(raw.blocked) ? Array.from(new Set(raw.blocked)) : fallback.blocked,
  };
}

export function NestMateProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [emailVerified, setEmailVerified] = useState(false);
  const [authReady, setAuthReady] = useState(false);
  const [state, setState] = useState<NestMateState>(DEFAULT_DEMO_STATE);
  const [realtimeChats, setRealtimeChats] = useState<ChatThread[]>([]);
  const [realtimeMessages, setRealtimeMessages] = useState<Record<string, ChatMessage[]>>({});
  const [publicUsers, setPublicUsers] = useState<SeedProfile[]>([]);
  const [blockedUids, setBlockedUids] = useState<string[]>([]);
  const [blockedByUids, setBlockedByUids] = useState<string[]>([]);
  const [incomingLikeUids, setIncomingLikeUids] = useState<string[]>([]);
  const [activeChatId, setActiveChatId] = useState<string>("");
  const [cloudSynced, setCloudSynced] = useState(false);
  const [theme, setTheme] = useState<ThemeMode>("light");
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [safetyOpen, setSafetyOpen] = useState(false);
  const [tourOpen, setTourOpen] = useState(false);

  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const persistTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const asyncTimers = useRef<Set<ReturnType<typeof setTimeout>>>(new Set());
  const loadedUidRef = useRef<string | null>(null);
  const initializedMessageChatsRef = useRef(new Set<string>());
  const knownMessageIdsRef = useRef(new Map<string, Set<string>>());

  const scheduleTimeout = useCallback((fn: () => void, ms: number) => {
    const id = setTimeout(() => {
      asyncTimers.current.delete(id);
      fn();
    }, ms);
    asyncTimers.current.add(id);
    return id;
  }, []);

  const clearAsyncTimers = useCallback(() => {
    asyncTimers.current.forEach((id) => clearTimeout(id));
    asyncTimers.current.clear();
    if (persistTimer.current) {
      clearTimeout(persistTimer.current);
      persistTimer.current = null;
    }
  }, []);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToastMsg(null), 3000);
  }, []);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(THEME_KEY);
      const initial: ThemeMode = saved === "dark" ? "dark" : "light";
      setTheme(initial);
      document.documentElement.dataset.theme = initial;
    } catch {
      document.documentElement.dataset.theme = "light";
    }
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => {
      const next: ThemeMode = prev === "dark" ? "light" : "dark";
      document.documentElement.dataset.theme = next;
      try {
        localStorage.setItem(THEME_KEY, next);
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const completeTour = useCallback(() => {
    setTourOpen(false);
    const key = user ? user.uid : "guest";
    try {
      localStorage.setItem(TOUR_PREFIX + key, "1");
    } catch {
      // ignore
    }
  }, [user]);

  const restartTour = useCallback(() => {
    setTourOpen(true);
  }, []);

  // Auth listener with strict per-user isolation and instant authReady resolution
  useEffect(() => {
    if (typeof window === "undefined") return;

    if (!auth) {
      try {
        const savedGuest = localStorage.getItem(STORAGE_PREFIX + "guest");
        if (savedGuest) setState(mergeState(JSON.parse(savedGuest), DEFAULT_DEMO_STATE));
      } catch {
        // ignore
      }
      loadedUidRef.current = "guest";
      setAuthReady(true);
      return;
    }

    const unsub = onAuthStateChanged(auth, async (u) => {
      // Cancel any pending replies/ladder timers from the previous session immediately
      clearAsyncTimers();
      loadedUidRef.current = null;
      setRealtimeChats([]);
      setRealtimeMessages({});
      setPublicUsers([]);
      setBlockedUids([]);
      setBlockedByUids([]);
      setIncomingLikeUids([]);
      setActiveChatId("");
      initializedMessageChatsRef.current.clear();
      knownMessageIdsRef.current.clear();

      setUser(u);
      const verified = !!u?.emailVerified;
      setEmailVerified(verified);
      setAuthReady(true);

      if (!u) {
        let guestState = DEFAULT_DEMO_STATE;
        try {
          const savedGuest = localStorage.getItem(STORAGE_PREFIX + "guest");
          if (savedGuest) guestState = mergeState(JSON.parse(savedGuest), DEFAULT_DEMO_STATE);
        } catch {
          // ignore
        }
        setState(guestState);
        setCloudSynced(false);
        loadedUidRef.current = "guest";
        return;
      }

      // Signed-in user: load strictly under u.uid
      let pendingName = "";
      try {
        pendingName = sessionStorage.getItem("nestmate_pending_name") || "";
        if (pendingName) sessionStorage.removeItem("nestmate_pending_name");
      } catch {
        // ignore
      }
      const resolvedName = pendingName || u.displayName || u.email?.split("@")[0] || "New Flatmate";
      const freshFallback = createFreshAccountState(resolvedName, verified);

      let localUserState: NestMateState | null = null;
      try {
        const raw = localStorage.getItem(STORAGE_PREFIX + u.uid);
        if (raw) localUserState = mergeState(JSON.parse(raw), freshFallback);
      } catch {
        // ignore
      }

      // Apply local state or clean fresh state immediately so previous user's data never flashes
      setState(localUserState || freshFallback);

      if (db) {
        try {
          const snap = await getDoc(doc(db, "users", u.uid));
          // Abort if auth changed while awaiting getDoc
          if (auth?.currentUser?.uid !== u.uid) return;

          if (snap.exists()) {
            const remote = mergeState(snap.data() as Partial<NestMateState>, freshFallback);
            if (pendingName && (!remote.profile.name || remote.profile.name === "New Flatmate")) {
              remote.profile.name = pendingName;
            }
            const finalState: NestMateState = {
              ...remote,
              badges: { ...remote.badges, phone: verified },
            };
            setState(finalState);
            setCloudSynced(true);
          } else {
            const initial = localUserState || freshFallback;
            setState(initial);
            setDoc(doc(db, "users", u.uid), stripUndefined(initial), { merge: true })
              .then(() => {
                if (auth?.currentUser?.uid === u.uid) setCloudSynced(true);
              })
              .catch((error) => {
                console.error("Could not initialize private account state", error);
                if (auth?.currentUser?.uid === u.uid) setCloudSynced(false);
              });
          }
        } catch (error) {
          console.error("Could not load private account state", error);
          setCloudSynced(false);
          if (auth?.currentUser?.uid === u.uid) {
            showToast("Cloud sync is unavailable. Your changes are saved on this device.");
          }
        }
      } else {
        setCloudSynced(false);
      }

      loadedUidRef.current = u.uid;

      // Show tour automatically for first-time signed-in users who haven't seen it
      try {
        if (!localStorage.getItem(TOUR_PREFIX + u.uid)) {
          setTourOpen(true);
        }
      } catch {
        // ignore
      }
    });

    return () => {
      clearAsyncTimers();
      unsub();
    };
  }, [clearAsyncTimers, showToast]);

  // Real-time Firestore listeners for public_profiles, incoming likes, and real user-to-user chats
  useEffect(() => {
    if (!authReady || !user || !db) return;
    const unsubs: (() => void)[] = [];

    try {
      const unsubBlocked = onSnapshot(
        collection(db, "users", user.uid, "blockedUsers"),
        (snap) => setBlockedUids(snap.docs.map((block) => block.id)),
        (error) => {
          console.error("Blocked users listener failed", error);
          showToast("Could not load your blocked users. Check your connection and Firestore access.");
        }
      );
      unsubs.push(unsubBlocked);

      const unsubBlockedBy = onSnapshot(
        query(collectionGroup(db, "blockedUsers"), where("blockedUid", "==", user.uid)),
        (snap) => {
          const uids = snap.docs
            .map((block) => block.data().blockerUid)
            .filter((uid): uid is string => typeof uid === "string");
          setBlockedByUids(Array.from(new Set(uids)));
        },
        (error) => {
          console.error("Incoming blocks listener failed", error);
          showToast("Could not load safety restrictions. Check your connection and Firestore access.");
        }
      );
      unsubs.push(unsubBlockedBy);

      const unsubProfiles = onSnapshot(
        collection(db, "public_profiles"),
        (snap) => {
          const list: SeedProfile[] = [];
          snap.forEach((d) => {
            if (d.id === user.uid) return;
            const data = d.data() as Partial<SeedProfile> & { hidden?: boolean };
            if (data.hidden) return;
            if (data.name && data.city) {
              list.push({
                id: `user-${d.id}`,
                uid: d.id,
                isRealUser: true,
                name: data.name,
                age: data.age || 25,
                g: data.g || "NB",
                city: data.city,
                locs: Array.isArray(data.locs) && data.locs.length ? data.locs : ["Central"],
                job: data.job || "NestMate member",
                b: Array.isArray(data.b) ? (data.b as [number, number]) : [10000, 22000],
                sb: typeof data.sb === "number" ? data.sb : 23,
                sw: typeof data.sw === "number" ? data.sw : 7,
                work: data.work || "H",
                clean: typeof data.clean === "number" ? data.clean : 4,
                smk: typeof data.smk === "number" ? data.smk : 0,
                drk: typeof data.drk === "number" ? data.drk : 1,
                pet: data.pet || "o",
                gst: typeof data.gst === "number" ? data.gst : 1,
                noi: typeof data.noi === "number" ? data.noi : 1,
                food: data.food || "V",
                exp: data.exp || "S",
                db: Array.isArray(data.db) ? data.db : [],
                wo: !!data.wo,
                bio: data.bio || "",
                photo: data.photo || "",
              });
            }
          });
          setPublicUsers(list);
        },
        (error) => {
          console.error("Public profiles listener failed", error);
          showToast("Could not load flatmate profiles. Check your connection and Firestore access.");
        }
      );
      unsubs.push(unsubProfiles);

      const unsubLikes = onSnapshot(
        query(collection(db, "likes"), where("toUid", "==", user.uid)),
        (snap) => {
          const uids: string[] = [];
          snap.forEach((d) => {
            const data = d.data() as { fromUid?: string; kind?: string };
            if (data.fromUid && data.kind === "like") uids.push(data.fromUid);
          });
          setIncomingLikeUids(Array.from(new Set(uids)));
        },
        (error) => {
          console.error("Incoming likes listener failed", error);
          showToast("Could not load new likes. Check your connection and Firestore access.");
        }
      );
      unsubs.push(unsubLikes);

      const unsubChats = onSnapshot(
        query(collection(db, "chats"), where("participants", "array-contains", user.uid)),
        (snap) => {
          const threads: ChatThread[] = [];
          snap.forEach((d) => {
            const raw = d.data() as {
              participants?: string[];
              participantInfo?: Record<string, { name: string; age: number; city: string; loc: string }>;
              score?: number;
              step?: number;
              stepVotes?: string[];
              photosAgreedBy?: string[];
              rules?: HouseRules;
              lastMessage?: string;
            };
            const participants = raw.participants || [];
            const peerUid = participants.find((p) => p !== user.uid);
            if (!peerUid) return;
            const peerInfo = raw.participantInfo?.[peerUid] || {
              name: "Flatmate",
              age: 25,
              city: "India",
              loc: "Central",
            };
            const photosAgreedBy = raw.photosAgreedBy || [];
            const stepVotes = raw.stepVotes || [];
            const agreedBy = raw.rules?.agreedBy || [];
            const rules: HouseRules = {
              clean: raw.rules?.clean || "Weekly rota",
              guests: raw.rules?.guests || "Tell each other a day before",
              quiet: raw.rules?.quiet || "11 PM to 7 AM",
              bills: raw.rules?.bills || "Split equally",
              ag: [agreedBy.includes(user.uid), agreedBy.includes(peerUid)],
              agreedBy,
            };
            threads.push({
              id: d.id,
              peerUid,
              isRealUser: true,
              participants,
              name: peerInfo.name,
              age: peerInfo.age,
              city: peerInfo.city,
              loc: peerInfo.loc,
              score: raw.score || 85,
              step: raw.step ?? 0,
              pend: stepVotes.includes(user.uid),
              stepRequestedByOther: stepVotes.some((uid) => uid !== user.uid),
              photos: photosAgreedBy.includes(user.uid) && photosAgreedBy.includes(peerUid),
              photosAgreedBy,
              pph: photosAgreedBy.includes(user.uid) && !photosAgreedBy.includes(peerUid),
              ri: 0,
              msgs: raw.lastMessage
                ? [{ id: `preview-${d.id}`, who: "sys", text: raw.lastMessage, ts: Date.now() }]
                : [],
              rules,
            });
          });
          setRealtimeChats(dedupeChats(threads));
        },
        (error) => {
          console.error("Chats listener failed", error);
          showToast("Could not load chats. Check your connection and Firestore access.");
        }
      );
      unsubs.push(unsubChats);
    } catch (error) {
      console.error("Could not subscribe to NestMate data", error);
      showToast("Could not connect to NestMate chat services.");
    }

    return () => unsubs.forEach((fn) => fn());
  }, [authReady, showToast, user]);

  // Real-time messages listener for the active Firestore chat
  useEffect(() => {
    if (!authReady || !user || !db || !activeChatId) return;
    const isRealtime = realtimeChats.some((c) => c.id === activeChatId);
    if (!isRealtime) return;

    const unsub = onSnapshot(
      query(collection(db, "chats", activeChatId, "messages"), orderBy("ts", "asc")),
      (snap) => {
        const msgs: ChatMessage[] = [];
        snap.forEach((d) => {
          const m = d.data() as {
            who?: "me" | "them" | "sys";
            senderUid?: string;
            text?: string;
            image?: string;
            ts?: number;
          };
          const resolvedWho: "me" | "them" | "sys" =
            m.who === "sys" ? "sys" : m.senderUid === user.uid ? "me" : "them";
          msgs.push({
            id: d.id,
            who: resolvedWho,
            senderUid: m.senderUid,
            text: m.text || "",
            ...(m.image ? { image: m.image } : {}),
            ts: m.ts || 0,
          });
        });
        const initialized = initializedMessageChatsRef.current.has(activeChatId);
        const knownMessageIds = knownMessageIdsRef.current.get(activeChatId) || new Set<string>();
        const newIncomingCount = msgs.filter(
          (message) => message.who === "them" && !knownMessageIds.has(message.id)
        ).length;
        if (initialized && newIncomingCount > 0) {
          const chatName = realtimeChats.find((chat) => chat.id === activeChatId)?.name || "Your match";
          showToast(
            newIncomingCount === 1
              ? `New message from ${chatName}.`
              : `${newIncomingCount} new messages from ${chatName}.`
          );
        }
        initializedMessageChatsRef.current.add(activeChatId);
        knownMessageIdsRef.current.set(activeChatId, new Set(msgs.map((message) => message.id)));
        setRealtimeMessages((prev) => ({ ...prev, [activeChatId]: msgs }));
      },
      (error) => {
        console.error("Chat messages listener failed", error);
        showToast("Could not load messages. Check your connection and Firestore access.");
      }
    );
    return () => unsub();
  }, [activeChatId, authReady, realtimeChats, showToast, user]);

  // Persist ONLY when loadedUidRef matches current active identity
  useEffect(() => {
    const activeKey = user ? user.uid : "guest";
    if (!authReady || loadedUidRef.current !== activeKey) return;

    try {
      localStorage.setItem(STORAGE_PREFIX + activeKey, JSON.stringify(state));
    } catch {
      // ignore quota errors
    }

    if (user && db) {
      if (persistTimer.current) clearTimeout(persistTimer.current);
      persistTimer.current = setTimeout(() => {
        if (!db || loadedUidRef.current !== user.uid) return;
        const clean = stripUndefined(state);
        const serialized = JSON.stringify(clean);
        if (serialized.length <= 900_000) {
          setDoc(doc(db, "users", user.uid), clean, { merge: true })
            .then(() => {
              if (auth?.currentUser?.uid === user.uid) setCloudSynced(true);
            })
            .catch((error) => {
              console.error("Private account sync failed", error);
              if (auth?.currentUser?.uid === user.uid) setCloudSynced(false);
            });
        } else {
          setCloudSynced(false);
          showToast("Your account data is too large to sync. It remains saved on this device.");
        }
        const publicProfileRef = doc(db, "public_profiles", user.uid);
        if (state.onboarded) {
          const pub = userProfileToSeedProfile(user.uid, state.profile);
          setDoc(
            publicProfileRef,
            stripUndefined({ ...pub, hidden: state.hidden, updatedAt: Date.now() }),
            { merge: true }
          ).catch((error) => {
            console.error("Public profile sync failed", error);
            showToast("Your profile could not be published. Check your connection and Firestore rules.");
          });
        } else {
          deleteDoc(publicProfileRef).catch((error) => {
            console.error("Could not hide an incomplete public profile", error);
            showToast("Your unfinished profile could not be hidden. Check your connection and Firestore rules.");
          });
        }
      }, 400);
    }

    return () => {
      if (persistTimer.current) clearTimeout(persistTimer.current);
    };
  }, [showToast, state, user, authReady]);

  // Combined deduplicated chat list (real-time Firestore chats + local/demo chats)
  const allChats = useMemo(() => {
    const hydratedRealtime = realtimeChats.map((c) => ({
      ...c,
      msgs: realtimeMessages[c.id] || c.msgs,
    }));
    const localChats = user ? state.chats.filter((chat) => !DEMO_CHAT_IDS.has(chat.id)) : state.chats;
    return dedupeChats([...hydratedRealtime, ...localChats]);
  }, [realtimeChats, realtimeMessages, state.chats, user]);

  const blockedPeople = useMemo(() => {
    const namesByUid = new Map<string, string>();
    publicUsers.forEach((person) => {
      if (person.uid) namesByUid.set(person.uid, person.name);
    });
    allChats.forEach((chat) => {
      if (chat.peerUid && !namesByUid.has(chat.peerUid)) {
        namesByUid.set(chat.peerUid, chat.name);
      }
    });

    const people: BlockedPerson[] = blockedUids.map((uid) => ({
      uid,
      name: namesByUid.get(uid) || "NestMate member",
    }));
    state.blocked.forEach((name) => {
      if (!people.some((person) => person.name === name)) {
        const matchingUids = Array.from(namesByUid)
          .filter(([, candidateName]) => candidateName === name)
          .map(([uid]) => uid);
        people.push({
          name,
          ...(matchingUids.length === 1 ? { uid: matchingUids[0] } : {}),
        });
      }
    });
    return people;
  }, [allChats, blockedUids, publicUsers, state.blocked]);

  const refreshAuthUser = useCallback(async (): Promise<boolean> => {
    if (!auth?.currentUser) return false;
    await auth.currentUser.reload();
    const verified = !!auth.currentUser.emailVerified;
    setEmailVerified(verified);
    setUser(auth.currentUser);
    setState((prev) => ({
      ...prev,
      badges: { ...prev.badges, phone: verified },
    }));
    return verified;
  }, []);

  const updateProfile = useCallback((updater: (prev: UserProfile) => UserProfile) => {
    setState((prev) => ({ ...prev, profile: updater(prev.profile) }));
  }, []);

  const completeOnboarding = useCallback((profile: UserProfile) => {
    setState((prev) => ({ ...prev, profile, onboarded: true }));
  }, []);

  const toggleDealbreaker = useCallback(
    (key: DealbreakerKey): boolean => {
      const has = state.profile.db.includes(key);
      if (!has && state.profile.db.length >= 5) {
        showToast("You already have 5 dealbreakers. Remove one first.");
        return false;
      }
      setState((prev) => {
        const already = prev.profile.db.includes(key);
        if (!already && prev.profile.db.length >= 5) return prev;
        const dbList = already ? prev.profile.db.filter((k) => k !== key) : [...prev.profile.db, key];
        return { ...prev, profile: { ...prev.profile, db: dbList } };
      });
      return true;
    },
    [showToast, state.profile.db]
  );

  const swipeProfile = useCallback(
    (profile: SeedProfile, score: number, action: "like" | "pass" | "save") => {
      const isRealProfile = Boolean(profile.isRealUser && profile.uid);
      const mutual =
        action === "like" &&
        (isRealProfile
          ? incomingLikeUids.includes(profile.uid!)
          : (profile.name.length + profile.age) % 3 === 0);

      // Write real like & mutual chat room to Firestore when interacting with a real user
      const peerUid = profile.uid;
      if (user && db && profile.isRealUser && peerUid) {
        const firestore = db;
        const likeDocId = `${user.uid}__${peerUid}`;
        const likeRef = doc(firestore, "likes", likeDocId);
        const chatId = makePairChatId(user.uid, peerUid);
        const chatRef = doc(firestore, "chats", chatId);
        const messageRef = doc(firestore, "chats", chatId, "messages", "system-match");
        const likeWrite = setDoc(likeRef, {
          fromUid: user.uid,
          toUid: peerUid,
          kind: action,
          ts: Date.now(),
        });

        if (mutual) {
          const myLoc = state.profile.locs[0] || state.profile.city;
          const matchText = `You matched with ${profile.name} (${score}% compatibility). Break the ice below.`;
          void likeWrite
            .then(() =>
              runTransaction(firestore, async (transaction) => {
                const existing = await transaction.get(chatRef);
                if (existing.exists()) return;
                transaction.set(chatRef, {
                  participants: [user.uid, peerUid].sort(),
                  participantInfo: {
                    [user.uid]: {
                      name: state.profile.name,
                      age: state.profile.age,
                      city: state.profile.city,
                      loc: myLoc,
                    },
                    [peerUid]: {
                      name: profile.name,
                      age: profile.age,
                      city: profile.city,
                      loc: profile.locs[0] || profile.city,
                    },
                  },
                  score,
                  step: 0,
                  stepVotes: [],
                  photosAgreedBy: [],
                  rules: {
                    clean: "Weekly rota",
                    guests: "Tell each other a day before",
                    quiet: "11 PM to 7 AM",
                    bills: "Split equally",
                    agreedBy: [],
                  },
                  lastMessage: matchText,
                });
                transaction.set(messageRef, {
                  who: "sys",
                  senderUid: user.uid,
                  text: matchText,
                  ts: Date.now(),
                });
              })
            )
            .catch((error) => {
              console.error("Could not create mutual-match chat", error);
              showToast("Your match could not be saved. Check your connection and Firestore rules.");
            });
        } else {
          void likeWrite.catch((error) => {
            console.error("Could not save flatmate action", error);
            showToast("Your flatmate action could not be saved. Check your connection.");
          });
        }
      }

      setState((prev) => {
        const likedIds =
          action === "like" && !prev.likedIds.includes(profile.id) ? [...prev.likedIds, profile.id] : prev.likedIds;
        const savedIds =
          (action === "save" || action === "like") && !prev.savedIds.includes(profile.id)
            ? [...prev.savedIds, profile.id]
            : prev.savedIds;
        const passedIds =
          action === "pass" && !prev.passedIds.includes(profile.id) ? [...prev.passedIds, profile.id] : prev.passedIds;

        let chats = prev.chats;
        if (mutual && !profile.isRealUser) {
          const chatId = `chat-${profile.id}`;
          if (!chats.some((c) => c.id === chatId)) {
            const newChat: ChatThread = {
              id: chatId,
              name: profile.name,
              age: profile.age,
              city: profile.city,
              loc: profile.locs[0] || profile.city,
              score,
              step: 0,
              pend: false,
              photos: false,
              pph: false,
              ri: 0,
              msgs: [
                {
                  id: `m-${Date.now()}`,
                  who: "sys",
                  text: `You matched with ${profile.name} (${score}% compatibility). Break the ice below.`,
                  ts: Date.now(),
                },
              ],
              rules: {
                clean: "Weekly rota",
                guests: "Tell each other a day before",
                quiet: "11 PM to 7 AM",
                bills: "Split equally",
                ag: [false, false],
              },
            };
            chats = dedupeChats([newChat, ...chats]);
          }
        }
        return { ...prev, likedIds, savedIds, passedIds, chats };
      });

      if (action === "like") {
        showToast(
          mutual
            ? `It’s a match with ${profile.name}! Saved for later and chat unlocked.`
            : `You liked ${profile.name} and saved them for later. Chat opens when it’s mutual.`
        );
      } else if (action === "save") {
        showToast(`Saved ${profile.name} for later.`);
      }
      return { mutual };
    },
    [incomingLikeUids, showToast, state.profile.age, state.profile.city, state.profile.locs, state.profile.name, user]
  );

  const resetSwipes = useCallback(() => {
    setState((prev) => ({ ...prev, likedIds: [], passedIds: [] }));
  }, []);

  const sendMessage = useCallback(
    async (chatId: string, text: string, image?: string, kind: "me" | "sys" = "me"): Promise<boolean> => {
      const target = allChats.find((c) => c.id === chatId);
      if (!target || (!text.trim() && !image)) return false;
      const peerIsBlocked =
        state.blocked.includes(target.name) ||
        (!!target.peerUid &&
          (blockedUids.includes(target.peerUid) || blockedByUids.includes(target.peerUid)));
      if (kind !== "sys" && peerIsBlocked) {
        showToast(`Messaging with ${target.name} is unavailable because blocking is active.`);
        return false;
      }

      if (target.isRealUser && user && db) {
        const ts = Date.now();
        const batch = writeBatch(db);
        const messageRef = doc(collection(db, "chats", chatId, "messages"));
        const previewText = text.startsWith(VIDEO_CALL_INVITE_PREFIX)
          ? "Video call invitation"
          : text || "Shared a photo";
        batch.set(messageRef, {
          who: kind,
          senderUid: user.uid,
          text,
          ...(image ? { image } : {}),
          ts,
        });
        batch.update(doc(db, "chats", chatId), {
          lastMessage: previewText,
        });
        try {
          await batch.commit();
        } catch (error) {
          console.error("Could not send chat message", error);
          showToast("Message not sent. Check your connection, chat access, and block status.");
          return false;
        }
        return true;
      }

      const msg: ChatMessage = {
        id: `m-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        who: kind,
        text,
        ts: Date.now(),
        ...(image ? { image } : {}),
      };
      setState((prev) => ({
        ...prev,
        chats: prev.chats.map((c) => (c.id === chatId ? { ...c, msgs: [...c.msgs, msg] } : c)),
      }));

      if (kind === "sys") return true;

      scheduleTimeout(() => {
        setState((prev) => ({
          ...prev,
          chats: prev.chats.map((c) => {
            if (c.id !== chatId) return c;
            const replyText = image ? "Thanks for sharing!" : CHAT_REPLIES[c.ri % CHAT_REPLIES.length];
            const reply: ChatMessage = {
              id: `r-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
              who: "them",
              text: replyText,
              ts: Date.now(),
            };
            return { ...c, ri: c.ri + 1, msgs: [...c.msgs, reply] };
          }),
        }));
      }, 900);
      return true;
    },
    [allChats, blockedByUids, blockedUids, scheduleTimeout, showToast, state.blocked, user]
  );

  const editMessage = useCallback(
    async (chatId: string, messageId: string, text: string): Promise<boolean> => {
      const target = allChats.find((chat) => chat.id === chatId);
      const message = target?.msgs.find((item) => item.id === messageId);
      const cleanText = text.trim();
      if (!target || !message || message.who !== "me" || !cleanText || cleanText.length > 500) {
        return false;
      }
      if (target.isRealUser && (!user || message.senderUid !== user.uid || !db)) return false;
      const peerIsBlocked =
        state.blocked.includes(target.name) ||
        (!!target.peerUid &&
          (blockedUids.includes(target.peerUid) || blockedByUids.includes(target.peerUid)));
      if (peerIsBlocked) {
        showToast(`Messaging with ${target.name} is unavailable because blocking is active.`);
        return false;
      }

      if (target.isRealUser && db) {
        const batch = writeBatch(db);
        batch.update(doc(db, "chats", chatId, "messages", messageId), { text: cleanText });
        if (target.msgs[target.msgs.length - 1]?.id === messageId) {
          batch.update(doc(db, "chats", chatId), { lastMessage: cleanText });
        }
        try {
          await batch.commit();
          return true;
        } catch (error) {
          console.error("Could not edit chat message", error);
          showToast("Message could not be edited. Check your connection and try again.");
          return false;
        }
      }

      setState((prev) => ({
        ...prev,
        chats: prev.chats.map((chat) => ({
          ...chat,
          msgs: chat.id === chatId
            ? chat.msgs.map((item) => item.id === messageId ? { ...item, text: cleanText } : item)
            : chat.msgs,
        })),
      }));
      return true;
    },
    [allChats, blockedByUids, blockedUids, showToast, state.blocked, user]
  );

  const deleteMessage = useCallback(
    async (chatId: string, messageId: string): Promise<boolean> => {
      const target = allChats.find((chat) => chat.id === chatId);
      const message = target?.msgs.find((item) => item.id === messageId);
      if (!target || !message || message.who !== "me") return false;
      if (target.isRealUser && (!user || message.senderUid !== user.uid || !db)) return false;

      if (target.isRealUser && db) {
        const batch = writeBatch(db);
        batch.delete(doc(db, "chats", chatId, "messages", messageId));
        if (target.msgs[target.msgs.length - 1]?.id === messageId) {
          const previousMessage = [...target.msgs]
            .reverse()
            .find((item) => item.id !== messageId);
          batch.update(doc(db, "chats", chatId), {
            lastMessage: previousMessage ? messagePreview(previousMessage) : "You matched.",
          });
        }
        try {
          await batch.commit();
          return true;
        } catch (error) {
          console.error("Could not delete chat message", error);
          showToast("Message could not be deleted. Check your connection and try again.");
          return false;
        }
      }

      setState((prev) => ({
        ...prev,
        chats: prev.chats.map((chat) => ({
          ...chat,
          msgs: chat.id === chatId
            ? chat.msgs.filter((item) => item.id !== messageId)
            : chat.msgs,
        })),
      }));
      return true;
    },
    [allChats, showToast, user]
  );

  const advanceLadder = useCallback(
    (chatId: string) => {
      const target = allChats.find((c) => c.id === chatId);
      if (!target || target.step >= 3) return;
      const nextStep = target.step + 1;
      const stepNames = ["Chat", "Video call", "Meet in public", "Visit the flat"];
      const extra =
        nextStep === 2
          ? ` Safety first: pick a busy café near ${target.loc}, tell a friend where you’ll be, and leave whenever you want.`
          : "";

      if (target.isRealUser && user && db) {
        const chatRef = doc(db, "chats", chatId);
        const messageRef = doc(collection(db, "chats", chatId, "messages"));
        void runTransaction(db, async (transaction) => {
          const snapshot = await transaction.get(chatRef);
          if (!snapshot.exists()) return "stale";
          const chat = snapshot.data();
          const participants = Array.isArray(chat.participants) ? chat.participants as string[] : [];
          const votes = Array.isArray(chat.stepVotes) ? chat.stepVotes as string[] : [];
          if (!participants.includes(user.uid) || chat.step !== target.step || votes.includes(user.uid)) {
            return "stale";
          }

          const nextVotes = [...votes, user.uid];
          if (participants.every((uid) => nextVotes.includes(uid))) {
            const text = `${state.profile.name} and ${target.name} agreed. ${stepNames[nextStep]} is unlocked.${extra}`;
            transaction.update(chatRef, { step: nextStep, stepVotes: [], lastMessage: text });
            transaction.set(messageRef, { who: "sys", senderUid: user.uid, text, ts: Date.now() });
            return "unlocked";
          } else {
            const text = `${state.profile.name} requested to unlock ${stepNames[nextStep]}.`;
            transaction.update(chatRef, { stepVotes: nextVotes, lastMessage: text });
            transaction.set(messageRef, { who: "sys", senderUid: user.uid, text, ts: Date.now() });
            return "requested";
          }
        })
          .then((result) => {
            if (result === "requested") {
              showToast(`Request sent to ${target.name} to unlock ${stepNames[nextStep]}.`);
            }
          })
          .catch((error) => {
            console.error("Could not update chat compatibility ladder", error);
            showToast("Could not update the Compatibility Ladder. Try again.");
          });
        return;
      }

      setState((prev) => ({
        ...prev,
        chats: prev.chats.map((c) => (c.id === chatId ? { ...c, pend: true } : c)),
      }));
      scheduleTimeout(() => {
        setState((prev) => ({
          ...prev,
          chats: prev.chats.map((c) => {
            if (c.id !== chatId || c.step >= 3) return { ...c, pend: false };
            return {
              ...c,
              step: c.step + 1,
              pend: false,
              msgs: [
                ...c.msgs,
                {
                  id: `sys-${Date.now()}`,
                  who: "sys",
                  text: `${c.name} agreed. ${stepNames[c.step + 1]} is unlocked.${extra}`,
                  ts: Date.now(),
                },
              ],
            };
          }),
        }));
      }, 900);
    },
    [allChats, scheduleTimeout, showToast, state.profile.name, user]
  );

  const requestPhotos = useCallback(
    (chatId: string) => {
      const target = allChats.find((c) => c.id === chatId);
      if (!target) return;

      if (target.isRealUser && user && db) {
        const chatRef = doc(db, "chats", chatId);
        const messageRef = doc(db, "chats", chatId, "messages", `photo-request-${user.uid}`);
        void runTransaction(db, async (transaction) => {
          const snapshot = await transaction.get(chatRef);
          if (!snapshot.exists()) return;
          const chat = snapshot.data();
          const existing = Array.isArray(chat.photosAgreedBy) ? chat.photosAgreedBy as string[] : [];
          if (existing.includes(user.uid)) return;
          const text = `${state.profile.name} asked to share photos.`;
          transaction.update(chatRef, {
            photosAgreedBy: [...existing, user.uid],
            lastMessage: text,
          });
          transaction.set(messageRef, {
            who: "sys",
            senderUid: user.uid,
            text,
            ts: Date.now(),
          });
        }).catch((error) => {
          console.error("Could not request photo sharing", error);
          showToast("Could not update photo-sharing consent. Try again.");
        });
        return;
      }

      setState((prev) => ({
        ...prev,
        chats: prev.chats.map((c) => (c.id === chatId ? { ...c, pph: true } : c)),
      }));
      scheduleTimeout(() => {
        setState((prev) => ({
          ...prev,
          chats: prev.chats.map((c) =>
            c.id === chatId
              ? {
                  ...c,
                  photos: true,
                  pph: false,
                  msgs: [
                    ...c.msgs,
                    { id: `sys-${Date.now()}`, who: "sys", text: "Photo sharing is on for both of you.", ts: Date.now() },
                  ],
                }
              : c
          ),
        }));
      }, 900);
    },
    [allChats, scheduleTimeout, showToast, state.profile.name, user]
  );

  const updateHouseRules = useCallback(
    (chatId: string, patch: Partial<HouseRules>) => {
      const target = allChats.find((c) => c.id === chatId);
      if (target?.isRealUser && db) {
        const changed = (["clean", "guests", "quiet", "bills"] as const).some(
          (field) => patch[field] !== undefined && patch[field] !== target.rules[field]
        );
        if (!changed) return;
        const nextRules = {
          clean: patch.clean ?? target.rules.clean,
          guests: patch.guests ?? target.rules.guests,
          quiet: patch.quiet ?? target.rules.quiet,
          bills: patch.bills ?? target.rules.bills,
          agreedBy: [],
        };
        updateDoc(doc(db, "chats", chatId), { rules: nextRules }).catch((error) => {
          console.error("Could not update shared house rules", error);
          showToast("House Rules could not be updated. Try again.");
        });
        return;
      }
      setState((prev) => ({
        ...prev,
        chats: prev.chats.map((c) => {
          if (c.id !== chatId) return c;
          const changed = (["clean", "guests", "quiet", "bills"] as const).some(
            (field) => patch[field] !== undefined && patch[field] !== c.rules[field]
          );
          return changed
            ? { ...c, rules: { ...c.rules, ...patch, ag: [false, false], agreedBy: [] } }
            : c;
        }),
      }));
    },
    [allChats, showToast]
  );

  const agreeHouseRules = useCallback(
    (chatId: string) => {
      const target = allChats.find((c) => c.id === chatId);
      if (target?.isRealUser && user && db) {
        const nextAgreed = Array.from(new Set([...(target.rules.agreedBy || []), user.uid]));
        updateDoc(doc(db, "chats", chatId), { "rules.agreedBy": nextAgreed }).catch((error) => {
          console.error("Could not save house-rules agreement", error);
          showToast("Your agreement could not be saved. Try again.");
        });
        return;
      }
      setState((prev) => ({
        ...prev,
        chats: prev.chats.map((c) =>
          c.id === chatId ? { ...c, rules: { ...c.rules, ag: [true, c.rules.ag[1]] } } : c
        ),
      }));
      scheduleTimeout(() => {
        setState((prev) => ({
          ...prev,
          chats: prev.chats.map((c) =>
            c.id === chatId ? { ...c, rules: { ...c.rules, ag: [true, true] } } : c
          ),
        }));
      }, 900);
    },
    [allChats, scheduleTimeout, showToast, user]
  );

  const resetHouseRulesAgreement = useCallback(
    (chatId: string) => {
      const target = allChats.find((c) => c.id === chatId);
      if (target?.isRealUser && db) {
        updateDoc(doc(db, "chats", chatId), { "rules.agreedBy": [] }).catch((error) => {
          console.error("Could not reset house-rules agreement", error);
          showToast("House Rules agreement could not be reset. Try again.");
        });
        return;
      }
      setState((prev) => ({
        ...prev,
        chats: prev.chats.map((c) => (c.id === chatId ? { ...c, rules: { ...c.rules, ag: [false, false] } } : c)),
      }));
    },
    [allChats, showToast]
  );

  const addListing = useCallback(
    (listing: RoomListing) => {
      setState((prev) => ({ ...prev, listings: [listing, ...prev.listings] }));
      showToast("Your verified listing is live for 30 days.");
    },
    [showToast]
  );

  const activatePlus = useCallback(() => {
    setState((prev) => ({ ...prev, isPlus: true }));
    showToast("Welcome to NestMate Plus.");
  }, [showToast]);

  const addStory = useCallback(
    (text: string, category: string) => {
      const id = Date.now();
      const story: HabitStory = { id, t: text, c: category, v: 0, s: "pending", mine: true };
      setState((prev) => ({ ...prev, stories: [story, ...prev.stories] }));
      showToast("Saved privately to your account. Public sharing isn’t available yet.");
    },
    [showToast]
  );

  const toggleUpvote = useCallback((storyId: number) => {
    setState((prev) => {
      const exists = prev.upvotedStoryIds.includes(storyId);
      return {
        ...prev,
        upvotedStoryIds: exists
          ? prev.upvotedStoryIds.filter((id) => id !== storyId)
          : [...prev.upvotedStoryIds, storyId],
      };
    });
  }, []);

  const verifyBadge = useCallback((badge: keyof BadgesState) => {
    setState((prev) => ({ ...prev, badges: { ...prev.badges, [badge]: true } }));
  }, []);

  const toggleHidden = useCallback(() => {
    setState((prev) => {
      const next = !prev.hidden;
      showToast(next ? "Profile hidden from feeds." : "Profile visible again.");
      return { ...prev, hidden: next };
    });
  }, [showToast]);

  const blockUser = useCallback(
    async (name: string, uid?: string): Promise<boolean> => {
      if (user) {
        if (!db) {
          showToast("Blocking is unavailable until your account reconnects to Firestore.");
          return false;
        }
        if (!uid || uid === user.uid) {
          showToast("Could not identify that member’s account. Open their profile or chat and try again.");
          return false;
        }
        const blockRef = doc(db, "users", user.uid, "blockedUsers", uid);
        try {
          await runTransaction(db, async (transaction) => {
            const existing = await transaction.get(blockRef);
            if (!existing.exists()) {
              transaction.set(blockRef, {
                blockerUid: user.uid,
                blockedUid: uid,
                createdAt: Date.now(),
              });
            }
          });
          setBlockedUids((current) => current.includes(uid) ? current : [...current, uid]);
        } catch (error) {
          console.error("Could not block member", error);
          showToast("Could not block this member. Check your connection and Firestore rules.");
          return false;
        }
      }

      setState((prev) => ({
        ...prev,
        blocked: prev.blocked.includes(name) ? prev.blocked : [...prev.blocked, name],
      }));
      showToast(`${name} blocked. Neither of you can send messages.`);
      return true;
    },
    [showToast, user]
  );

  const unblockUser = useCallback(
    async (name: string, uid?: string): Promise<boolean> => {
      if (user && !db) {
        showToast("Unblocking is unavailable until your account reconnects to Firestore.");
        return false;
      }
      if (user && db && uid) {
        try {
          const blockRef = doc(db, "users", user.uid, "blockedUsers", uid);
          if ((await getDoc(blockRef)).exists()) await deleteDoc(blockRef);
          setBlockedUids((current) => current.filter((blockedUid) => blockedUid !== uid));
        } catch (error) {
          console.error("Could not unblock member", error);
          showToast("Could not unblock this member. Check your connection and Firestore rules.");
          return false;
        }
      }
      setState((prev) => ({ ...prev, blocked: prev.blocked.filter((n) => n !== name) }));
      showToast(`${name} unblocked.`);
      return true;
    },
    [showToast, user]
  );

  const exportUserData = useCallback(() => {
    return {
      account: user ? { uid: user.uid, email: user.email, emailVerified } : { mode: "guest" },
      profile: state.profile,
      badges: state.badges,
      profileHidden: state.hidden,
      blocked: state.blocked,
      isPlus: state.isPlus,
      note: "DPDP Act 2023 export. No ID documents or raw phone numbers are stored.",
    };
  }, [emailVerified, state, user]);

  const deleteAllUserData = useCallback(async (): Promise<void> => {
    const key = user ? user.uid : "guest";
    const resetTarget = user
      ? createFreshAccountState(user.displayName || user.email?.split("@")[0] || "New Flatmate", emailVerified)
      : DEFAULT_DEMO_STATE;
    try {
      localStorage.removeItem(STORAGE_PREFIX + key);
    } catch {
      // ignore
    }
    setState(resetTarget);
    let cloudReset = false;
    if (user && db) {
      try {
        await setDoc(doc(db, "users", user.uid), stripUndefined(resetTarget));
        cloudReset = true;
      } catch (error) {
        console.error("Could not reset private cloud account state", error);
      }
    }
    showToast(
      user && db && !cloudReset
        ? "Device data was reset, but your cloud copy could not be reset."
        : "Your NestMate profile data has been reset."
    );
  }, [emailVerified, showToast, user]);

  const value = useMemo<NestMateContextValue>(
    () => ({
      user,
      authReady,
      emailVerified,
      refreshAuthUser,
      state,
      allChats,
      publicUsers,
      blockedUids,
      blockedByUids,
      blockedPeople,
      incomingLikeUids,
      cloudSynced,
      theme,
      toggleTheme,
      toastMsg,
      showToast,
      safetyOpen,
      setSafetyOpen,
      tourOpen,
      setTourOpen,
      completeTour,
      restartTour,
      activeChatId,
      setActiveChatId,
      updateProfile,
      completeOnboarding,
      toggleDealbreaker,
      swipeProfile,
      resetSwipes,
      sendMessage,
      editMessage,
      deleteMessage,
      advanceLadder,
      requestPhotos,
      updateHouseRules,
      agreeHouseRules,
      resetHouseRulesAgreement,
      addListing,
      activatePlus,
      addStory,
      toggleUpvote,
      verifyBadge,
      toggleHidden,
      blockUser,
      unblockUser,
      exportUserData,
      deleteAllUserData,
    }),
    [
      user,
      authReady,
      emailVerified,
      refreshAuthUser,
      state,
      allChats,
      publicUsers,
      blockedUids,
      blockedByUids,
      blockedPeople,
      incomingLikeUids,
      cloudSynced,
      theme,
      toggleTheme,
      toastMsg,
      showToast,
      safetyOpen,
      tourOpen,
      completeTour,
      restartTour,
      activeChatId,
      updateProfile,
      completeOnboarding,
      toggleDealbreaker,
      swipeProfile,
      resetSwipes,
      sendMessage,
      editMessage,
      deleteMessage,
      advanceLadder,
      requestPhotos,
      updateHouseRules,
      agreeHouseRules,
      resetHouseRulesAgreement,
      addListing,
      activatePlus,
      addStory,
      toggleUpvote,
      verifyBadge,
      toggleHidden,
      blockUser,
      unblockUser,
      exportUserData,
      deleteAllUserData,
    ]
  );

  return <NestMateContext.Provider value={value}>{children}</NestMateContext.Provider>;
}

export function useNestMate() {
  const ctx = useContext(NestMateContext);
  if (!ctx) throw new Error("useNestMate must be used inside NestMateProvider");
  return ctx;
}
