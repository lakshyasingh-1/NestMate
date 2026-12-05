import assert from "node:assert/strict";
import { after, test } from "node:test";
import { deleteApp, initializeApp } from "firebase/app";
import {
  connectAuthEmulator,
  createUserWithEmailAndPassword,
  getAuth,
  signInWithEmailAndPassword,
  signOut,
} from "firebase/auth";
import {
  collectionGroup,
  collection,
  connectFirestoreEmulator,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  getFirestore,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from "firebase/firestore";

const projectId = "demo-nestmate";
const clients = [];

function createClient(name) {
  const app = initializeApp(
    {
      apiKey: "demo-api-key",
      authDomain: `${projectId}.firebaseapp.com`,
      projectId,
      appId: `demo-${name}`,
    },
    name
  );
  const auth = getAuth(app);
  const db = getFirestore(app);
  connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
  connectFirestoreEmulator(db, "127.0.0.1", 8080);
  const client = { app, auth, db };
  clients.push(client);
  return client;
}

function profile(uid, name) {
  return {
    id: `user-${uid}`,
    uid,
    isRealUser: true,
    name,
    age: 25,
    city: "Bengaluru",
    locs: ["Koramangala"],
    job: "Designer",
    b: [12000, 22000],
    bio: "",
    photo: "",
    db: [],
    hidden: false,
    updatedAt: Date.now(),
  };
}

function chatData(uidA, uidB) {
  const participants = [uidA, uidB].sort();
  const info = Object.fromEntries(
    participants.map((uid, index) => [
      uid,
      { name: `Member ${index + 1}`, age: 25, city: "Bengaluru", loc: "Central" },
    ])
  );
  return {
    participants,
    participantInfo: info,
    score: 85,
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
    lastMessage: "You matched.",
  };
}

function waitForMessage(db, chatId, messageId) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      unsubscribe();
      reject(new Error("Timed out waiting for the real-time message snapshot."));
    }, 10000);
    const messages = query(
      collection(db, "chats", chatId, "messages"),
      orderBy("ts", "asc")
    );
    const unsubscribe = onSnapshot(
      messages,
      (snapshot) => {
        const found = snapshot.docs.find((message) => message.id === messageId);
        if (found) {
          clearTimeout(timer);
          unsubscribe();
          resolve(found.data());
        }
      },
      (error) => {
        clearTimeout(timer);
        unsubscribe();
        reject(error);
      }
    );
  });
}

after(async () => {
  await Promise.all(clients.map(({ app }) => deleteApp(app)));
});

