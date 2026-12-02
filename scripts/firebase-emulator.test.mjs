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
  collection,
  connectFirestoreEmulator,
  doc,
  getDoc,
  getDocs,
  getFirestore,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  setDoc,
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
  await assert.rejects(
    setDoc(doc(outsider.db, "chats", chatId, "messages", "spoofed"), {
      who: "me",
      senderUid: uidA,
      text: "Not from this account",
      ts: Date.now(),
    })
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
    const snapshot = await transaction.get(chatRef);
    const chat = snapshot.data();
    transaction.update(chatRef, { stepVotes: [uidA] });
  });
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
