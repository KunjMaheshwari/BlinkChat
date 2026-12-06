import { readFileSync } from "node:fs";
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
} from "@firebase/rules-unit-testing";
import {
  doc,
  getDoc,
  setDoc,
  updateDoc,
  Timestamp,
} from "firebase/firestore";
import { ref, uploadBytes, getBytes } from "firebase/storage";
import { afterAll, beforeAll, beforeEach, describe, it } from "vitest";

const projectId = "demo-blinkchat";
let testEnv;

beforeAll(async () => {
  testEnv = await initializeTestEnvironment({
    projectId,
    firestore: {
      rules: readFileSync("firestore.rules", "utf8"),
    },
    storage: {
      rules: readFileSync("storage.rules", "utf8"),
    },
  });
});

afterAll(async () => {
  await testEnv.cleanup();
});

beforeEach(async () => {
  await testEnv.clearFirestore();
  await testEnv.clearStorage();
});

const alice = () => testEnv.authenticatedContext("alice");
const bob = () => testEnv.authenticatedContext("bob");
const outsider = () => testEnv.authenticatedContext("outsider");

async function seedUsers() {
  await testEnv.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();
    await setDoc(doc(db, "users", "alice"), {
      id: "alice",
      username: "alice",
      email: "alice@example.com",
      name: "Alice",
      avatar: "",
      bio: "Hello",
      lastSeen: Date.now(),
    });
    await setDoc(doc(db, "users", "bob"), {
      id: "bob",
      username: "bob",
      email: "bob@example.com",
      name: "Bob",
      avatar: "",
      bio: "Hello",
      lastSeen: Date.now(),
    });
  });
}

async function seedConversation() {
  await testEnv.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();
    await setDoc(doc(db, "conversations", "alice-bob"), {
      messageId: "alice-bob",
      participants: ["alice", "bob"],
      lastMessage: "",
      updatedAt: Date.now(),
      lastSenderId: "alice",
      seenBy: { alice: true, bob: true },
    });
    await setDoc(doc(db, "messages", "alice-bob"), {
      participants: ["alice", "bob"],
      messages: [],
      createAt: Timestamp.now(),
    });
  });
}

describe("Firestore security rules", () => {
  it("does not allow users to modify another user's profile", async () => {
    await seedUsers();
    const db = alice().firestore();
    await assertFails(
      updateDoc(doc(db, "users", "bob"), { name: "Impersonated Bob" })
    );
  });

  it("does not allow unauthorized users to read private conversations", async () => {
    await seedConversation();
    await assertFails(
      getDoc(doc(outsider().firestore(), "conversations", "alice-bob"))
    );
  });

  it("does not allow non-participants to read messages", async () => {
    await seedConversation();
    await assertFails(
      getDoc(doc(outsider().firestore(), "messages", "alice-bob"))
    );
  });

  it("does not allow a participant to impersonate another sender", async () => {
    await seedConversation();
    const db = alice().firestore();
    await assertFails(
      updateDoc(doc(db, "messages", "alice-bob"), {
        messages: [
          {
            sId: "bob",
            text: "forged",
            createdAt: Timestamp.now(),
          },
        ],
      })
    );
  });

  it("allows conversation participants to exchange valid messages", async () => {
    await seedConversation();

    await assertSucceeds(
      updateDoc(doc(alice().firestore(), "messages", "alice-bob"), {
        messages: [
          {
            sId: "alice",
            text: "Hello Bob",
            createdAt: Timestamp.now(),
          },
        ],
      })
    );
    await assertSucceeds(
      updateDoc(doc(bob().firestore(), "messages", "alice-bob"), {
        messages: [
          {
            sId: "alice",
            text: "Hello Bob",
            createdAt: Timestamp.now(),
          },
          {
            sId: "bob",
            text: "Hello Alice",
            createdAt: Timestamp.now(),
          },
        ],
      })
    );
  });

  it("rejects invalid and oversized message payloads", async () => {
    await seedConversation();
    const db = alice().firestore();

    await assertFails(
      updateDoc(doc(db, "messages", "alice-bob"), {
        messages: [
          {
            sId: "alice",
            text: "",
            createdAt: Timestamp.now(),
          },
        ],
      })
    );
    await assertFails(
      updateDoc(doc(db, "messages", "alice-bob"), {
        messages: [
          {
            sId: "alice",
            text: "x".repeat(2001),
            createdAt: Timestamp.now(),
          },
        ],
      })
    );
  });
});

describe("Storage security rules", () => {
  it("allows a participant to upload and read a valid chat image", async () => {
    const storage = alice().storage();
    const object = ref(storage, "chat-images/alice-bob/alice/photo.png");
    await assertSucceeds(
      uploadBytes(object, new Uint8Array([137, 80, 78, 71]), {
        contentType: "image/png",
        customMetadata: {
          conversationId: "alice-bob",
          participant1: "alice",
          participant2: "bob",
        },
      })
    );
    await assertSucceeds(getBytes(object));
  });

  it("does not allow users to upload into another user's protected storage", async () => {
    const storage = bob().storage();
    const object = ref(storage, "images/alice/photo.png");
    await assertFails(
      uploadBytes(object, new Uint8Array([137, 80, 78, 71]), {
        contentType: "image/png",
      })
    );
  });

  it("rejects oversized chat image uploads", async () => {
    const storage = alice().storage();
    const object = ref(storage, "chat-images/alice-bob/alice/large.png");
    await assertFails(
      uploadBytes(object, new Uint8Array(5 * 1024 * 1024), {
        contentType: "image/png",
        customMetadata: {
          conversationId: "alice-bob",
          participant1: "alice",
          participant2: "bob",
        },
      })
    );
  });

  it("rejects non-image chat uploads", async () => {
    const storage = alice().storage();
    const object = ref(storage, "chat-images/alice-bob/alice/payload.txt");
    await assertFails(
      uploadBytes(object, new TextEncoder().encode("malicious"), {
        contentType: "text/plain",
        customMetadata: {
          conversationId: "alice-bob",
          participant1: "alice",
          participant2: "bob",
        },
      })
    );
  });
});
