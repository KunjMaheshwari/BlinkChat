import { useContext, useEffect, useMemo, useState } from "react";
import "./RightSidebar.css";
import assets from "../../assets/assets";
import { logout } from "../../config/firebase";
import { AppContext } from "../../context/AppContextDefinition";
import { isSafeHttpUrl, openSafeExternalUrl } from "../../lib/validation";

const RightSidebar = () => {
  const { chatUser, messages } = useContext(AppContext);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const interval = window.setInterval(() => setNow(Date.now()), 30000);
    return () => window.clearInterval(interval);
  }, []);

  const msgImages = useMemo(
    () =>
      (messages || [])
        .map((msg) => msg?.image)
        .filter((url) => isSafeHttpUrl(url)),
    [messages]
  );

  const peer = chatUser?.userData;
  const isOnline =
    typeof peer?.lastSeen === "number" && now - peer.lastSeen <= 70000;

  return chatUser ? (
    <div className="rs">
      <div className="rs-profile">
        <img src={peer?.avatar || assets.avatar_icon} alt={peer?.name || "User"} />
        <h3>
          {isOnline ? (
            <img className="dot" src={assets.green_dot} alt="Online" />
          ) : null}
          {peer?.name || peer?.username || "User"}
        </h3>
        <p>{peer?.bio || ""}</p>
      </div>
      <hr />
      <div className="rs-media">
        <p>Media</p>
        <div>
          {msgImages.map((url, index) => (
            <img
              onClick={() => openSafeExternalUrl(url)}
              key={index}
              src={url}
              alt="Shared media"
            />
          ))}
        </div>
      </div>
      <button onClick={() => logout()}>Logout</button>
    </div>
  ) : (
    <div className="rs">
      <button onClick={() => logout()}>Logout</button>
    </div>
  );
};

export default RightSidebar;
