import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

import { apiFetch } from "../utils/api.js";
import AppointmentCalendar from "./AppointmentCalendar.jsx";
import TeamHours from "./TeamHours.jsx";

export default function UserDashboard({ currentUser, currentAccount }) {
  const navigate = useNavigate();

  const [dashboard, setDashboard] = useState(null);
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    apiFetch("/api/v1/dashboard")
      .then((data) => {
        setDashboard(data);
        setErrorMessage("");
      })
      .catch((error) => {
        setDashboard(null);
        setErrorMessage(error.message);
      });
  }, []);

  if (!dashboard) {
    return (
      <main className="dashboard-page p-6">
        {errorMessage ? (
          <p role="alert" className="text-error-text">
            {errorMessage}
          </p>
        ) : (
          <p role="status">Loading your dashboard...</p>
        )}
      </main>
    );
  }

  return (
    <main className="dashboard-page mx-auto flex w-full min-w-0 flex-col gap-8 px-4 py-6 sm:px-6 lg:gap-10 lg:px-10 lg:py-10">
      {/* Dashboard header */}

      <header className="dashboard-header flex flex-col gap-6 rounded-2xl bg-midnight-blue p-6 sm:p-8">
        <div className="flex flex-col gap-3">
          <div className="text-xl font-bold tracking-tight text-antique-white">
            calrizzler<span className="text-hot-pink">.</span>
          </div>

          <h1 className="m-0! text-3xl! leading-tight! font-bold! tracking-tight! text-yellow! sm:text-4xl!">
            Hello, {currentUser?.first_name || "there"}.
          </h1>

          <p className="text-lg font-medium text-antique-white">{dashboard.account.business_name}</p>
        </div>

        {/* Quick actions */}

        {currentUser?.role !== "read_only" && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <button
              type="button"
              className="dashboard-action dashboard-action-appointment"
              onClick={() => navigate("/appointments/new")}
            >
              <svg
                viewBox="0 0 24 24"
                width="26"
                height="26"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
                focusable="false"
              >
                <rect x="3" y="5" width="18" height="16" rx="2" />
                <path d="M16 3v4M8 3v4M3 10h18" />
                <path d="M12 13v5M9.5 15.5h5" />
              </svg>
              New Appointment
            </button>

            <button
              type="button"
              className="dashboard-action dashboard-action-client"
              onClick={() => navigate("/clients/new")}
            >
              <svg
                viewBox="0 0 24 24"
                width="26"
                height="26"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
                focusable="false"
              >
                <circle cx="9" cy="7" r="4" />
                <path d="M2 21v-2a7 7 0 0 1 14 0v2" />
                <path d="M19 8v6M16 11h6" />
              </svg>
              New Client
            </button>
          </div>
        )}
      </header>

      {errorMessage && (
        <p role="alert" className="rounded-lg border-2 border-error-text p-4 text-error-text">
          {errorMessage}
        </p>
      )}

      {/* Appointment calendar */}

      <section aria-label="Appointment calendar" className="dashboard-calendar min-w-0">
        <AppointmentCalendar
          appointments={dashboard.appointments || []}
          currentUser={currentUser}
          currentAccount={currentAccount}
          timezone={currentAccount?.timezone || dashboard.account?.timezone}
        />
      </section>

      {/* Recent clients */}

      <section
        aria-labelledby="recent-clients-heading"
        className="dashboard-recent-clients-panel flex min-w-0 flex-col gap-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="recent-clients-heading" className="m-0! text-2xl! font-bold! text-antique-white!">
            Recent Clients
          </h2>

          <button type="button" className="dashboard-text-link" onClick={() => navigate("/clients")}>
            View all clients
          </button>
        </div>

        {dashboard.recent_clients?.length > 0 ? (
          <ul className="dashboard-recent-clients">
            {dashboard.recent_clients.map((client) => {
              const initials = [client.first_name?.charAt(0), client.last_name?.charAt(0)]
                .filter(Boolean)
                .join("")
                .toUpperCase();

              return (
                <li key={client.id}>
                  <button
                    type="button"
                    className="dashboard-client-card"
                    onClick={() => navigate(`/clients/${client.id}`)}
                  >
                    <span aria-hidden="true" className="dashboard-client-avatar">
                      {initials}
                    </span>

                    <span className="min-w-0 flex-1 text-left font-medium wrap-break-word">
                      {client.first_name} {client.last_name}
                    </span>

                    <svg
                      viewBox="0 0 24 24"
                      width="20"
                      height="20"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                      focusable="false"
                      className="shrink-0"
                    >
                      <path d="m9 18 6-6-6-6" />
                    </svg>
                  </button>
                </li>
              );
            })}
          </ul>
        ) : (
          <div className="rounded-xl border border-border bg-surface p-6">
            <p className="text-body">No recent clients.</p>
          </div>
        )}
      </section>

      {/* Team working hours */}

      <section aria-label="Team working hours" className="dashboard-team-hours min-w-0">
        <TeamHours users={dashboard.users || []} timezone={currentAccount?.timezone || dashboard.account?.timezone} />
      </section>
    </main>
  );
}