test("isolates accounts and persists mutual-match chats between two users", async () => {
  const a = createClient("member-a");
  const b = createClient("member-b");
  const outsider = createClient("outsider");
  const credentialA = await createUserWithEmailAndPassword(
    a.auth,
    "member-a@example.test",
    "NestMate-test-Password1"
  );
  const credentialB = await createUserWithEmailAndPassword(
    b.auth,
    "member-b@example.test",
    "NestMate-test-Password1"
  );
  const credentialOutsider = await createUserWithEmailAndPassword(
    outsider.auth,
    "outsider@example.test",
    "NestMate-test-Password1"
  );
  const uidA = credentialA.user.uid;
  const uidB = credentialB.user.uid;
  const uidOutsider = credentialOutsider.user.uid;

  await setDoc(doc(a.db, "users", uidA), { privateNotes: "account-a-only" });
  await setDoc(doc(a.db, "public_profiles", uidA), profile(uidA, "Member A"));
  await assert.rejects(getDoc(doc(b.db, "users", uidA)));
  assert.equal((await getDoc(doc(b.db, "public_profiles", uidA))).data().name, "Member A");
  await assert.rejects(
    setDoc(doc(a.db, "public_profiles", uidA), {
      ...profile(uidA, "Member A"),
      email: "private@example.test",
    })
  );

  const likeA = {
    fromUid: uidA,
    toUid: uidB,
    kind: "like",
    ts: Date.now(),
  };
  const likeB = {
    fromUid: uidB,
    toUid: uidA,
    kind: "like",
    ts: Date.now(),
  };
  await setDoc(doc(a.db, "likes", `${uidA}__${uidB}`), likeA);
  const chatId = [uidA, uidB].sort().join("__");
  const chatRef = doc(a.db, "chats", chatId);
  const matchMessageRef = doc(a.db, "chats", chatId, "messages", "system-match");
  await assert.rejects(
    runTransaction(a.db, async (transaction) => {
      assert.equal((await transaction.get(chatRef)).exists(), false);
      transaction.set(chatRef, chatData(uidA, uidB));
    })
  );

  await setDoc(doc(b.db, "likes", `${uidB}__${uidA}`), likeB);
  const incomingLikes = await getDocs(
    query(collection(a.db, "likes"), where("toUid", "==", uidA))
  );
  assert.equal(incomingLikes.size, 1);
  await runTransaction(a.db, async (transaction) => {
    const existing = await transaction.get(chatRef);
    if (existing.exists()) return;
    transaction.set(chatRef, chatData(uidA, uidB));
    transaction.set(matchMessageRef, {
      who: "sys",
      senderUid: uidA,
      text: "You matched.",
      ts: Date.now(),
    });
  });

  const otherChats = await getDocs(
    query(collection(b.db, "chats"), where("participants", "array-contains", uidB))
  );
  assert.equal(otherChats.size, 1);
  await runTransaction(a.db, async (transaction) => {
    assert.equal((await transaction.get(chatRef)).exists(), true);
  });
  await assert.rejects(getDoc(doc(outsider.db, "chats", chatId)));
  await assert.rejects(
    getDocs(query(collection(outsider.db, "chats"), where("participants", "array-contains", uidA)))
  );

  const messageId = "message-from-a";
  const incomingMessage = waitForMessage(b.db, chatId, messageId);
  const batch = writeBatch(a.db);
  batch.set(doc(a.db, "chats", chatId, "messages", messageId), {
    who: "me",
    senderUid: uidA,
    text: "Hello from account A",
    ts: Date.now(),
  });
  batch.update(chatRef, { lastMessage: "Hello from account A" });
  await batch.commit();
  assert.equal((await incomingMessage).text, "Hello from account A");
  const ownedMessageRef = doc(a.db, "chats", chatId, "messages", messageId);
  await updateDoc(ownedMessageRef, { text: "Edited by account A" });
  assert.equal((await getDoc(ownedMessageRef)).data().text, "Edited by account A");
  await updateDoc(ownedMessageRef, { text: "x".repeat(500) });
  assert.equal((await getDoc(ownedMessageRef)).data().text.length, 500);
  await assert.rejects(updateDoc(ownedMessageRef, { text: "x".repeat(501) }));
  await assert.rejects(
    updateDoc(doc(b.db, "chats", chatId, "messages", messageId), {
      text: "Edited by account B",
    })
  );
  await assert.rejects(
    deleteDoc(doc(b.db, "chats", chatId, "messages", messageId))
  );
  const deletableMessageRef = doc(a.db, "chats", chatId, "messages", "delete-owned-message");
  await setDoc(deletableMessageRef, {
    who: "me",
    senderUid: uidA,
    text: "Delete this message",
    ts: Date.now(),
  });
  await assert.rejects(
    deleteDoc(doc(b.db, "chats", chatId, "messages", "delete-owned-message"))
  );
  await deleteDoc(deletableMessageRef);
  assert.equal((await getDoc(deletableMessageRef)).exists(), false);
  await assert.rejects(
    setDoc(doc(outsider.db, "chats", chatId, "messages", "spoofed"), {
      who: "me",
      senderUid: uidA,
      text: "Not from this account",
      ts: Date.now(),
    })
  );

  const blockRef = doc(a.db, "users", uidA, "blockedUsers", uidB);
  await setDoc(blockRef, {
    blockerUid: uidA,
    blockedUid: uidB,
    createdAt: Date.now(),
  });
  assert.equal((await getDoc(blockRef)).exists(), true);
  assert.equal(
    (await getDocs(collection(a.db, "users", uidA, "blockedUsers"))).size,
    1
  );
  assert.equal(
    (await getDocs(query(
      collectionGroup(b.db, "blockedUsers"),
      where("blockedUid", "==", uidB)
    ))).size,
    1
  );
  await assert.rejects(
    setDoc(doc(outsider.db, "users", uidA, "blockedUsers", uidB), {
      blockerUid: uidA,
      blockedUid: uidB,
      createdAt: Date.now(),
    })
  );
  await assert.rejects(deleteDoc(doc(b.db, "users", uidA, "blockedUsers", uidB)));

  const blockedMessageBatch = writeBatch(b.db);
  blockedMessageBatch.set(doc(b.db, "chats", chatId, "messages", "blocked-message"), {
    who: "me",
    senderUid: uidB,
    text: "This must be rejected while blocked",
    ts: Date.now(),
  });
  blockedMessageBatch.update(doc(b.db, "chats", chatId), {
    lastMessage: "This must be rejected while blocked",
  });
  await assert.rejects(blockedMessageBatch.commit());

  await deleteDoc(blockRef);
  assert.equal((await getDoc(blockRef)).exists(), false);
  assert.equal(
    (await getDocs(collection(a.db, "users", uidA, "blockedUsers"))).size,
    0
  );
  const unblockedMessageBatch = writeBatch(b.db);
  unblockedMessageBatch.set(doc(b.db, "chats", chatId, "messages", "unblocked-message"), {
    who: "me",
    senderUid: uidB,
    text: "Messaging works after unblock",
    ts: Date.now(),
  });
  unblockedMessageBatch.update(doc(b.db, "chats", chatId), {
    lastMessage: "Messaging works after unblock",
  });
  await unblockedMessageBatch.commit();
  assert.equal(
    (await getDoc(doc(b.db, "chats", chatId, "messages", "unblocked-message"))).data().text,
    "Messaging works after unblock"
  );

  await runTransaction(b.db, async (transaction) => {
    const snapshot = await transaction.get(doc(b.db, "chats", chatId));
    const chat = snapshot.data();
    transaction.update(doc(b.db, "chats", chatId), {
      step: chat.step + 1,
      stepVotes: [],
      lastMessage: "Both members agreed.",
    });
  }).then(
    () => assert.fail("A user must not advance the ladder without the other member's vote."),
    () => {}
  );

  await runTransaction(a.db, async (transaction) => {
    await transaction.get(chatRef);
    const requestText = "Member 1 requested to unlock Video call.";
    transaction.update(chatRef, { stepVotes: [uidA], lastMessage: requestText });
    transaction.set(doc(a.db, "chats", chatId, "messages", "ladder-request"), {
      who: "sys",
      senderUid: uidA,
      text: requestText,
      ts: Date.now(),
    });
  });
  const incomingRequest = await getDoc(
    doc(b.db, "chats", chatId, "messages", "ladder-request")
  );
  assert.equal(incomingRequest.data().text, "Member 1 requested to unlock Video call.");
  assert.equal((await getDoc(doc(b.db, "chats", chatId))).data().stepVotes[0], uidA);
  await runTransaction(b.db, async (transaction) => {
    const snapshot = await transaction.get(doc(b.db, "chats", chatId));
    const chat = snapshot.data();
    transaction.update(doc(b.db, "chats", chatId), {
      step: chat.step + 1,
      stepVotes: [],
      lastMessage: "Both members agreed.",
    });
  });

  await signOut(a.auth);
  const aReloaded = createClient("member-a-reloaded");
  await signInWithEmailAndPassword(
    aReloaded.auth,
    "member-a@example.test",
    "NestMate-test-Password1"
  );
  const persistedChat = await getDoc(doc(aReloaded.db, "chats", chatId));
  assert.equal(persistedChat.data().step, 1);
  const persistedMessages = await getDocs(
    collection(aReloaded.db, "chats", chatId, "messages")
  );
  assert.equal(
    persistedMessages.docs.some((message) => message.id === messageId),
    true
  );
});

