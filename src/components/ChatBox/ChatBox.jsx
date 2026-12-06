import { useContext, useEffect, useRef, useState } from "react";
import "./ChatBox.css";
import assets from "../../assets/assets";
import { AppContext } from "../../context/AppContextDefinition";
import {
  collection,
  doc,
  getDoc,
  onSnapshot,
  orderBy,
  query,
  setDoc,
  updateDoc,
} from "firebase/firestore";
import { auth, db } from "../../config/firebase";
import { toast } from "react-toastify";
import upload from "../../lib/upload";
import {
  createRateLimiter,
  formatFirebaseError,
  isSafeHttpUrl,
  MAX_MESSAGE_LENGTH,
  validateImageFile,
  validateMessageText,
  convertTimestamp,
} from "../../lib/validation";

const ChatBox = () => {
  const {
    userData,
    messagesId,
    chatUser,
    messages,
    setMessages,
    chatVisible,
    setChatVisible,
  } = useContext(AppContext);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const scrollEnd = useRef(null);
  const canSendRateLimit = useRef(createRateLimiter(250));

  const sendMessage = async () => {
    const uid = auth.currentUser?.uid;
    if (!uid || !messagesId || !chatUser?.rId || sending) {
      return;
    }

    const msgCheck = validateMessageText(input);
    if (!msgCheck.valid) {
      if (input.trim().length > MAX_MESSAGE_LENGTH) {
        toast.error(msgCheck.error);
      }
      return;
    }

    if (!canSendRateLimit.current()) {
      return;
    }

    setSending(true);
    try {
      await setDoc(
        doc(collection(db, "messages", messagesId, "entries")),
        {
          sId: uid,
          text: msgCheck.value,
          createdAt: new Date(),
        }
      );

      await updateDoc(doc(db, "conversations", messagesId), {
        lastMessage: msgCheck.value,
        updatedAt: Date.now(),
        lastSenderId: uid,
        seenBy: {
          [uid]: true,
          [chatUser.rId]: false,
        },
      });

      setInput("");
    } catch (error) {
      toast.error(formatFirebaseError(error));
    } finally {
      setSending(false);
    }
  };

  const sendImage = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    const uid = auth.currentUser?.uid;

    if (!file || !uid || !messagesId || !chatUser?.rId || sending) {
      return;
    }

    const fileCheck = validateImageFile(file);
    if (!fileCheck.valid) {
      toast.error(fileCheck.error);
      return;
    }

    setSending(true);
    try {
      const fileUrl = await upload(file, {
        kind: "chat",
        conversationId: messagesId,
        peerId: chatUser.rId,
      });
      if (fileUrl) {
        await setDoc(
          doc(collection(db, "messages", messagesId, "entries")),
          {
            sId: uid,
            image: fileUrl,
            createdAt: new Date(),
          }
        );

        await updateDoc(doc(db, "conversations", messagesId), {
          lastMessage: "Image",
          updatedAt: Date.now(),
          lastSenderId: uid,
          seenBy: {
            [uid]: true,
            [chatUser.rId]: false,
          },
        });
      }
    } catch (error) {
      toast.error(formatFirebaseError(error));
    } finally {
      setSending(false);
    }
  };

  useEffect(() => {
    scrollEnd.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  useEffect(() => {
    const interval = window.setInterval(() => setNow(Date.now()), 30000);
    return () => window.clearInterval(interval);
  }, []);

  useEffect(() => {
    if (!messagesId) {
      setMessages([]);
      return undefined;
    }

    const entriesQuery = query(
      collection(db, "messages", messagesId, "entries"),
      orderBy("createdAt", "asc")
    );
    const unSub = onSnapshot(
      entriesQuery,
      async (res) => {
        const entries = res.docs.map((entry) => entry.data());
        if (entries.length > 0) {
          setMessages(entries);
          return;
        }
        try {
          const legacySnap = await getDoc(doc(db, "messages", messagesId));
          const legacyData = legacySnap.data();
          setMessages(
            Array.isArray(legacyData?.messages)
              ? [...legacyData.messages].reverse()
              : []
          );
        } catch {
          setMessages([]);
        }
      },
      (error) => {
        toast.error(formatFirebaseError(error));
      }
    );

    return () => {
      unSub();
    };
  }, [messagesId, setMessages]);

  const peer = chatUser?.userData;
  const isOnline =
    typeof peer?.lastSeen === "number" && now - peer.lastSeen <= 70000;

  return chatUser ? (
    <div className={`chat-box ${chatVisible ? "" : "hidden"}`}>
      <div className="chat-user">
        <img src={peer?.avatar || assets.avatar_icon} alt={peer?.name || "User"} />
        <p>
          {peer?.name || peer?.username || "User"}{" "}
          {isOnline ? (
            <img className="dot" src={assets.green_dot} alt="Online" />
          ) : null}
        </p>
        <img
          onClick={() => setChatVisible(false)}
          className="arrow"
          src={assets.arrow_icon}
          alt="Back"
        />
        <img className="help" src={assets.help_icon} alt="Help" />
      </div>
      <div className="chat-msg">
        <div ref={scrollEnd}></div>
        {messages.map((msg, index) => {
          const isSender = msg.sId === userData?.id;
          const hasSafeImage = msg.image && isSafeHttpUrl(msg.image);
          return (
            <div key={index} className={isSender ? "s-msg" : "r-msg"}>
              {hasSafeImage ? (
                <img className="msg-img" src={msg.image} alt="Shared media" />
              ) : (
                <p className="msg">{msg.text}</p>
              )}
              <div>
                <img
                  src={
                    isSender
                      ? userData?.avatar || assets.avatar_icon
                      : peer?.avatar || assets.avatar_icon
                  }
                  alt=""
                />
                <p>{convertTimestamp(msg.createdAt)}</p>
              </div>
            </div>
          );
        })}
      </div>
      <div className="chat-input">
        <input
          onKeyDown={(e) => (e.key === "Enter" ? sendMessage() : null)}
          onChange={(e) => setInput(e.target.value)}
          value={input}
          type="text"
          placeholder="Send a message"
          maxLength={MAX_MESSAGE_LENGTH}
          disabled={sending}
        />
        <input
          onChange={sendImage}
          type="file"
          id="image"
          accept="image/png, image/jpeg, image/webp, image/gif"
          disabled={sending}
          hidden
        />
        <label htmlFor="image">
          <img src={assets.gallery_icon} alt="Send image" />
        </label>
        <img onClick={sendMessage} src={assets.send_button} alt="Send" />
      </div>
    </div>
  ) : (
    <div className={`chat-welcome ${chatVisible ? "" : "hidden"}`}>
      <img src={assets.logo_icon} alt="BlinkChat" />
      <p>Chat anytime, anywhere</p>
    </div>
  );
};

export default ChatBox;
