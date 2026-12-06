import { readFileSync } from "node:fs";
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
} from "@firebase/rules-unit-testing";
import {
  deleteDoc,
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
  it("rejects arbitrary external image URLs and accepts approved Storage image URLs", async () => {
    await seedConversation();
    await assertFails(
      setDoc(
        doc(alice().firestore(), "messages", "alice-bob", "entries", "external"),
        {
          sId: "alice",
          image: "https://evil.example/tracker.png",
          createdAt: Timestamp.now(),
        }
      )
    );
    await assertSucceeds(
      setDoc(
        doc(alice().firestore(), "messages", "alice-bob", "entries", "approved"),
        {
          sId: "alice",
          image: "https://demo-blinkchat.firebasestorage.app/v0/b/demo-blinkchat/o/images%2Falice%2Fphoto.png",
          createdAt: Timestamp.now(),
        }
      )
    );
  });

  it("validates conversation sender identity and prevents outsider updates", async () => {
    await seedConversation();
    await assertFails(
      updateDoc(doc(outsider().firestore(), "conversations", "alice-bob"), {
        lastMessage: "forged",
        updatedAt: Date.now(),
        lastSenderId: "outsider",
        seenBy: { alice: true, bob: true },
      })
    );
  });
  it("separates public discovery data from private profile data", async () => {
    await seedUsers();
    await testEnv.withSecurityRulesDisabled(async (context) => {
      const db = context.firestore();
      await setDoc(doc(db, "publicProfiles", "alice"), {
        id: "alice",
        username: "alice",
        name: "Alice",
        avatar: "",
        bio: "Hello",
        lastSeen: Date.now(),
      });
      await setDoc(doc(db, "privateProfiles", "alice"), {
        id: "alice",
        email: "alice@example.com",
      });
    });
    await assertSucceeds(getDoc(doc(bob().firestore(), "publicProfiles", "alice")));
    await assertFails(getDoc(doc(bob().firestore(), "privateProfiles", "alice")));
    await assertSucceeds(getDoc(doc(alice().firestore(), "privateProfiles", "alice")));
  });

  it("allows owners to update public profiles and rejects outsider updates", async () => {
    await testEnv.withSecurityRulesDisabled(async (context) => {
      await setDoc(doc(context.firestore(), "publicProfiles", "alice"), {
        id: "alice",
        username: "alice",
        name: "Alice",
        avatar: "",
        bio: "Hello",
        lastSeen: Date.now(),
      });
    });
    await assertSucceeds(
      updateDoc(doc(alice().firestore(), "publicProfiles", "alice"), {
        lastSeen: Date.now(),
      })
    );
    await assertFails(
      updateDoc(doc(bob().firestore(), "publicProfiles", "alice"), {
        name: "Forged",
      })
    );
  });

  it("does not permit clients to create or alter username reservations", async () => {
    await assertFails(
      setDoc(doc(alice().firestore(), "usernameReservations", "alice"), {
        uid: "alice",
        username: "alice",
        status: "active",
      })
    );
  });

  it("allows participants to create immutable message entries", async () => {
    await seedConversation();
    await assertSucceeds(
      setDoc(
        doc(alice().firestore(), "messages", "alice-bob", "entries", "entry-1"),
        {
          sId: "alice",
          text: "immutable",
          createdAt: Timestamp.now(),
        }
      )
    );
  });

  it("blocks participant modification and deletion of historical message entries", async () => {
    await seedConversation();
    await testEnv.withSecurityRulesDisabled(async (context) => {
      await setDoc(
        doc(context.firestore(), "messages", "alice-bob", "entries", "entry-1"),
        {
          sId: "alice",
          text: "original",
          createdAt: Timestamp.now(),
        }
      );
    });
    await assertFails(
      updateDoc(
        doc(alice().firestore(), "messages", "alice-bob", "entries", "entry-1"),
        { text: "rewritten" }
      )
    );
    await assertFails(
      deleteDoc(
        doc(alice().firestore(), "messages", "alice-bob", "entries", "entry-1")
      )
    );
  });

  it("blocks clients from updating or deleting legacy message arrays", async () => {
    await seedConversation();
    await assertFails(
      updateDoc(doc(alice().firestore(), "messages", "alice-bob"), {
        messages: [],
      })
    );
    await assertFails(
      deleteDoc(doc(alice().firestore(), "messages", "alice-bob"))
    );
  });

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
      setDoc(doc(db, "messages", "alice-bob", "entries", "forged"), {
        sId: "bob",
        text: "forged",
        createdAt: Timestamp.now(),
      })
    );
  });

  it("allows conversation participants to exchange valid messages", async () => {
    await seedConversation();

    await assertSucceeds(
      setDoc(
        doc(alice().firestore(), "messages", "alice-bob", "entries", "alice-1"),
        {
          sId: "alice",
          text: "Hello Bob",
          createdAt: Timestamp.now(),
        }
      )
    );
    await assertSucceeds(
      setDoc(
        doc(bob().firestore(), "messages", "alice-bob", "entries", "bob-1"),
        {
          sId: "bob",
          text: "Hello Alice",
          createdAt: Timestamp.now(),
        }
      )
    );
  });

  it("rejects invalid and oversized message payloads", async () => {
    await seedConversation();
    const db = alice().firestore();

    await assertFails(
      setDoc(doc(db, "messages", "alice-bob", "entries", "empty"), {
        sId: "alice",
        text: "",
        createdAt: Timestamp.now(),
      })
    );
    await assertFails(
      setDoc(doc(db, "messages", "alice-bob", "entries", "large"), {
        sId: "alice",
        text: "x".repeat(2001),
        createdAt: Timestamp.now(),
      })
    );
  });
});

describe("Storage security rules", () => {
  it("does not allow outsiders to read chat image objects", async () => {
    const aliceStorage = alice().storage();
    const object = ref(aliceStorage, "chat-images/alice-bob/alice/private.png");
    await assertSucceeds(
      uploadBytes(object, new Uint8Array([137, 80, 78, 71]), {
        contentType: "image/png",
        customMetadata: {
          conversationId: "alice-bob",
          senderId: "alice",
          participant1: "alice",
          participant2: "bob",
        },
      })
    );
    await assertFails(getBytes(ref(outsider().storage(), object.fullPath)));
  });
  it("allows a participant to upload and read a valid chat image", async () => {
    const storage = alice().storage();
    const object = ref(storage, "chat-images/alice-bob/alice/photo.png");
    await assertSucceeds(
      uploadBytes(object, new Uint8Array([137, 80, 78, 71]), {
        contentType: "image/png",
        customMetadata: {
          conversationId: "alice-bob",
          senderId: "alice",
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
