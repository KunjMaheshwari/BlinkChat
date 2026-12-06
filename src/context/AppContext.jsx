import {
  collection,
  doc,
  getDoc,
  onSnapshot,
  query,
  updateDoc,
  where,
} from "firebase/firestore";
import { onAuthStateChanged } from "firebase/auth";
import { useCallback, useEffect, useRef, useState } from "react";
import { auth, db } from "../config/firebase";
import { toast } from "react-toastify";
import { useLocation, useNavigate } from "react-router-dom";
import { formatFirebaseError } from "../lib/validation";
import PropTypes from "prop-types";
import { AppContext } from "./AppContextDefinition";

const AppContextProvider = (props) => {
  const [authUser, setAuthUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [userData, setUserData] = useState(null);
  const [chatData, setChatData] = useState(null);
  const [messagesId, setMessagesId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [chatUser, setChatUser] = useState(null);
  const [chatVisible, setChatVisible] = useState(false);

  const navigate = useNavigate();
  const location = useLocation();
  const locationPathRef = useRef(location.pathname);
  const lastSeenIntervalRef = useRef(null);

  useEffect(() => {
    locationPathRef.current = location.pathname;
  }, [location.pathname]);

  const clearLastSeenInterval = useCallback(() => {
    if (lastSeenIntervalRef.current) {
      clearInterval(lastSeenIntervalRef.current);
      lastSeenIntervalRef.current = null;
    }
  }, []);

  const loadUserData = useCallback(
    async (uid) => {
      if (!uid) {
        return;
      }
      try {
        const publicRef = doc(db, "publicProfiles", uid);
        const privateRef = doc(db, "privateProfiles", uid);
        const [publicSnap, privateSnap] = await Promise.all([
          getDoc(publicRef),
          getDoc(privateRef),
        ]);
        if (!publicSnap.exists()) {
          const legacySnap = await getDoc(doc(db, "users", uid));
          if (!legacySnap.exists()) {
            setUserData(null);
            navigate("/profile");
            return;
          }
          setUserData(legacySnap.data());
          navigate("/profile");
          return;
        }
        const publicData = publicSnap.data();
        const privateData = privateSnap.exists() ? privateSnap.data() : {};
        const data = { ...publicData, ...privateData };
        if (!privateSnap.exists()) {
          const legacySnap = await getDoc(doc(db, "users", uid));
          if (legacySnap.exists()) {
            Object.assign(data, legacySnap.data());
          }
        }
        if (!publicSnap.exists()) {
          setUserData(null);
          navigate("/profile");
          return;
        }
        setUserData(data);

        const currentPath = locationPathRef.current;
        if (data.avatar && data.name) {
          if (currentPath === "/") {
            navigate("/chat");
          }
        } else if (currentPath !== "/profile") {
          navigate("/profile");
        }

        await updateDoc(publicRef, {
          lastSeen: Date.now(),
        });

        clearLastSeenInterval();
        lastSeenIntervalRef.current = setInterval(async () => {
          if (auth.currentUser?.uid === uid) {
            try {
              await updateDoc(publicRef, {
                lastSeen: Date.now(),
              });
            } catch {
              // Ignore transient offline heartbeat errors
            }
          }
        }, 60000);
      } catch (error) {
        toast.error(formatFirebaseError(error));
      }
    },
    [clearLastSeenInterval, navigate]
  );

  useEffect(() => {
    const unSubAuth = onAuthStateChanged(auth, async (user) => {
      setAuthUser(user || null);
      if (user) {
        await loadUserData(user.uid);
      } else {
        clearLastSeenInterval();
        setUserData(null);
        setChatData(null);
        setChatUser(null);
        setMessagesId(null);
        setMessages([]);
        setChatVisible(false);
        if (locationPathRef.current !== "/") {
          navigate("/");
        }
      }
      setAuthLoading(false);
    });

    return () => {
      unSubAuth();
      clearLastSeenInterval();
    };
  }, [clearLastSeenInterval, loadUserData, navigate]);

  useEffect(() => {
    if (!userData?.id) {
      return undefined;
    }

    const conversationsQuery = query(
      collection(db, "conversations"),
      where("participants", "array-contains", userData.id)
    );

    const unSub = onSnapshot(
      conversationsQuery,
      async (snapshot) => {
        try {
          const items = snapshot.docs.map((d) => d.data());
          const enriched = await Promise.all(
            items.map(async (item) => {
              const rId = Array.isArray(item.participants)
                ? item.participants.find((id) => id !== userData.id)
                : null;
              if (!rId) {
                return null;
              }
              const peerSnap = await getDoc(doc(db, "publicProfiles", rId));
              const peerData = peerSnap.exists() ? peerSnap.data() : null;
              if (!peerData) {
                return null;
              }
              return {
                messageId: item.messageId,
                rId,
                lastMessage: item.lastMessage || "",
                updatedAt: item.updatedAt || 0,
                messageSeen: Boolean(item.seenBy?.[userData.id]),
                userData: peerData,
              };
            })
          );

          const validChats = enriched
            .filter(Boolean)
            .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
          setChatData(validChats);
        } catch (error) {
          toast.error(formatFirebaseError(error));
        }
      },
      (error) => {
        toast.error(formatFirebaseError(error));
      }
    );

    return () => {
      unSub();
    };
  }, [userData?.id]);

  const value = {
    authUser,
    authLoading,
    userData,
    setUserData,
    loadUserData,
    chatData,
    setChatData,
    messagesId,
    setMessagesId,
    chatUser,
    setChatUser,
    chatVisible,
    setChatVisible,
    messages,
    setMessages,
  };

  return (
    <AppContext.Provider value={value}>{props.children}</AppContext.Provider>
  );
};

AppContextProvider.propTypes = {
  children: PropTypes.node.isRequired,
};

export default AppContextProvider;
