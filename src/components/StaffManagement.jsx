import { useEffect, useRef, useState } from "react";

import InviteUser from "./InviteUser.jsx";
import { apiFetch } from "../utils/api.js";

const AVATAR_COLORS = ["var(--yellow)", "var(--hot-pink)", "var(--orange)", "var(--antique-white)"];

function getName(user) {
  return [user.first_name, user.last_name].filter(Boolean).join(" ") || user.email;
}

function getInitials(user) {
  return (
    [user.first_name, user.last_name]
      .filter(Boolean)
      .map((name) => name.charAt(0))
      .join("")
      .toUpperCase() || user.email?.charAt(0).toUpperCase()
  );
}

function getRoleLabel(role) {
  if (role === "owner") return "Owner";
  if (role === "read_only") return "Read Only";
  return "Staff";
}

export default function StaffManagement({ currentUser }) {
  const [users, setUsers] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [savingUserId, setSavingUserId] = useState(null);
  const [error, setError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [feedbackUserId, setFeedbackUserId] = useState(null);

  const savingRef = useRef(false);

  useEffect(() => {
    let active = true;

    apiFetch("/api/v1/users")
      .then((data) => {
        if (active) setUsers(data);
      })
      .catch((requestError) => {
        if (active) setError(requestError.message);
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  function beginSave(userId) {
    savingRef.current = true;

    setSavingUserId(userId);
    setFeedbackUserId(userId);
    setError("");
    setSuccessMessage("");
  }

  function finishSave() {
    savingRef.current = false;
    setSavingUserId(null);
  }

  function replaceUser(updatedUser) {
    setUsers((previous) => previous.map((user) => (user.id === updatedUser.id ? updatedUser : user)));
  }

  async function handleRoleChange(user, newRole) {
    if (
      user.id === currentUser.id ||
      !user.active ||
      savingRef.current ||
      newRole === user.role ||
      !["owner", "staff"].includes(newRole)
    ) {
      return;
    }

    if (newRole === "owner") {
      const confirmed = window.confirm(
        `Promote ${getName(user)} to Owner? They will have full access to account settings and staff management.`
      );

      if (!confirmed) return;
    }

    beginSave(user.id);

    try {
      const updatedUser = await apiFetch(`/api/v1/users/${user.id}/update_role`, {
        method: "PATCH",
        body: JSON.stringify({
          user: { role: newRole },
        }),
      });

      replaceUser(updatedUser);
      setSuccessMessage("User role updated!");
    } catch (requestError) {
      setError(requestError.validationErrors?.[0]?.message || requestError.message);
    } finally {
      finishSave();
    }
  }

  async function handleDeactivate(user) {
    if (user.id === currentUser.id || !user.active || savingRef.current) {
      return;
    }

    const confirmed = window.confirm(
      `Deactivate ${user.first_name || user.email}? They will no longer be able to access the account, and all future appointments will be canceled.`
    );

    if (!confirmed) return;

    beginSave(user.id);

    try {
      await apiFetch(`/api/v1/users/${user.id}`, {
        method: "DELETE",
      });

      setUsers((previous) => previous.map((item) => (item.id === user.id ? { ...item, active: false } : item)));

      setSuccessMessage("User deactivated.");
    } catch (requestError) {
      setError(requestError.validationErrors?.[0]?.message || requestError.message);
    } finally {
      finishSave();
    }
  }

  async function handleActivate(user) {
    if (user.id === currentUser.id || user.active || savingRef.current) {
      return;
    }

    const confirmed = window.confirm(
      `Reactivate ${user.first_name || user.email}? They will regain access to the account.`
    );

    if (!confirmed) return;

    beginSave(user.id);

    try {
      const updatedUser = await apiFetch(`/api/v1/users/${user.id}/activate`, {
        method: "PATCH",
      });

      replaceUser(updatedUser);
      setSuccessMessage("User reactivated!");
    } catch (requestError) {
      setError(requestError.validationErrors?.[0]?.message || requestError.message);
    } finally {
      finishSave();
    }
  }

  return (
    <main className="staff-page flex flex-col gap-6 p-6 sm:p-8">
      <h1 className="m-0 text-3xl font-bold text-heading sm:text-4xl">Staff Management</h1>

      <InviteUser />

      <section className="staff-directory" aria-labelledby="staff-directory-heading">
        <div className="staff-directory-header">
          <h2 id="staff-directory-heading">Current Staff</h2>

          {!isLoading && users.length > 0 && (
            <span className="staff-count">
              {users.length} {users.length === 1 ? "team member" : "team members"}
            </span>
          )}
        </div>

        {error && feedbackUserId === null && (
          <p className="staff-error" role="alert">
            {error}
          </p>
        )}

        {isLoading && <p role="status">Loading staff...</p>}

        {!isLoading && !error && users.length === 0 && <p className="staff-empty">No staff members found.</p>}

        {!isLoading && users.length > 0 && (
          <ul className="staff-list">
            {users.map((user) => {
              const isSelf = user.id === currentUser.id;
              const canManage = !isSelf && user.active;
              const name = getName(user);
              const isSaving = savingUserId === user.id;

              return (
                <li key={user.id} className="staff-card" aria-busy={isSaving}>
                  <div className="staff-card-header">
                    <div
                      className="staff-avatar"
                      style={{
                        backgroundColor: AVATAR_COLORS[user.id % AVATAR_COLORS.length],
                      }}
                      aria-hidden="true"
                    >
                      {user.avatar_url ? <img src={user.avatar_url} alt="" /> : getInitials(user)}
                    </div>

                    <div className="staff-identity">
                      <strong className="staff-name">{name}</strong>

                      <span className="staff-email">{user.email}</span>
                    </div>

                    <span className={`staff-status ${user.active ? "staff-status-active" : "staff-status-inactive"}`}>
                      <span className="staff-status-dot" aria-hidden="true" />

                      {user.active ? "Active" : "Deactivated"}
                    </span>
                  </div>

                  <div className="staff-card-controls">
                    <div className="staff-role">
                      {canManage ? (
                        <>
                          <label htmlFor={`role-${user.id}`}>Role</label>

                          <select
                            id={`role-${user.id}`}
                            aria-label={`Role for ${name}`}
                            value={user.role}
                            disabled={savingUserId !== null}
                            onChange={(event) => handleRoleChange(user, event.target.value)}
                          >
                            <option value="owner">Owner</option>

                            <option value="staff">Staff</option>

                            {user.role === "read_only" && (
                              <option value="read_only" disabled>
                                Read Only
                              </option>
                            )}
                          </select>
                        </>
                      ) : (
                        <>
                          <span className="staff-role-label">Role</span>

                          <strong>{getRoleLabel(user.role)}</strong>
                        </>
                      )}
                    </div>

                    {isSelf ? (
                      <span className="staff-self">Your account</span>
                    ) : (
                      <button
                        type="button"
                        className={user.active ? "staff-deactivate" : "staff-activate"}
                        disabled={savingUserId !== null}
                        aria-label={`${user.active ? "Deactivate" : "Activate"} ${name}`}
                        onClick={() => (user.active ? handleDeactivate(user) : handleActivate(user))}
                      >
                        {isSaving ? "Saving..." : user.active ? "Deactivate" : "Activate"}
                      </button>
                    )}
                  </div>

                  {feedbackUserId === user.id && error && (
                    <p className="staff-error" role="alert">
                      {error}
                    </p>
                  )}

                  {feedbackUserId === user.id && successMessage && (
                    <p className="staff-success" role="status">
                      <span aria-hidden="true">✓</span>
                      {successMessage}
                    </p>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </main>
  );
}
