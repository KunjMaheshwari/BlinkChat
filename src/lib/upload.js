import { getDownloadURL, ref, uploadBytesResumable } from "firebase/storage";
import { auth, storage } from "../config/firebase";
import { sanitizeFileName, validateImageFile } from "./validation";

const upload = async (file, options = {}) => {
  const currentUser = auth.currentUser;
  if (!currentUser?.uid) {
    throw new Error("Authentication required to upload files");
  }

  const fileCheck = validateImageFile(file);
  if (!fileCheck.valid) {
    throw new Error(fileCheck.error);
  }

  const safeName = sanitizeFileName(file.name);
  const isChatUpload = options.kind === "chat" && options.conversationId && options.peerId;
  const path = isChatUpload
    ? `chat-images/${options.conversationId}/${currentUser.uid}/${Date.now()}_${safeName}`
    : `images/${currentUser.uid}/${Date.now()}_${safeName}`;
  const storageRef = ref(storage, path);
  const uploadTask = uploadBytesResumable(storageRef, file, {
    contentType: file.type,
    customMetadata: isChatUpload
      ? {
          conversationId: options.conversationId,
          senderId: currentUser.uid,
          participant1: currentUser.uid,
          participant2: options.peerId,
        }
      : { ownerId: currentUser.uid },
  });

  return new Promise((resolve, reject) => {
    uploadTask.on(
      "state_changed",
      () => {},
      (error) => {
        reject(new Error(`Upload failed: ${error?.code || "unknown error"}`));
      },
      () => {
        getDownloadURL(uploadTask.snapshot.ref)
          .then((downloadURL) => resolve(downloadURL))
          .catch((error) => reject(error));
      }
    );
  });
};

export default upload;
