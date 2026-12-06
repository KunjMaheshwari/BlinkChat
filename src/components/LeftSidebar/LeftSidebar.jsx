import { useContext, useEffect, useState } from "react";
import "./LeftSidebar.css";
import assets from "../../assets/assets";
import { AppContext } from "../../context/AppContextDefinition";
import { toast } from "react-toastify";
import { auth, db, logout } from "../../config/firebase";
import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from "firebase/firestore";
import { useNavigate } from "react-router-dom";
import { formatFirebaseError, sanitizeText } from "../../lib/validation";

const LeftSidebar = () => {
  const {
    chatData,
    userData,
    chatUser,
    setChatUser,
    setMessagesId,
    messagesId,
    chatVisible,
    setChatVisible,
  } = useContext(AppContext);
  const [user, setUser] = useState(null);
  const [showSearch, setShowSearch] = useState(false);
  const [creatingChat, setCreatingChat] = useState(false);
  const navigate = useNavigate();

  const inputHandler = async (e) => {
    try {
      const rawInput = e.target.value;
      const cleaned = sanitizeText(rawInput, { maxLength: 24 }).toLowerCase();

      if (cleaned) {
        setShowSearch(true);
        const userRef = collection(db, "publicProfiles");
        const q = query(userRef, where("username", "==", cleaned));
        const querySnap = await getDocs(q);
        if (
          !querySnap.empty &&
          userData?.id &&
          querySnap.docs[0].data().id !== userData.id
        ) {
          const foundUser = querySnap.docs[0].data();
          const userExists = (chatData || []).some(
            (chat) => chat.rId === foundUser.id
          );
          setUser(userExists ? null : foundUser);
        } else {
          setUser(null);
        }
      } else {
        setShowSearch(false);
        setUser(null);
      }
    } catch (error) {
      toast.error(formatFirebaseError(error));
    }
  };

  const setChat = async (item) => {
    if (!item?.messageId || !auth.currentUser?.uid) {
      return;
    }
    setMessagesId(item.messageId);
    setChatUser(item);
    setChatVisible(true);
    try {
      const conversationRef = doc(db, "conversations", item.messageId);
      await updateDoc(conversationRef, {
        [`seenBy.${auth.currentUser.uid}`]: true,
      });
    } catch (error) {
      toast.error(formatFirebaseError(error));
    }
  };

  const addChat = async () => {
    if (creatingChat || !user?.id || !userData?.id || !auth.currentUser?.uid) {
      return;
    }
    const uid = auth.currentUser.uid;
    if (user.id === uid) {
      return;
    }

    setCreatingChat(true);
    try {
      const existing = (chatData || []).find((c) => c.rId === user.id);
      if (existing) {
        await setChat(existing);
        setShowSearch(false);
        setUser(null);
        return;
      }

      const newMessageRef = doc(collection(db, "messages"));
      const now = Date.now();
      const participants = [uid, user.id];

      await setDoc(newMessageRef, {
        participants,
        createAt: serverTimestamp(),
        messages: [],
      });

      await setDoc(doc(db, "conversations", newMessageRef.id), {
        messageId: newMessageRef.id,
        participants,
        lastMessage: "",
        updatedAt: now,
        lastSenderId: uid,
        seenBy: {
          [uid]: true,
          [user.id]: true,
        },
      });

      const uSnap = await getDoc(doc(db, "publicProfiles", user.id));
      const uData = uSnap.exists() ? uSnap.data() : user;

      const newItem = {
        messageId: newMessageRef.id,
        lastMessage: "",
        rId: user.id,
        updatedAt: now,
        messageSeen: true,
        userData: uData,
      };

      setMessagesId(newItem.messageId);
      setChatUser(newItem);
      setShowSearch(false);
      setUser(null);
      setChatVisible(true);
    } catch (error) {
      toast.error(formatFirebaseError(error));
    } finally {
      setCreatingChat(false);
    }
  };

  useEffect(() => {
    if (!chatUser?.messageId || !Array.isArray(chatData)) {
      return;
    }
    const updated = chatData.find((c) => c.messageId === chatUser.messageId);
    if (updated?.userData) {
      setChatUser((prev) =>
        prev ? { ...prev, userData: updated.userData } : prev
      );
    }
  }, [chatData, chatUser?.messageId, setChatUser]);

  return (
    <div className={`ls ${chatVisible ? "hidden" : ""}`}>
      <div className="ls-top">
        <div className="ls-nav">
          <img className="logo" src={assets.logo} alt="BlinkChat" />
          <div className="menu">
            <img src={assets.menu_icon} alt="Menu" />
            <div className="sub-menu">
              <p onClick={() => navigate("/profile")}>Edit Profile</p>
              <hr />
              <p onClick={() => logout()}>Logout</p>
            </div>
          </div>
        </div>
        <div className="ls-search">
          <img src={assets.search_icon} alt="Search" />
          <input
            onChange={inputHandler}
            type="text"
            placeholder="Search here.."
            maxLength={24}
          />
        </div>
      </div>
      <div className="ls-list">
        {showSearch && user ? (
          <div onClick={addChat} className="friends add-user">
            <img src={user.avatar || assets.avatar_icon} alt={user.name || "User"} />
            <p>{user.name || user.username}</p>
          </div>
        ) : (
          (chatData || []).map((item, index) => (
            <div
              onClick={() => setChat(item)}
              key={item.messageId || index}
              className={`friends ${
                item.messageSeen || item.messageId === messagesId ? "" : "border"
              }`}
            >
              <img
                src={item.userData?.avatar || assets.avatar_icon}
                alt={item.userData?.name || "User"}
              />
              <div>
                <p>{item.userData?.name || item.userData?.username || "User"}</p>
                <span>{(item.lastMessage || "").slice(0, 30)}</span>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

export default LeftSidebar;
