"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import CompatibilityRings from "@/components/ui/CompatibilityRings";
import VerificationBadge from "@/components/ui/VerificationBadge";
import {
  ALL_CITIES,
  AMENITIES,
  compressImageFile,
  formatInr,
  LOCATIONS,
  type RoomListing,
} from "@/lib/nestmate-data";
import { useNestMate } from "@/lib/store";

const LISTING_PLANS = [
  { price: 199, name: "Basic", desc: "Verified badge, 30 days" },
  { price: 349, name: "Boost", desc: "Badge, 30 days, top of feed for 7 days" },
  { price: 499, name: "Premium", desc: "Badge, 30 days, featured and priority" },
];

function formatDateLabel(d: string) {
  if (!d) return "";
  const dt = new Date(d);
  if (Number.isNaN(dt.getTime())) return d;
  return dt.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}

function ListingsContent() {
  const searchParams = useSearchParams();
  const initialCity = searchParams.get("city");

  const { state, addListing, activatePlus, showToast } = useNestMate();
  const [tab, setTab] = useState<"browse" | "post">("browse");
  const [cityFilter, setCityFilter] = useState<string>(
    initialCity && ALL_CITIES.includes(initialCity) ? initialCity : "All"
  );
  const [detailListing, setDetailListing] = useState<RoomListing | null>(null);
  const [plusModalOpen, setPlusModalOpen] = useState(false);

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
    ph: false,
    pr: false,
    plan: 199,
  });

  useEffect(() => {
    if (initialCity && ALL_CITIES.includes(initialCity)) {
      setCityFilter(initialCity);
    }
  }, [initialCity]);

  const visibleListings = state.listings.filter(
    (l) => cityFilter === "All" || l.city === cityFilter
  );

  const canPublish =
    Number(form.rent) >= 2000 &&
    !!form.loc &&
    !!form.from &&
    form.photos.length > 0 &&
    form.ph &&
    form.pr;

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

  const publishListing = () => {
    const untilDate = new Date();
    untilDate.setDate(untilDate.getDate() + 30);
    const fmNum = Number(form.fm);
    const newListing: RoomListing = {
      id: "y" + Date.now(),
      city: form.city,
      loc: form.loc,
      title: `Room · ${fmNum} flatmate${fmNum === 1 ? "" : "s"}`,
      rent: Number(form.rent),
      dep: Number(form.dep) || 0,
      furn: form.furn,
      am: form.am,
      from: formatDateLabel(form.from),
      fm: `${form.fm} current`,
      fit: 0,
      fr: "",
      ver: 1,
      mine: true,
      photos: form.photos,
      until: formatDateLabel(untilDate.toISOString()),
    };
    addListing(newListing);
    setCityFilter(form.city);
    setTab("browse");
    setForm((prev) => ({
      ...prev,
      rent: "",
      dep: "",
      am: [],
      photos: [],
      from: "",
      ph: false,
      pr: false,
    }));
  };

  const handlePhotos = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []).slice(0, 5 - form.photos.length);
    if (!files.length) return;
    try {
      const urls = await Promise.all(files.map((f) => compressImageFile(f, 800)));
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
              Verified rooms with your lifestyle compatibility score built in.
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
            {visibleListings.length === 0 ? (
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
                      ) : (
                        <CompatibilityRings score={l.fit} width={44} showScore />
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
                        label={l.ver ? "Verified listing" : "Not verified yet"}
                        tip={
                          l.ver
                            ? "Geotagged photos and owner or tenant proof were checked."
                            : "The poster hasn’t added geotagged photos and proof yet. Be extra careful."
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
                      <p className="fric">{l.fr}</p>
                    )}
                  </article>
                ))}
              </div>
            )}
          </>
        ) : (
          <div className="card lg" style={{ maxWidth: 680 }}>
            <h2>Post a room</h2>
            <p className="dim" style={{ marginTop: 4 }}>
              Verified listings show their fit with each seeker. You pay once per listing, no subscription.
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
                  value={form.rent}
                  placeholder="e.g. 8000"
                  onChange={(e) => setForm((p) => ({ ...p, rent: e.target.value }))}
                />
              </div>
              <div>
                <label className="f">Deposit (₹)</label>
                <input
                  type="number"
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

            <div className="eyebrow">Verification (demo)</div>
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              <div className="card" style={{ background: "var(--surface-2)", padding: 14 }}>
                <div className="row between">
                  <span>Geotagged photo of the flat</span>
                  <button
                    type="button"
                    className="btn ghost small"
                    disabled={form.ph}
                    onClick={() => setForm((p) => ({ ...p, ph: true }))}
                  >
                    {form.ph ? "Added ✓" : "Add"}
                  </button>
                </div>
              </div>
              <div className="card" style={{ background: "var(--surface-2)", padding: 14 }}>
                <div className="row between">
                  <span>Owner or tenant proof</span>
                  <button
                    type="button"
                    className="btn ghost small"
                    disabled={form.pr}
                    onClick={() => setForm((p) => ({ ...p, pr: true }))}
                  >
                    {form.pr ? "Added ✓" : "Add"}
                  </button>
                </div>
              </div>
            </div>

            <div className="eyebrow">Choose a plan</div>
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {LISTING_PLANS.map((pl) => (
                <button
                  key={pl.price}
                  type="button"
                  className="chip col"
                  aria-pressed={form.plan === pl.price}
                  onClick={() => setForm((p) => ({ ...p, plan: pl.price }))}
                >
                  <b>
                    {pl.name} · ₹{pl.price}
                  </b>
                  <div className="dim sm">{pl.desc}</div>
                </button>
              ))}
            </div>

            <button
              type="button"
              className="btn full"
              style={{ marginTop: 20 }}
              disabled={!canPublish}
              onClick={() =>
                openCheckout(
                  `Verified listing, ${LISTING_PLANS.find((p) => p.price === form.plan)?.name}`,
                  form.plan,
                  publishListing
                )
              }
            >
              Pay ₹{form.plan} with UPI
            </button>
            {!canPublish && (
              <p className="dim sm" style={{ marginTop: 8 }}>
                Add rent (₹2,000+), a date, at least one flat photo and both proofs to continue.
              </p>
            )}
          </div>
        )}
      </div>

      {/* Listing Detail Modal */}
      {detailListing && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setDetailListing(null);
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
              {!detailListing.mine && (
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
                label={detailListing.ver ? "Verified listing" : "Not verified yet"}
                tip={
                  detailListing.ver
                    ? "Geotagged photos and owner or tenant proof were checked."
                    : "The poster hasn’t added geotagged photos and proof yet."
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

            {!detailListing.mine && (
              <>
                <div className="eyebrow">Your fit with the poster</div>
                <p className="ok">{detailListing.fit}/100 on lifestyle, from your profile.</p>
                <p className="fric">{detailListing.fr}</p>
              </>
            )}

            <div className="row" style={{ gap: 10, marginTop: 20 }}>
              <button
                type="button"
                className="btn ghost"
                onClick={() => setDetailListing(null)}
              >
                Back
              </button>
              <button
                type="button"
                className="btn"
                style={{ flex: 1 }}
                onClick={() => {
                  const isMine = detailListing.mine;
                  setDetailListing(null);
                  if (!isMine) showToast("Liked room. If they like you back, a chat opens.");
                }}
              >
                {detailListing.mine ? "Close" : "Like this room"}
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
