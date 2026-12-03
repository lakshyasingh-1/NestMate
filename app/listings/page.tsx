"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  orderBy,
  query,
  setDoc,
  updateDoc,
  where,
} from "firebase/firestore";
import CompatibilityRings from "@/components/ui/CompatibilityRings";
import VerificationBadge from "@/components/ui/VerificationBadge";
import { db } from "@/lib/firebase";
import {
  ALL_CITIES,
  AMENITIES,
  compressImageFile,
  formatInr,
  LOCATIONS,
  type ListingInquiry,
  type ListingInquiryMessage,
  type RoomListing,
} from "@/lib/nestmate-data";
import { useNestMate } from "@/lib/store";

function formatDateLabel(d: string) {
  if (!d) return "";
  const dt = new Date(d);
  if (Number.isNaN(dt.getTime())) return d;
  return dt.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}

function ListingsContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialCity = searchParams.get("city");

  const { state, user, activatePlus, showToast } = useNestMate();
  const [tab, setTab] = useState<"browse" | "post" | "inquiries">("browse");
  const [cityFilter, setCityFilter] = useState<string>(
    initialCity && ALL_CITIES.includes(initialCity) ? initialCity : "All"
  );
  const [detailListing, setDetailListing] = useState<RoomListing | null>(null);
  const [plusModalOpen, setPlusModalOpen] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [cloudListings, setCloudListings] = useState<RoomListing[]>([]);
  const [roomsLoading, setRoomsLoading] = useState(Boolean(db));
  const [roomsLoadError, setRoomsLoadError] = useState<string | null>(null);
  const [sentInquiries, setSentInquiries] = useState<ListingInquiry[]>([]);
  const [receivedInquiries, setReceivedInquiries] = useState<ListingInquiry[]>([]);
  const [inquiryMessage, setInquiryMessage] = useState("");
  const [preferredVisit, setPreferredVisit] = useState("");
  const [sendingInquiry, setSendingInquiry] = useState(false);
  const [responseDrafts, setResponseDrafts] = useState<Record<string, string>>({});
  const [updatingInquiryId, setUpdatingInquiryId] = useState<string | null>(null);
  const [confirmDeleteListingId, setConfirmDeleteListingId] = useState<string | null>(null);
  const [deletingListingId, setDeletingListingId] = useState<string | null>(null);
  const [activeInquiryId, setActiveInquiryId] = useState<string | null>(null);
  const [inquiryMessages, setInquiryMessages] = useState<ListingInquiryMessage[]>([]);
  const [replyDraft, setReplyDraft] = useState("");
  const [sendingReply, setSendingReply] = useState(false);

  // UPI demo checkout state
  const [checkout, setCheckout] = useState<{
    item: string;
    amount: number;
    onSuccess: () => void;
  } | null>(null);
  const [upiId, setUpiId] = useState("");
  const [upiErr, setUpiErr] = useState("");
  const [payStep, setPayStep] = useState<"form" | "processing" | "done">("form");
  const [payTxnId, setPayTxnId] = useState("");

  // Post-a-room form state
  const today = new Date().toISOString().slice(0, 10);
  const [form, setForm] = useState({
    city: "Lucknow",
    loc: "Gomti Nagar",
    rent: "",
    dep: "",
    furn: "Semi-furnished",
    from: "",
    fm: "1",
    am: [] as string[],
    photos: [] as string[],
  });

  useEffect(() => {
    if (initialCity && ALL_CITIES.includes(initialCity)) {
      setCityFilter(initialCity);
    }
  }, [initialCity]);

  useEffect(() => {
    if (!db) {
      setRoomsLoading(false);
      return;
    }
    setRoomsLoading(true);
    setRoomsLoadError(null);
    return onSnapshot(
      collection(db, "listings"),
      (snapshot) => {
        const listings = snapshot.docs.flatMap((listingDoc) => {
          const data = listingDoc.data();
          if (
            typeof data.ownerUid !== "string" ||
            typeof data.city !== "string" ||
            typeof data.loc !== "string" ||
            typeof data.title !== "string" ||
            typeof data.rent !== "number" ||
            typeof data.photos === "undefined" ||
            !Array.isArray(data.photos)
          ) {
            return [];
          }
          return [{
            ...data,
            id: listingDoc.id,
            fit: 0,
            fr: "",
            mine: data.ownerUid === user?.uid,
          } as RoomListing];
        });
        setCloudListings(listings);
        setRoomsLoading(false);
      },
      (error) => {
        console.error("Could not load shared rooms", error);
        setRoomsLoadError(error.code);
        setRoomsLoading(false);
        showToast(`Could not load shared rooms (${error.code}). Check Firestore access and rules.`);
      }
    );
  }, [showToast, user?.uid]);

  useEffect(() => {
    if (!db || !user) {
      setSentInquiries([]);
      setReceivedInquiries([]);
      return;
    }

    const sentQuery = query(
      collection(db, "listing_inquiries"),
      where("requesterUid", "==", user.uid)
    );
    const receivedQuery = query(
      collection(db, "listing_inquiries"),
      where("ownerUid", "==", user.uid)
    );
    const unsubscribeSent = onSnapshot(
      sentQuery,
      (snapshot) => {
        setSentInquiries(snapshot.docs.map((entry) => ({
          ...entry.data(),
          id: entry.id,
        } as ListingInquiry)));
      },
      () => showToast("Could not load your viewing requests.")
    );
    const unsubscribeReceived = onSnapshot(
      receivedQuery,
      (snapshot) => {
        setReceivedInquiries(snapshot.docs.map((entry) => ({
          ...entry.data(),
          id: entry.id,
        } as ListingInquiry)));
      },
      () => showToast("Could not load requests sent to you.")
    );
    return () => {
      unsubscribeSent();
      unsubscribeReceived();
    };
  }, [showToast, user]);

  const allListings = useMemo(() => {
    if (process.env.NODE_ENV === "production" || db) return cloudListings;
    const listingIds = new Set(cloudListings.map((listing) => listing.id));
    return [
      ...cloudListings,
      ...state.listings.filter((listing) => !listing.mine && !listingIds.has(listing.id)),
    ];
  }, [cloudListings, state.listings]);

  const activeInquiry = useMemo(
    () => [...sentInquiries, ...receivedInquiries].find((inquiry) => inquiry.id === activeInquiryId) || null,
    [activeInquiryId, receivedInquiries, sentInquiries]
  );
  const displayedInquiryMessages = useMemo(() => {
    if (!activeInquiry) return [];
    const messages: ListingInquiryMessage[] = [{
      id: "initial-request",
      senderUid: activeInquiry.requesterUid,
      recipientUid: activeInquiry.ownerUid,
      text: activeInquiry.message,
      createdAt: activeInquiry.createdAt,
    }];
    if (activeInquiry.ownerResponse) {
      messages.push({
        id: "owner-response",
        senderUid: activeInquiry.ownerUid,
        recipientUid: activeInquiry.requesterUid,
        text: activeInquiry.ownerResponse,
        createdAt: activeInquiry.updatedAt,
      });
    }
    return [...messages, ...inquiryMessages].sort((a, b) => a.createdAt - b.createdAt);
  }, [activeInquiry, inquiryMessages]);

  useEffect(() => {
    setInquiryMessages([]);
    if (!db || !activeInquiry || !user) {
      return;
    }
    const messagesQuery = query(
      collection(db, "listing_inquiries", activeInquiry.id, "messages"),
      orderBy("createdAt", "asc")
    );
    return onSnapshot(
      messagesQuery,
      (snapshot) => {
        setInquiryMessages(snapshot.docs.map((entry) => ({
          ...entry.data(),
          id: entry.id,
        } as ListingInquiryMessage)));
      },
      () => showToast("Could not load this conversation.")
    );
  }, [activeInquiry?.id, showToast, user]);

  const visibleListings = allListings.filter(
    (l) => cityFilter === "All" || l.city === cityFilter
  );

  const publishBlockers = [
    Number(form.rent) < 2000 ? "rent of ₹2,000 or more" : "",
    Number(form.rent) > 10000000 ? "rent no higher than ₹1 crore" : "",
    Number(form.dep) > 10000000 ? "deposit no higher than ₹1 crore" : "",
    !form.loc ? "an area" : "",
    !form.from ? "an availability date" : "",
    form.photos.length === 0 ? "at least one photo" : "",
    !user ? "signing in" : "",
    !db ? "a Firestore connection" : "",
  ].filter(Boolean);
  const canPublish = publishBlockers.length === 0;

  const openCheckout = (item: string, amount: number, onSuccess: () => void) => {
    setUpiId("");
    setUpiErr("");
    setPayStep("form");
    setCheckout({ item, amount, onSuccess });
  };

  const submitUpi = () => {
    if (!/^[\w.\-]{2,}@[a-z]{2,}$/i.test(upiId.trim())) {
      setUpiErr("Enter a valid UPI ID, like name@upi.");
      return;
    }
    setUpiErr("");
    setPayStep("processing");
    setTimeout(() => {
      setPayTxnId("pay_DEMO" + Math.random().toString(36).slice(2, 8).toUpperCase());
      setPayStep("done");
    }, 1200);
  };

  const publishListing = async () => {
    if (!db || !user) {
      showToast("Sign in with Firestore enabled to publish a shared room.");
      return;
    }
    const untilDate = new Date();
    untilDate.setDate(untilDate.getDate() + 30);
    const fmNum = Number(form.fm);
    const listingRef = doc(collection(db, "listings"));
    const newListing = {
      id: listingRef.id,
      ownerUid: user.uid,
      ownerName: (state.profile.name || user.displayName || "Room owner").slice(0, 80),
      createdAt: Date.now(),
      city: form.city,
      loc: form.loc,
      title: `Room · ${fmNum} flatmate${fmNum === 1 ? "" : "s"}`,
      rent: Number(form.rent),
      dep: Number(form.dep) || 0,
      furn: form.furn,
      am: form.am,
      from: formatDateLabel(form.from),
      fm: `${form.fm} current`,
      ver: 0,
      photos: form.photos,
      until: formatDateLabel(untilDate.toISOString()),
    };
    setPublishing(true);
    try {
      await setDoc(listingRef, newListing);
    } catch (error) {
      console.error("Could not publish room listing", error);
      const code = error instanceof Error && "code" in error ? String(error.code) : "unknown";
      showToast(
        code === "permission-denied"
          ? "Firestore denied publishing. Publish the latest firestore.rules and try again."
          : `Could not publish the room (${code}). Check Firebase setup and try again.`
      );
      return;
    } finally {
      setPublishing(false);
    }
    setCityFilter(form.city);
    setTab("browse");
    router.replace("/listings", { scroll: false });
    showToast("Room published and saved to shared listings.");
    setForm((prev) => ({
      ...prev,
      rent: "",
      dep: "",
      am: [],
      photos: [],
      from: "",
    }));
  };

  const deleteListing = async (listing: RoomListing) => {
    if (!db || !user || listing.ownerUid !== user.uid) {
      showToast("Only the room owner can delete this listing.");
      return;
    }
    setDeletingListingId(listing.id);
    try {
      await deleteDoc(doc(db, "listings", listing.id));
      setConfirmDeleteListingId(null);
      setDetailListing(null);
      showToast("Room listing deleted.");
    } catch (error) {
      console.error("Could not delete room listing", error);
      const code = error instanceof Error && "code" in error ? error.code : "";
      showToast(
        code === "permission-denied"
          ? "Firestore denied deletion. Publish the latest firestore.rules and try again."
          : "Could not delete the room. Check your connection and try again."
      );
    } finally {
      setDeletingListingId(null);
    }
  };

  const sendViewingRequest = async () => {
    if (!db || !user || !detailListing?.ownerUid) {
      showToast("This room is a demo listing and cannot receive viewing requests.");
      return;
    }
    if (detailListing.ownerUid === user.uid) {
      showToast("You cannot request a viewing for your own room.");
      return;
    }
    if (inquiryMessage.trim().length < 10 || !preferredVisit) {
      showToast("Add a short message and your preferred viewing date.");
      return;
    }

    const requestId = `${detailListing.id}__${user.uid}`;
    const now = Date.now();
    setSendingInquiry(true);
    try {
      await setDoc(doc(db, "listing_inquiries", requestId), {
        listingId: detailListing.id,
        listingTitle: detailListing.title,
        ownerUid: detailListing.ownerUid,
        ownerName: detailListing.ownerName || "Room owner",
        requesterUid: user.uid,
        requesterName: state.profile.name || user.displayName || "Room seeker",
        message: inquiryMessage.trim(),
        preferredVisit,
        status: "pending",
        ownerResponse: "",
        createdAt: now,
        updatedAt: now,
      });
      setInquiryMessage("");
      setPreferredVisit("");
      setDetailListing(null);
      setTab("inquiries");
      showToast("Viewing request sent to the room owner.");
    } catch {
      showToast("Could not send your request. You may already have requested this room.");
    } finally {
      setSendingInquiry(false);
    }
  };

  const respondToInquiry = async (
    inquiry: ListingInquiry,
    status: "accepted" | "declined"
  ) => {
    if (!db || !user || inquiry.ownerUid !== user.uid) {
      showToast("Only the room owner can respond to this request.");
      return;
    }
    const response = responseDrafts[inquiry.id]?.trim() || "";
    if (response.length < 5) {
      showToast("Add a short response for the room seeker.");
      return;
    }
    setUpdatingInquiryId(inquiry.id);
    try {
      await updateDoc(doc(db, "listing_inquiries", inquiry.id), {
        status,
        ownerResponse: response,
        updatedAt: Date.now(),
      });
      setResponseDrafts((previous) => ({ ...previous, [inquiry.id]: "" }));
      showToast(status === "accepted" ? "Viewing request accepted." : "Viewing request declined.");
    } catch {
      showToast("Could not update this request. Please try again.");
    } finally {
      setUpdatingInquiryId(null);
    }
  };

  const sendInquiryReply = async () => {
    if (!db || !user || !activeInquiry) return;
    const text = replyDraft.trim();
    if (!text || text.length > 1000) {
      showToast("Write a message of up to 1,000 characters.");
      return;
    }
    setSendingReply(true);
    try {
      await setDoc(doc(collection(db, "listing_inquiries", activeInquiry.id, "messages")), {
        senderUid: user.uid,
        recipientUid: user.uid === activeInquiry.ownerUid
          ? activeInquiry.requesterUid
          : activeInquiry.ownerUid,
        text,
        createdAt: Date.now(),
      });
      setReplyDraft("");
    } catch {
      showToast("Could not send this message. Please try again.");
    } finally {
      setSendingReply(false);
    }
  };

  const handlePhotos = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []).slice(0, 5 - form.photos.length);
    if (!files.length) return;
    try {
      const urls = await Promise.all(files.map((f) => compressImageFile(f, 640)));
      if (urls.some((url) => url.length > 160000) ||
        [...form.photos, ...urls].reduce((total, url) => total + url.length, 0) > 650000) {
        showToast("These photos are too large to publish. Choose smaller images.");
        e.target.value = "";
        return;
      }
      setForm((prev) => ({ ...prev, photos: [...prev.photos, ...urls].slice(0, 5) }));
    } catch {
      showToast("One file wasn’t a readable image.");
    }
    e.target.value = "";
  };

  return (
    <main className="page-shell">
      <div className="wrap">
        <div className="page-head">
          <div>
            <h1>Listings</h1>
            <p className="dim" style={{ marginTop: 4 }}>
              Browse rooms, contact owners and arrange viewings directly.
            </p>
          </div>
          <div className="row-wrap" role="tablist">
            <button
              type="button"
              role="tab"
              className="chip"
              aria-selected={tab === "browse"}
              onClick={() => setTab("browse")}
            >
              Browse rooms
            </button>
            <button
              type="button"
              role="tab"
              className="chip"
              aria-selected={tab === "post"}
              onClick={() => setTab("post")}
            >
              Post a room
            </button>
            <button
              type="button"
              role="tab"
              className="chip"
              aria-selected={tab === "inquiries"}
              onClick={() => setTab("inquiries")}
            >
              Viewing requests
            </button>
          </div>
        </div>

        {tab === "browse" ? (
          <>
            {/* City filter chips */}
            <div className="row-wrap" role="group" aria-label="Filter by city" style={{ marginBottom: 16 }}>
              {["All", ...ALL_CITIES].map((c) => (
                <button
                  key={c}
                  type="button"
                  className="chip"
                  aria-pressed={cityFilter === c}
                  onClick={() => setCityFilter(c)}
                >
                  {c}
                </button>
              ))}
            </div>

            {/* NestMate Plus banner */}
            {state.isPlus ? (
              <div className="card hot" style={{ marginBottom: 20 }}>
                <b style={{ color: "var(--lamp-ink)" }}>You’re on NestMate Plus</b>
                <p className="dim sm" style={{ marginTop: 4 }}>
                  Liked you: Ayesha, Shivam, Neha. Say hi first in Discover or Chats.
                </p>
              </div>
            ) : (
              <div className="card hot" style={{ marginBottom: 20 }}>
                <div className="row between" style={{ flexWrap: "wrap", gap: 12 }}>
                  <div>
                    <b>NestMate Plus · ₹149/month</b>
                    <div className="dim sm" style={{ marginTop: 2 }}>
                      Unlimited matches, see who liked you, advanced filters, priority in the feed.
                    </div>
                  </div>
                  <button
                    type="button"
                    className="btn small"
                    onClick={() => setPlusModalOpen(true)}
                  >
                    See Plus
                  </button>
                </div>
              </div>
            )}

            {/* Rooms grid */}
            {roomsLoadError ? (
              <div className="card">
                <b>Could not load shared rooms.</b>
                <p className="dim sm" style={{ marginTop: 6 }}>
                  Firestore returned {roomsLoadError}. Check the deployed Firebase rules and retry.
                </p>
              </div>
            ) : roomsLoading ? (
              <div className="card">
                <p className="dim">Loading shared rooms…</p>
              </div>
            ) : visibleListings.length === 0 ? (
              <div className="card">
                <b>No rooms in {cityFilter} yet.</b>
                <p className="dim" style={{ marginTop: 6 }}>
                  Be the first in {cityFilter}. Post yours and get matched with people who fit.
                </p>
                <button
                  type="button"
                  className="btn small"
                  style={{ marginTop: 12 }}
                  onClick={() => setTab("post")}
                >
                  Post a room
                </button>
              </div>
            ) : (
              <div className="grid g2">
                {visibleListings.map((l) => (
                  <article
                    key={l.id}
                    className="card clickable"
                    tabIndex={0}
                    onClick={() => setDetailListing(l)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") setDetailListing(l);
                    }}
                  >
                    {l.photos && l.photos[0] && (
                      <img
                        src={l.photos[0]}
                        alt={`Photo of ${l.title}`}
                        style={{
                          width: "100%",
                          height: 170,
                          objectFit: "cover",
                          borderRadius: "4px 16px 4px 16px",
                          marginBottom: 12,
                        }}
                      />
                    )}
                    <div className="row between" style={{ alignItems: "flex-start" }}>
                      <div>
                        <div className="num" style={{ fontSize: 24, color: "var(--lamp-ink)" }}>
                          {formatInr(l.rent)}
                          <small className="dim" style={{ fontSize: 13 }}>
                            /month
                          </small>
                        </div>
                        <div className="dim sm">
                          {l.title} · {l.loc}, {l.city}
                        </div>
                      </div>
                      {l.mine ? (
                        <span className="ok sm" style={{ fontWeight: 600 }}>
                          Yours
                        </span>
                      ) : l.fit > 0 ? (
                        <CompatibilityRings score={l.fit} width={44} showScore />
                      ) : (
                        <span className="dim sm">{l.ownerName ? `By ${l.ownerName}` : "Room listing"}</span>
                      )}
                    </div>

                    <div className="row-wrap" style={{ marginTop: 12 }}>
                      {l.am.slice(0, 4).map((a) => (
                        <span key={a} className="tag">
                          {a}
                        </span>
                      ))}
                    </div>

                    <div className="row between" style={{ marginTop: 12, flexWrap: "wrap", gap: 8 }}>
                      <VerificationBadge
                        label={l.ver ? "Proof submitted" : "Not independently verified"}
                        tip={
                          l.ver
                            ? "The owner says proof is available, but NestMate has not independently verified it."
                            : "NestMate has not independently verified this listing. Confirm details before paying."
                        }
                        verified={!!l.ver}
                      />
                      <span className="dim sm">from {l.from}</span>
                    </div>

                    {l.mine ? (
                      <p className="ok sm" style={{ marginTop: 8 }}>
                        Live until {l.until}
                      </p>
                    ) : (
                      <p className="fric">{l.fr || "Contact the owner to request a viewing."}</p>
                    )}
                  </article>
                ))}
              </div>
            )}
          </>
        ) : tab === "post" ? (
          <div className="card lg" style={{ maxWidth: 680 }}>
            <h2>Post a room</h2>
            <p className="dim" style={{ marginTop: 4 }}>
              Share a room with seekers. Payment stays between you and the seeker; listings and viewing requests sync through Firestore.
            </p>

            <div className="grid g2" style={{ gap: 14, marginTop: 10 }}>
              <div>
                <label className="f">City</label>
                <select
                  value={form.city}
                  onChange={(e) => {
                    const c = e.target.value;
                    setForm((p) => ({ ...p, city: c, loc: LOCATIONS[c]?.[0] || "" }));
                  }}
                >
                  {ALL_CITIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="f">Area</label>
                <select
                  value={form.loc}
                  onChange={(e) => setForm((p) => ({ ...p, loc: e.target.value }))}
                >
                  {(LOCATIONS[form.city] || []).map((a) => (
                    <option key={a} value={a}>
                      {a}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="f">Monthly rent (₹)</label>
                <input
                  type="number"
                  min={2000}
                  max={10000000}
                  value={form.rent}
                  placeholder="e.g. 8000"
                  onChange={(e) => setForm((p) => ({ ...p, rent: e.target.value }))}
                />
              </div>
              <div>
                <label className="f">Deposit (₹)</label>
                <input
                  type="number"
                  min={0}
                  max={10000000}
                  value={form.dep}
                  placeholder="e.g. 16000"
                  onChange={(e) => setForm((p) => ({ ...p, dep: e.target.value }))}
                />
              </div>
              <div>
                <label className="f">Furnishing</label>
                <select
                  value={form.furn}
                  onChange={(e) => setForm((p) => ({ ...p, furn: e.target.value }))}
                >
                  <option value="Unfurnished">Unfurnished</option>
                  <option value="Semi-furnished">Semi-furnished</option>
                  <option value="Furnished">Furnished</option>
                </select>
              </div>
              <div>
                <label className="f">Available from</label>
                <input
                  type="date"
                  min={today}
                  value={form.from}
                  onChange={(e) => setForm((p) => ({ ...p, from: e.target.value }))}
                />
              </div>
            </div>

            <label className="f">Current flatmates</label>
            <select
              value={form.fm}
              onChange={(e) => setForm((p) => ({ ...p, fm: e.target.value }))}
            >
              {[0, 1, 2, 3].map((n) => (
                <option key={n} value={String(n)}>
                  {n}
                </option>
              ))}
            </select>

            <div className="eyebrow">Amenities</div>
            <div className="row-wrap">
              {AMENITIES.map((a) => (
                <button
                  key={a}
                  type="button"
                  className="chip"
                  aria-pressed={form.am.includes(a)}
                  onClick={() =>
                    setForm((p) => ({
                      ...p,
                      am: p.am.includes(a) ? p.am.filter((x) => x !== a) : [...p.am, a],
                    }))
                  }
                >
                  {a}
                </button>
              ))}
            </div>

            <div className="eyebrow">Photos of the flat (required, 1–5)</div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 10 }}>
              {form.photos.map((src, i) => (
                <div
                  key={i}
                  style={{
                    aspectRatio: "4 / 3",
                    borderRadius: "4px 14px 4px 14px",
                    overflow: "hidden",
                    border: "1px solid var(--line)",
                    position: "relative",
                  }}
                >
                  <img
                    src={src}
                    alt={`Flat photo ${i + 1}`}
                    style={{ width: "100%", height: "100%", objectFit: "cover" }}
                  />
                  <button
                    type="button"
                    className="btn subtle small"
                    style={{ position: "absolute", top: 4, right: 4, minHeight: 30, padding: "0 8px", fontSize: 12 }}
                    onClick={() =>
                      setForm((p) => ({
                        ...p,
                        photos: p.photos.filter((_, idx) => idx !== i),
                      }))
                    }
                  >
                    Remove
                  </button>
                </div>
              ))}
              {form.photos.length < 5 && (
                <label
                  style={{
                    aspectRatio: "4 / 3",
                    borderRadius: "4px 14px 4px 14px",
                    border: "1px dashed var(--lamp)",
                    background: "var(--surface-2)",
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    justifyContent: "center",
                    color: "var(--lamp-ink)",
                    fontWeight: 600,
                    fontSize: 13,
                    cursor: "pointer",
                    position: "relative",
                  }}
                >
                  <span style={{ fontSize: 24 }}>+</span>
                  Add photo
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    onChange={handlePhotos}
                    style={{ position: "absolute", inset: 0, opacity: 0, cursor: "pointer" }}
                  />
                </label>
              )}
            </div>

            <div className="card" style={{ background: "var(--surface-2)", marginTop: 14 }}>
              <b>Safety note</b>
              <p className="dim sm" style={{ marginTop: 4 }}>
                Listings are not independently verified. Agree rent and payment with the owner only after checking the room and documents.
              </p>
            </div>

            <button
              type="button"
              className="btn full"
              style={{ marginTop: 20 }}
              disabled={publishing}
              onClick={() => {
                if (!canPublish) {
                  showToast(`To publish, add ${publishBlockers.join(", ")}.`);
                  return;
                }
                void publishListing();
              }}
            >
              {publishing ? "Publishing…" : canPublish ? "Publish room" : "Complete details to publish"}
            </button>
            {!canPublish && (
              <p className="dim sm" style={{ marginTop: 8 }}>
                To publish, add {publishBlockers.join(", ")}.
              </p>
            )}
          </div>
        ) : (
          <div className="grid g2">
            <section className="card">
              <h2>Requests sent</h2>
              <p className="dim sm" style={{ marginTop: 4 }}>
                Your viewing requests and the owner’s response appear here.
              </p>
              {sentInquiries.length === 0 ? (
                <p className="dim sm" style={{ marginTop: 14 }}>You haven’t requested a viewing yet.</p>
              ) : (
                <div style={{ display: "grid", gap: 12, marginTop: 14 }}>
                  {[...sentInquiries].sort((a, b) => b.createdAt - a.createdAt).map((inquiry) => (
                    <article key={inquiry.id} className="card" style={{ background: "var(--surface-2)" }}>
                      <div className="row between">
                        <b>{inquiry.listingTitle}</b>
                        <span className="tag">{inquiry.status}</span>
                      </div>
                      <p className="dim sm" style={{ marginTop: 6 }}>
                        Owner: {inquiry.ownerName} · Preferred visit: {formatDateLabel(inquiry.preferredVisit)}
                      </p>
                      <p style={{ marginTop: 8 }}>{inquiry.message}</p>
                      {inquiry.ownerResponse && (
                        <p className="ok sm" style={{ marginTop: 8 }}>
                          Owner response: {inquiry.ownerResponse}
                        </p>
                      )}
                      <button
                        type="button"
                        className="btn ghost small"
                        style={{ marginTop: 10 }}
                        onClick={() => setActiveInquiryId(inquiry.id)}
                      >
                        Open conversation
                      </button>
                    </article>
                  ))}
                </div>
              )}
            </section>

            <section className="card">
              <h2>Requests received</h2>
              <p className="dim sm" style={{ marginTop: 4 }}>
                Respond to people who want to view one of your rooms.
              </p>
              {receivedInquiries.length === 0 ? (
                <p className="dim sm" style={{ marginTop: 14 }}>No one has requested a viewing yet.</p>
              ) : (
                <div style={{ display: "grid", gap: 12, marginTop: 14 }}>
                  {[...receivedInquiries].sort((a, b) => b.createdAt - a.createdAt).map((inquiry) => (
                    <article key={inquiry.id} className="card" style={{ background: "var(--surface-2)" }}>
                      <div className="row between">
                        <b>{inquiry.listingTitle}</b>
                        <span className="tag">{inquiry.status}</span>
                      </div>
                      <p className="dim sm" style={{ marginTop: 6 }}>
                        From {inquiry.requesterName} · Preferred visit: {formatDateLabel(inquiry.preferredVisit)}
                      </p>
                      <p style={{ marginTop: 8 }}>{inquiry.message}</p>
                      {inquiry.status === "pending" ? (
                        <>
                          <label className="f" htmlFor={`response-${inquiry.id}`}>Reply to seeker</label>
                          <textarea
                            id={`response-${inquiry.id}`}
                            rows={3}
                            maxLength={1000}
                            value={responseDrafts[inquiry.id] || ""}
                            onChange={(event) => setResponseDrafts((previous) => ({
                              ...previous,
                              [inquiry.id]: event.target.value,
                            }))}
                            placeholder="Suggest a time or explain why this date won’t work."
                          />
                          <div className="row-wrap" style={{ marginTop: 8 }}>
                            <button
                              type="button"
                              className="btn small"
                              disabled={updatingInquiryId === inquiry.id}
                              onClick={() => void respondToInquiry(inquiry, "accepted")}
                            >
                              Accept viewing
                            </button>
                            <button
                              type="button"
                              className="btn ghost small"
                              disabled={updatingInquiryId === inquiry.id}
                              onClick={() => void respondToInquiry(inquiry, "declined")}
                            >
                              Decline
                            </button>
                          </div>
                        </>
                      ) : (
                        <p className="ok sm" style={{ marginTop: 8 }}>
                          Your response: {inquiry.ownerResponse}
                        </p>
                      )}
                      <button
                        type="button"
                        className="btn ghost small"
                        style={{ marginTop: 10 }}
                        onClick={() => setActiveInquiryId(inquiry.id)}
                      >
                        Open conversation
                      </button>
                    </article>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}
      </div>

      {activeInquiry && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          onClick={(event) => {
            if (event.target === event.currentTarget) {
              setActiveInquiryId(null);
              setReplyDraft("");
            }
          }}
        >
          <div className="modal-panel">
            <div className="row between">
              <div>
                <h2>Room conversation</h2>
                <p className="dim sm" style={{ marginTop: 4 }}>
                  {activeInquiry.listingTitle} · {activeInquiry.status}
                </p>
              </div>
              <button
                type="button"
                className="btn ghost small"
                onClick={() => {
                  setActiveInquiryId(null);
                  setReplyDraft("");
                }}
              >
                Close
              </button>
            </div>
            <div
              aria-live="polite"
              style={{
                display: "grid",
                gap: 10,
                maxHeight: 320,
                overflowY: "auto",
                marginTop: 16,
                padding: 4,
              }}
            >
              {displayedInquiryMessages.map((message) => {
                const isMine = message.senderUid === user?.uid;
                const senderName = isMine
                  ? "You"
                  : message.senderUid === activeInquiry.ownerUid
                    ? activeInquiry.ownerName
                    : activeInquiry.requesterName;
                return (
                  <div
                    key={message.id}
                    style={{
                      justifySelf: isMine ? "end" : "start",
                      maxWidth: "90%",
                      padding: 12,
                      borderRadius: 12,
                      background: isMine ? "var(--surface-2)" : "var(--surface)",
                      border: "1px solid var(--line)",
                    }}
                  >
                    <b className="sm">{senderName}</b>
                    <p style={{ marginTop: 4, whiteSpace: "pre-wrap" }}>{message.text}</p>
                  </div>
                );
              })}
            </div>
            <label className="f" htmlFor="inquiry-reply">Message</label>
            <textarea
              id="inquiry-reply"
              rows={3}
              maxLength={1000}
              value={replyDraft}
              onChange={(event) => setReplyDraft(event.target.value)}
              placeholder="Coordinate a viewing time with the owner or seeker."
            />
            <button
              type="button"
              className="btn full"
              style={{ marginTop: 10 }}
              disabled={sendingReply || !replyDraft.trim()}
              onClick={() => void sendInquiryReply()}
            >
              {sendingReply ? "Sending…" : "Send message"}
            </button>
          </div>
        </div>
      )}

      {/* Listing Detail Modal */}
      {detailListing && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setDetailListing(null);
              setConfirmDeleteListingId(null);
            }
          }}
        >
          <div className="modal-panel">
            <div className="row between">
              <div>
                <h2>{detailListing.title}</h2>
                <div className="dim sm">
                  {detailListing.loc}, {detailListing.city}
                </div>
              </div>
              {!detailListing.mine && detailListing.fit > 0 && (
                <CompatibilityRings score={detailListing.fit} width={48} showScore />
              )}
            </div>

            {detailListing.photos && detailListing.photos.length > 0 && (
              <div style={{ display: "flex", gap: 8, overflowX: "auto", marginTop: 14 }}>
                {detailListing.photos.map((src, idx) => (
                  <img
                    key={idx}
                    src={src}
                    alt={`Flat photo ${idx + 1}`}
                    style={{ height: 150, borderRadius: 8, flex: "none" }}
                  />
                ))}
              </div>
            )}

            <div style={{ margin: "12px 0" }}>
              <VerificationBadge
                label={detailListing.ver ? "Proof submitted" : "Not independently verified"}
                tip={
                  detailListing.ver
                    ? "The owner says proof is available, but NestMate has not independently verified it."
                    : "NestMate has not independently verified this listing. Confirm details before paying."
                }
                verified={!!detailListing.ver}
              />
            </div>

            <div className="kv">
              <span className="dim">Rent</span>
              <b>{formatInr(detailListing.rent)} / month</b>
            </div>
            <div className="kv">
              <span className="dim">Deposit</span>
              <b>{detailListing.dep ? formatInr(detailListing.dep) : "Not set"}</b>
            </div>
            <div className="kv">
              <span className="dim">Furnishing</span>
              <b>{detailListing.furn}</b>
            </div>
            <div className="kv">
              <span className="dim">Available from</span>
              <b>{detailListing.from}</b>
            </div>
            <div className="kv">
              <span className="dim">Current flatmates</span>
              <b>{detailListing.fm}</b>
            </div>

            <div className="eyebrow">Amenities</div>
            <div className="row-wrap">
              {detailListing.am.length ? (
                detailListing.am.map((a) => (
                  <span key={a} className="tag">
                    {a}
                  </span>
                ))
              ) : (
                <span className="dim sm">None listed</span>
              )}
            </div>

            {detailListing.ownerUid === user?.uid && (
              <div style={{ marginTop: 16 }}>
                {confirmDeleteListingId === detailListing.id ? (
                  <div className="card" style={{ background: "var(--surface-2)" }}>
                    <b>Delete this room listing?</b>
                    <p className="dim sm" style={{ marginTop: 4 }}>
                      It will be removed from Browse. Existing viewing conversations will remain available.
                    </p>
                    <div className="row-wrap" style={{ marginTop: 10 }}>
                      <button
                        type="button"
                        className="btn ghost small"
                        disabled={deletingListingId === detailListing.id}
                        onClick={() => setConfirmDeleteListingId(null)}
                      >
                        Keep listing
                      </button>
                      <button
                        type="button"
                        className="btn small"
                        disabled={deletingListingId === detailListing.id}
                        onClick={() => void deleteListing(detailListing)}
                      >
                        {deletingListingId === detailListing.id ? "Deleting…" : "Delete permanently"}
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    className="btn ghost small"
                    onClick={() => setConfirmDeleteListingId(detailListing.id)}
                  >
                    Delete room listing
                  </button>
                )}
              </div>
            )}

            {!detailListing.mine && detailListing.fit > 0 && (
              <>
                <div className="eyebrow">Your fit with the poster</div>
                <p className="ok">{detailListing.fit}/100 on lifestyle, from your profile.</p>
                <p className="fric">{detailListing.fr}</p>
              </>
            )}
            {!detailListing.mine && detailListing.fit === 0 && detailListing.ownerName && (
              <p className="dim sm" style={{ marginTop: 12 }}>
                Posted by {detailListing.ownerName}
              </p>
            )}

            {!detailListing.mine && detailListing.ownerUid && (
              <div className="card" style={{ background: "var(--surface-2)", marginTop: 16 }}>
                <h3>Request a viewing</h3>
                {sentInquiries.some((inquiry) => inquiry.listingId === detailListing.id) ? (
                  <p className="dim sm" style={{ marginTop: 8 }}>
                    You’ve already contacted this owner. Check Viewing requests for updates.
                  </p>
                ) : (
                  <>
                    <p className="dim sm" style={{ marginTop: 4 }}>
                      Your message and preferred date will be shared with {detailListing.ownerName || "the room owner"}.
                    </p>
                    <label className="f" htmlFor="viewing-date">Preferred viewing date</label>
                    <input
                      id="viewing-date"
                      type="date"
                      min={today}
                      value={preferredVisit}
                      onChange={(event) => setPreferredVisit(event.target.value)}
                    />
                    <label className="f" htmlFor="viewing-message">Message to owner</label>
                    <textarea
                      id="viewing-message"
                      rows={4}
                      maxLength={1000}
                      value={inquiryMessage}
                      onChange={(event) => setInquiryMessage(event.target.value)}
                      placeholder="Introduce yourself and ask about viewing the room."
                    />
                    <button
                      type="button"
                      className="btn full"
                      style={{ marginTop: 12 }}
                      disabled={sendingInquiry || !db || !user}
                      onClick={() => void sendViewingRequest()}
                    >
                      {sendingInquiry ? "Sending…" : "Send viewing request"}
                    </button>
                    {!db && (
                      <p className="dim sm" style={{ marginTop: 8 }}>
                        Viewing requests need Firestore enabled for this project.
                      </p>
                    )}
                  </>
                )}
              </div>
            )}
            {!detailListing.mine && !detailListing.ownerUid && (
              <p className="dim sm" style={{ marginTop: 14 }}>
                This is a sample room. Contact and viewing requests are available on live owner listings.
              </p>
            )}

            <div className="row" style={{ gap: 10, marginTop: 20 }}>
              <button
                type="button"
                className="btn ghost"
                onClick={() => setDetailListing(null)}
              >
                Back
              </button>
              <button type="button" className="btn" style={{ flex: 1 }} onClick={() => setDetailListing(null)}>
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* NestMate Plus Modal */}
      {plusModalOpen && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setPlusModalOpen(false);
          }}
        >
          <div className="modal-panel">
            <h2>NestMate Plus</h2>
            <p className="dim" style={{ marginTop: 4 }}>
              ₹149 per month. Cancel anytime.
            </p>
            <ul style={{ paddingLeft: 20, margin: "14px 0" }}>
              <li>Unlimited matches</li>
              <li>See who liked you</li>
              <li>Advanced filters</li>
              <li>Priority in the feed</li>
            </ul>
            <p className="dim sm">No ads in your match feed. We never sell your data.</p>
            <button
              type="button"
              className="btn full"
              style={{ marginTop: 18 }}
              onClick={() => {
                setPlusModalOpen(false);
                openCheckout("NestMate Plus, 1 month", 149, activatePlus);
              }}
            >
              Continue with UPI
            </button>
            <button
              type="button"
              className="btn ghost full"
              style={{ marginTop: 8 }}
              onClick={() => setPlusModalOpen(false)}
            >
              Maybe later
            </button>
          </div>
        </div>
      )}

      {/* UPI Demo Checkout Modal */}
      {checkout && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setCheckout(null);
          }}
        >
          <div className="modal-panel">
            {payStep === "form" && (
              <>
                <h2>Razorpay (demo)</h2>
                <p className="dim" style={{ marginTop: 4 }}>
                  {checkout.item} ·{" "}
                  <b className="num" style={{ color: "var(--lamp-ink)" }}>
                    ₹{checkout.amount}
                  </b>
                </p>
                <label className="f" htmlFor="upi-input">
                  UPI ID
                </label>
                <input
                  id="upi-input"
                  type="text"
                  placeholder="name@upi"
                  value={upiId}
                  onChange={(e) => setUpiId(e.target.value)}
                />
                <p className="dim sm" style={{ marginTop: 8 }}>
                  Demo only. No real payment is made and nothing is charged.
                </p>
                {upiErr && <p className="bad sm">{upiErr}</p>}
                <button
                  type="button"
                  className="btn full"
                  style={{ marginTop: 16 }}
                  onClick={submitUpi}
                >
                  Pay ₹{checkout.amount}
                </button>
                <button
                  type="button"
                  className="btn ghost full"
                  style={{ marginTop: 8 }}
                  onClick={() => setCheckout(null)}
                >
                  Cancel
                </button>
              </>
            )}

            {payStep === "processing" && (
              <>
                <h2>Processing…</h2>
                <p className="dim" style={{ marginTop: 6 }}>
                  Approve the request in your UPI app. (Demo: automatic.)
                </p>
              </>
            )}

            {payStep === "done" && (
              <>
                <h2 className="ok">Payment successful</h2>
                <p className="dim" style={{ marginTop: 8 }}>
                  Demo payment id: <span className="num">{payTxnId}</span>
                  <br />
                  No real money moved.
                </p>
                <button
                  type="button"
                  className="btn full"
                  style={{ marginTop: 16 }}
                  onClick={() => {
                    const cb = checkout.onSuccess;
                    setCheckout(null);
                    cb();
                  }}
                >
                  Done
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </main>
  );
}

export default function ListingsPage() {
  return (
    <Suspense fallback={<main className="page-shell"><div className="wrap"><p className="dim">Loading listings…</p></div></main>}>
      <ListingsContent />
    </Suspense>
  );
}
