import { useContext, useEffect, useState } from "react";
import "./ProfileUpdate.css";
import assets from "../../assets/assets";
import { doc, getDoc, setDoc, updateDoc } from "firebase/firestore";
import { db } from "../../config/firebase";
import { useNavigate } from "react-router-dom";
import upload from "../../lib/upload";
import { toast } from "react-toastify";
import { AppContext } from "../../context/AppContextDefinition";
import {
  formatFirebaseError,
  MAX_BIO_LENGTH,
  MAX_NAME_LENGTH,
  validateBio,
  validateDisplayName,
  validateImageFile,
} from "../../lib/validation";

const ProfileUpdate = () => {
  const navigate = useNavigate();
  const { authUser, userData, setUserData } = useContext(AppContext);
  const [image, setImage] = useState(null);
  const [previewUrl, setPreviewUrl] = useState("");
  const [name, setName] = useState(() => userData?.name || "");
  const [bio, setBio] = useState(() => userData?.bio || "");
  const [prevImage, setPrevImage] = useState(() => userData?.avatar || "");
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const handleImageChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) {
      return;
    }
    const check = validateImageFile(file);
    if (!check.valid) {
      toast.error(check.error);
      e.target.value = "";
      return;
    }
    setImage(file);
    setPreviewUrl(URL.createObjectURL(file));
  };

  const profileUpdate = async (event) => {
    event.preventDefault();
    if (saving) {
      return;
    }
    if (!authUser?.uid) {
      toast.error("Please log in again");
      navigate("/");
      return;
    }

    if (!prevImage && !image) {
      toast.error("Upload profile picture");
      return;
    }

    const nameCheck = validateDisplayName(name);
    if (!nameCheck.valid) {
      toast.error(nameCheck.error);
      return;
    }

    const bioCheck = validateBio(bio);
    if (!bioCheck.valid) {
      toast.error(bioCheck.error);
      return;
    }

    setSaving(true);
    try {
      const publicRef = doc(db, "publicProfiles", authUser.uid);
      const privateRef = doc(db, "privateProfiles", authUser.uid);
      const legacyRef = doc(db, "users", authUser.uid);
      const updatePayload = {
        bio: bioCheck.value,
        name: nameCheck.value,
        lastSeen: Date.now(),
        id: authUser.uid,
        username: userData?.username || "",
        avatar: prevImage,
      };

      if (image) {
        const imgUrl = await upload(image);
        setPrevImage(imgUrl);
        updatePayload.avatar = imgUrl;
      }

      await setDoc(publicRef, updatePayload, { merge: true });
      await setDoc(privateRef, {
        id: authUser.uid,
        email: userData?.email || "",
      }, { merge: true });
      await updateDoc(legacyRef, {
        bio: bioCheck.value,
        name: nameCheck.value,
        avatar: updatePayload.avatar,
        lastSeen: Date.now(),
      }).catch(() => {});
      const snap = await getDoc(publicRef);
      if (snap.exists()) {
        setUserData({ ...snap.data(), email: userData?.email || "" });
      }
      toast.success("Profile updated");
      navigate("/chat");
    } catch (error) {
      toast.error(formatFirebaseError(error));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="profile">
      <div className="profile-container">
        <form onSubmit={profileUpdate}>
          <h3>Profile details</h3>
          <label htmlFor="avatar">
            <input
              onChange={handleImageChange}
              id="avatar"
              type="file"
              accept=".png, .jpg, .jpeg, .webp, .gif"
              hidden
            />
            <img src={previewUrl || assets.avatar_icon} alt="Upload avatar" />
            upload profile image
          </label>
          <input
            onChange={(e) => setName(e.target.value)}
            value={name}
            placeholder="Your name"
            type="text"
            maxLength={MAX_NAME_LENGTH}
            required
          />
          <textarea
            onChange={(e) => setBio(e.target.value)}
            value={bio}
            placeholder="Write profile bio"
            maxLength={MAX_BIO_LENGTH}
            required
          />
          <button type="submit" disabled={saving}>
            {saving ? "Saving..." : "Save"}
          </button>
        </form>
        <img
          className="profile-pic"
          src={previewUrl || prevImage || assets.logo_icon}
          alt="Profile preview"
        />
      </div>
    </div>
  );
};

export default ProfileUpdate;
