import { useEffect, useRef, useState } from "react";
import { apiFetch } from "../utils/api.js";

const MINIMUM_PASSWORD_LENGTH = 15;

function CameraIcon() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3z" />
      <circle cx="12" cy="13" r="3" />
    </svg>
  );
}

function EyeIcon({ visible }) {
  return (
    <svg
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {visible ? (
        <>
          <path d="m3 3 18 18" />
          <path d="M10.6 10.7a2 2 0 0 0 2.7 2.7" />
          <path d="M9.9 5.2A11 11 0 0 1 12 5c6 0 10 7 10 7a17 17 0 0 1-3.1 3.8" />
          <path d="M6.2 6.2C3.6 8.1 2 12 2 12s4 7 10 7a10 10 0 0 0 5.8-1.8" />
        </>
      ) : (
        <>
          <path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7-10-7-10-7z" />
          <circle cx="12" cy="12" r="3" />
        </>
      )}
    </svg>
  );
}

function PasswordField({ id, label, value, onChange, autoComplete, disabled, minLength, describedBy }) {
  const [visible, setVisible] = useState(false);

  return (
    <div className="profile-form-field">
      <label htmlFor={id}>{label}</label>

      <div className="profile-password-input">
        <input
          id={id}
          name={id}
          type={visible ? "text" : "password"}
          autoComplete={autoComplete}
          value={value}
          onChange={onChange}
          disabled={disabled}
          minLength={minLength}
          aria-describedby={describedBy}
          required
        />

        <button
          type="button"
          className="profile-password-toggle"
          aria-label={`${visible ? "Hide" : "Show"} ${label.toLowerCase()}`}
          onClick={() => setVisible((previous) => !previous)}
          disabled={disabled}
        >
          <EyeIcon visible={visible} />
        </button>
      </div>

      {describedBy && (
        <small id={describedBy} className="profile-field-hint">
          Password must be at least 15 characters.
        </small>
      )}
    </div>
  );
}