test("shares owner listings and isolates viewing requests to the owner and requester", async () => {
  const owner = createClient("listing-owner");
  const seeker = createClient("listing-seeker");
  const outsider = createClient("listing-outsider");
  const ownerUser = await createUserWithEmailAndPassword(
    owner.auth,
    "listing-owner@example.test",
    "NestMate-test-Password1"
  );
  const seekerUser = await createUserWithEmailAndPassword(
    seeker.auth,
    "listing-seeker@example.test",
    "NestMate-test-Password1"
  );
  const outsiderUser = await createUserWithEmailAndPassword(
    outsider.auth,
    "listing-outsider@example.test",
    "NestMate-test-Password1"
  );

  const listingId = "shared-room-1";
  await setDoc(doc(owner.db, "listings", listingId), {
    id: listingId,
    ownerUid: ownerUser.user.uid,
    ownerName: "Room Owner",
    createdAt: Date.now(),
    city: "Bengaluru",
    loc: "Koramangala",
    title: "Room · 1 flatmate",
    rent: 12000,
    dep: 24000,
    furn: "Semi-furnished",
    am: ["Wi-Fi"],
    from: "1 Aug 2026",
    fm: "1 current",
    ver: 0,
    photos: ["data:image/jpeg;base64,room-photo"],
    until: "31 Aug 2026",
  });
  assert.equal((await getDoc(doc(seeker.db, "listings", listingId))).data().ownerName, "Room Owner");
  await assert.rejects(
    setDoc(doc(seeker.db, "listings", listingId), {
      id: listingId,
      ownerUid: seekerUser.user.uid,
      ownerName: "Not the owner",
    })
  );

  const inquiryId = `${listingId}__${seekerUser.user.uid}`;
  const inquiryRef = doc(seeker.db, "listing_inquiries", inquiryId);
  await setDoc(inquiryRef, {
    listingId,
    listingTitle: "Room · 1 flatmate",
    ownerUid: ownerUser.user.uid,
    ownerName: "Room Owner",
    requesterUid: seekerUser.user.uid,
    requesterName: "Room Seeker",
    message: "I work nearby and would like to see the room.",
    preferredVisit: "2026-08-03",
    status: "pending",
    ownerResponse: "",
    createdAt: Date.now(),
    updatedAt: Date.now(),
  });

  const messageRef = doc(
    seeker.db,
    "listing_inquiries",
    inquiryId,
    "messages",
    "seeker-message"
  );
  await setDoc(messageRef, {
    senderUid: seekerUser.user.uid,
    recipientUid: ownerUser.user.uid,
    text: "Could you share the nearest metro station?",
    createdAt: Date.now(),
  });
  assert.equal((await getDoc(doc(
    owner.db,
    "listing_inquiries",
    inquiryId,
    "messages",
    "seeker-message"
  ))).data().text, "Could you share the nearest metro station?");
  await assert.rejects(getDoc(doc(
    outsider.db,
    "listing_inquiries",
    inquiryId,
    "messages",
    "seeker-message"
  )));

  const blockRef = doc(
    owner.db,
    "users",
    ownerUser.user.uid,
    "blockedUsers",
    seekerUser.user.uid
  );
  await setDoc(blockRef, {
    blockerUid: ownerUser.user.uid,
    blockedUid: seekerUser.user.uid,
    createdAt: Date.now(),
  });
  await assert.rejects(
    setDoc(doc(seeker.db, "listing_inquiries", inquiryId, "messages", "blocked-message"), {
      senderUid: seekerUser.user.uid,
      recipientUid: ownerUser.user.uid,
      text: "This must be rejected while blocked",
      createdAt: Date.now(),
    })
  );
  await assert.rejects(
    updateDoc(doc(owner.db, "listing_inquiries", inquiryId), {
      status: "declined",
      ownerResponse: "This must be rejected while blocked.",
      updatedAt: Date.now(),
    })
  );
  await deleteDoc(blockRef);

  const received = await getDocs(
    query(collection(owner.db, "listing_inquiries"), where("ownerUid", "==", ownerUser.user.uid))
  );
  assert.equal(received.size, 1);
  await assert.rejects(getDoc(doc(outsider.db, "listing_inquiries", inquiryId)));
  await assert.rejects(
    updateDoc(inquiryRef, {
      status: "accepted",
      ownerResponse: "Come at 5 PM.",
      updatedAt: Date.now(),
    })
  );
  await assert.rejects(
    setDoc(doc(seeker.db, "listing_inquiries", inquiryId), {
      listingId,
      listingTitle: "Room · 1 flatmate",
      ownerUid: outsiderUser.user.uid,
      ownerName: "Other owner",
      requesterUid: seekerUser.user.uid,
      requesterName: "Room Seeker",
      message: "I work nearby and would like to see the room.",
      preferredVisit: "2026-08-03",
      status: "pending",
      ownerResponse: "",
      createdAt: Date.now(),
      updatedAt: Date.now(),
    })
  );

  await updateDoc(doc(owner.db, "listing_inquiries", inquiryId), {
    status: "accepted",
    ownerResponse: "Come at 5 PM.",
    updatedAt: Date.now(),
  });
  assert.equal((await getDoc(inquiryRef)).data().status, "accepted");
  await assert.rejects(
    updateDoc(doc(owner.db, "listing_inquiries", inquiryId), {
      status: "declined",
      ownerResponse: "Changed after accepting.",
      updatedAt: Date.now(),
    })
  );
  await assert.rejects(deleteDoc(doc(seeker.db, "listings", listingId)));
  await deleteDoc(doc(owner.db, "listings", listingId));
  assert.equal((await getDoc(doc(seeker.db, "listings", listingId))).exists(), false);
});
