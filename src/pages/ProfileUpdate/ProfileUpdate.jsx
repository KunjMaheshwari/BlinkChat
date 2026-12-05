import { useContext, useEffect, useState } from "react";
import "./ProfileUpdate.css";
import assets from "../../assets/assets";
import { doc, getDoc, updateDoc } from "firebase/firestore";
import { db } from "../../config/firebase";
import { useNavigate } from "react-router-dom";
import upload from "../../lib/upload";
import { toast } from "react-toastify";
import { AppContext } from "../../context/AppContext";
import {
  formatFirebaseError,
  MAX_BIO_LENGTH,
  MAX_NAME_LENGTH,
  validateBio,
  validateDisplayName,
  validateImageFile,
} from "../../lib/validation";

const ProfileUpdate = () => {
  const [image, setImage] = useState(null);
  const [previewUrl, setPreviewUrl] = useState("");
  const [name, setName] = useState("");
  const [bio, setBio] = useState("");
  const [prevImage, setPrevImage] = useState("");
  const [saving, setSaving] = useState(false);

  const navigate = useNavigate();
  const { authUser, userData, setUserData } = useContext(AppContext);

  useEffect(() => {
    if (!image) {
      setPreviewUrl("");
      return undefined;
    }
    const objectUrl = URL.createObjectURL(image);
    setPreviewUrl(objectUrl);
    return () => {
      URL.revokeObjectURL(objectUrl);
    };
  }, [image]);

  useEffect(() => {
    if (userData) {
      if (userData.name) setName(userData.name);
      if (userData.bio) setBio(userData.bio);
      if (userData.avatar) setPrevImage(userData.avatar);
    }
  }, [userData]);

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
      const docRef = doc(db, "users", authUser.uid);
      const updatePayload = {
        bio: bioCheck.value,
        name: nameCheck.value,
        lastSeen: Date.now(),
      };

      if (image) {
        const imgUrl = await upload(image);
        setPrevImage(imgUrl);
        updatePayload.avatar = imgUrl;
      }

      await updateDoc(docRef, updatePayload);
      const snap = await getDoc(docRef);
      if (snap.exists()) {
        setUserData(snap.data());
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