export default function MyProfile({ currentUser, setCurrentUser }) {
  const [profile, setProfile] = useState({
    first_name: "",
    last_name: "",
    email: "",
    phone: "",
    bio: "",
  });

  const [avatarFile, setAvatarFile] = useState(null);
  const [avatarUrl, setAvatarUrl] = useState(null);
  const [avatarPreview, setAvatarPreview] = useState(null);

  const [passwords, setPasswords] = useState({
    current_password: "",
    password: "",
    password_confirmation: "",
  });

  const [passwordFieldVersion, setPasswordFieldVersion] = useState(0);

  const [isLoading, setIsLoading] = useState(true);
  const [savingSection, setSavingSection] = useState(null);

  const [profileError, setProfileError] = useState("");
  const [profileSuccess, setProfileSuccess] = useState("");

  const [passwordError, setPasswordError] = useState("");
  const [passwordSuccess, setPasswordSuccess] = useState("");

  const savingRef = useRef(false);
  const avatarInputRef = useRef(null);

  const isSaving = savingSection !== null;

  const initials = `${profile.first_name.charAt(0)}${profile.last_name.charAt(0)}`.toUpperCase();

  const displayedAvatar = avatarPreview || avatarUrl;

  useEffect(() => {
    let active = true;

    apiFetch("/api/v1/me")
      .then((user) => {
        if (!active) return;

        setProfile({
          first_name: user.first_name || "",
          last_name: user.last_name || "",
          email: user.email || "",
          phone: user.phone || "",
          bio: user.bio || "",
        });

        setAvatarUrl(user.avatar_url || null);
      })
      .catch((error) => {
        if (active) setProfileError(error.message);
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  function handleProfileChange(event) {
    const { name, value } = event.target;

    setProfile((previous) => ({
      ...previous,
      [name]: value,
    }));
  }

  function handleAvatarChange(event) {
    const file = event.target.files?.[0];

    if (!file) return;

    setAvatarFile(file);
    setAvatarPreview(URL.createObjectURL(file));
    setProfileSuccess("");
  }

  useEffect(() => {
    if (!avatarPreview) return;

    return () => {
      URL.revokeObjectURL(avatarPreview);
    };
  }, [avatarPreview]);

  function handlePasswordChange(event) {
    const { name, value } = event.target;

    setPasswords((previous) => ({
      ...previous,
      [name]: value,
    }));
  }

  async function handleProfileSave(event) {
    event.preventDefault();

    if (savingRef.current) return;

    savingRef.current = true;
    setSavingSection("profile");
    setProfileError("");
    setProfileSuccess("");

    try {
      const formData = new FormData();

      Object.entries(profile).forEach(([key, value]) => {
        formData.append(`user[${key}]`, value);
      });

      if (avatarFile) {
        formData.append("user[avatar]", avatarFile);
      }

      const updatedUser = await apiFetch(`/api/v1/users/${currentUser.id}`, {
        method: "PATCH",
        body: formData,
      });

      setCurrentUser(updatedUser);

      setProfile({
        first_name: updatedUser.first_name || "",
        last_name: updatedUser.last_name || "",
        email: updatedUser.email || "",
        phone: updatedUser.phone || "",
        bio: updatedUser.bio || "",
      });

      setAvatarUrl(updatedUser.avatar_url || null);
      setAvatarFile(null);
      setAvatarPreview(null);

      if (avatarInputRef.current) {
        avatarInputRef.current.value = "";
      }

      setProfileSuccess("Profile updated successfully.");
    } catch (error) {
      setProfileError(error.validationErrors?.[0]?.message || error.message || "Unable to update profile.");
    } finally {
      savingRef.current = false;
      setSavingSection(null);
    }
  }

  async function handlePasswordSave(event) {
    event.preventDefault();

    if (savingRef.current) return;

    setPasswordError("");
    setPasswordSuccess("");

    if (!passwords.current_password) {
      setPasswordError("Enter your current password.");
      return;
    }

    if (passwords.password.length < MINIMUM_PASSWORD_LENGTH) {
      setPasswordError("Password must be at least 15 characters.");
      return;
    }

    if (passwords.password !== passwords.password_confirmation) {
      setPasswordError("Passwords do not match.");
      return;
    }

    savingRef.current = true;
    setSavingSection("password");

    try {
      await apiFetch(`/api/v1/users/${currentUser.id}`, {
        method: "PATCH",
        body: JSON.stringify({ user: passwords }),
      });

      setPasswords({
        current_password: "",
        password: "",
        password_confirmation: "",
      });

      setPasswordFieldVersion((previous) => previous + 1);

      setPasswordSuccess("Password updated successfully.");
    } catch (error) {
      setPasswordError(error.validationErrors?.[0]?.message || error.message || "Unable to update password.");
    } finally {
      savingRef.current = false;
      setSavingSection(null);
    }
  }

  return (
    <main className="profile-page flex flex-col gap-6 p-6 sm:p-8">
      <h1 className="sr-only">My Profile</h1>

      {isLoading ? (
        <p role="status">Loading profile...</p>
      ) : (
        <>
          <section className="profile-form-section" aria-labelledby="profile-information-heading">
            <h2 id="profile-information-heading" className="profile-section-title">
              Profile Information
            </h2>

            {profileError && (
              <p className="profile-form-error" role="alert">
                {profileError}
              </p>
            )}

            {profileSuccess && (
              <p className="profile-form-success" role="status">
                {profileSuccess}
              </p>
            )}

            <form className="profile-form" onSubmit={handleProfileSave} aria-busy={savingSection === "profile"}>
              <div className="profile-avatar-field">
                <label htmlFor="avatar" className="sr-only">
                  Profile Photo
                </label>

                <input
                  ref={avatarInputRef}
                  id="avatar"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleAvatarChange}
                  disabled={isSaving}
                  hidden
                />

                <button
                  type="button"
                  className="profile-avatar-button"
                  aria-label="Change profile photo"
                  title="Change profile photo"
                  onClick={() => avatarInputRef.current?.click()}
                  disabled={isSaving}
                >
                  {displayedAvatar ? (
                    <img className="profile-avatar-image" src={displayedAvatar} alt="Your profile avatar" />
                  ) : (
                    <span className="profile-avatar-placeholder" aria-hidden="true">
                      {initials || (
                        <svg
                          width="48"
                          height="48"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.5"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          <circle cx="12" cy="8" r="4" />
                          <path d="M4 21v-2a8 8 0 0 1 16 0v2" />
                        </svg>
                      )}
                    </span>
                  )}

                  <span className="profile-avatar-camera">
                    <CameraIcon />
                  </span>
                </button>

                {avatarFile && (
                  <small className="profile-field-hint" role="status">
                    New photo selected. Save Profile to apply.
                  </small>
                )}
              </div>

              <div className="profile-form-grid">
                <div className="profile-form-field">
                  <label htmlFor="first_name">First Name</label>

                  <input
                    id="first_name"
                    name="first_name"
                    autoComplete="given-name"
                    value={profile.first_name}
                    onChange={handleProfileChange}
                    disabled={isSaving}
                  />
                </div>

                <div className="profile-form-field">
                  <label htmlFor="last_name">Last Name</label>

                  <input
                    id="last_name"
                    name="last_name"
                    autoComplete="family-name"
                    value={profile.last_name}
                    onChange={handleProfileChange}
                    disabled={isSaving}
                  />
                </div>

                <div className="profile-form-field">
                  <label htmlFor="email">Email</label>

                  <input
                    id="email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    value={profile.email}
                    onChange={handleProfileChange}
                    disabled={isSaving}
                    required
                  />
                </div>

                <div className="profile-form-field">
                  <label htmlFor="phone">Phone</label>

                  <input
                    id="phone"
                    name="phone"
                    type="tel"
                    autoComplete="tel"
                    value={profile.phone}
                    onChange={handleProfileChange}
                    disabled={isSaving}
                  />
                </div>
              </div>

              <div className="profile-form-field">
                <label htmlFor="bio">Bio</label>

                <textarea
                  id="bio"
                  name="bio"
                  value={profile.bio}
                  onChange={handleProfileChange}
                  rows={4}
                  disabled={isSaving}
                />
              </div>

              <div className="profile-form-actions">
                <button type="submit" className="profile-primary-button" disabled={isSaving}>
                  {savingSection === "profile" ? "Saving..." : "Save Profile"}
                </button>
              </div>
            </form>
          </section>

          <section className="profile-form-section" aria-labelledby="change-password-heading">
            <h2 id="change-password-heading" className="profile-section-title">
              Change Password
            </h2>

            {passwordError && (
              <p className="profile-form-error" role="alert">
                {passwordError}
              </p>
            )}

            <form className="profile-form" onSubmit={handlePasswordSave} aria-busy={savingSection === "password"}>
              <PasswordField
                key={`current-${passwordFieldVersion}`}
                id="current_password"
                label="Current Password"
                value={passwords.current_password}
                onChange={handlePasswordChange}
                autoComplete="current-password"
                disabled={isSaving}
              />

              <PasswordField
                key={`new-${passwordFieldVersion}`}
                id="password"
                label="New Password"
                value={passwords.password}
                onChange={handlePasswordChange}
                autoComplete="new-password"
                disabled={isSaving}
                minLength={MINIMUM_PASSWORD_LENGTH}
                describedBy="password-requirements"
              />

              <PasswordField
                key={`confirm-${passwordFieldVersion}`}
                id="password_confirmation"
                label="Confirm New Password"
                value={passwords.password_confirmation}
                onChange={handlePasswordChange}
                autoComplete="new-password"
                disabled={isSaving}
              />

              <div className="profile-form-actions">
                {passwordSuccess && (
                  <p className="profile-form-success" role="status">
                    <span aria-hidden="true">✓</span>
                    {passwordSuccess}
                  </p>
                )}

                <button type="submit" className="profile-primary-button" disabled={isSaving}>
                  {savingSection === "password" ? "Updating..." : "Change Password"}
                </button>
              </div>
            </form>
          </section>
        </>
      )}
    </main>
  );
}
