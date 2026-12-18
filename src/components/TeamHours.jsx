import { useEffect, useState } from "react";
import { apiFetch } from "../utils/api.js";
import { DAYS, formatTime, sortRanges } from "../utils/hours.js";
import { datePartsInTimezone } from "../utils/timezone.js";

const EMPTY_USERS = [];

const avatarColors = ["var(--yellow)", "var(--hot-pink)", "var(--orange)", "var(--antique-white)"];

function getDayHours(day, providerHours, businessHours) {
  const overrides = providerHours.filter((hour) => Number(hour.day_of_week) === day);

  if (overrides.some((hour) => hour.is_closed)) {
    return [];
  }

  if (overrides.length > 0) {
    return overrides;
  }

  const inheritedHours = businessHours.filter((hour) => Number(hour.day_of_week) === day);

  if (inheritedHours.some((hour) => hour.is_closed)) {
    return [];
  }

  return inheritedHours;
}

function getTodayIndex(timezone) {
  const now = new Date();

  if (!timezone) {
    return now.getDay();
  }

  const { year, month, day } = datePartsInTimezone(now.toISOString(), timezone);

  return new Date(Date.UTC(year, month - 1, day)).getUTCDay();
}

function Chevron() {
  return (
    <svg
      className="team-hours-chevron"
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d="m6 9 6 6 6-6" />
    </svg>
  );
}

function HoursDisplay({ hours }) {
  if (hours.length === 0) {
    return <span className="team-hours-closed">Closed</span>;
  }

  return sortRanges(hours).map((range, index) => (
    <span key={range.id ?? index} className="team-hours-time">
      {formatTime(range.opens_at)} – {formatTime(range.closes_at)}
    </span>
  ));
}

export default function TeamHours({ users = EMPTY_USERS, timezone }) {
  const [businessHours, setBusinessHours] = useState([]);
  const [providerHours, setProviderHours] = useState({});
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    async function loadHours() {
      setIsLoading(true);
      setError("");

      try {
        const [business, ...providerSchedules] = await Promise.all([
          apiFetch("/api/v1/working_hours"),
          ...users.map((user) => apiFetch(`/api/v1/users/${user.id}/user_working_hours`)),
        ]);

        if (!active) return;

        const schedules = {};

        users.forEach((user, index) => {
          schedules[user.id] = providerSchedules[index];
        });

        setBusinessHours(business);
        setProviderHours(schedules);
      } catch (requestError) {
        if (active) {
          setError(requestError.message);
        }
      } finally {
        if (active) {
          setIsLoading(false);
        }
      }
    }

    loadHours();

    return () => {
      active = false;
    };
  }, [users]);

  const todayIndex = getTodayIndex(timezone);

  const todayLabel = DAYS.find((day) => Number(day.value) === todayIndex)?.label;

  return (
    <details className="team-hours team-hours-panel">
      <summary className="team-hours-summary">
        <div className="min-w-0">
          <h2 className="m-0! text-2xl! font-bold! text-heading!">Team Hours</h2>

          <p className="mt-2 text-sm text-body">View your team's working schedules.</p>
        </div>

        <Chevron />
      </summary>

      <div className="team-hours-content">
        {isLoading && <p role="status">Loading team hours...</p>}

        {!isLoading && error && (
          <p role="alert" className="text-error-text">
            {error}
          </p>
        )}

        {!isLoading && !error && users.length === 0 && <p>No team members found.</p>}

        {!isLoading && !error && users.length > 0 && (
          <div className="team-hours-grid">
            {users.map((user, index) => {
              const schedule = providerHours[user.id] || [];

              const todayHours = getDayHours(todayIndex, schedule, businessHours);

              const initials = [user.first_name?.charAt(0), user.last_name?.charAt(0)]
                .filter(Boolean)
                .join("")
                .toUpperCase();

              return (
                <article key={user.id} className="team-hours-card">
                  <header className="team-hours-card-header">
                    <span
                      className="team-hours-avatar"
                      aria-hidden="true"
                      style={{
                        backgroundColor: avatarColors[index % avatarColors.length],
                      }}
                    >
                      {initials}
                    </span>

                    <h3>
                      {user.first_name} {user.last_name}
                    </h3>
                  </header>

                  <div className="team-hours-today">
                    <p className="team-hours-today-label">{todayLabel} · Today</p>

                    <div className="team-hours-ranges">
                      <HoursDisplay hours={todayHours} />
                    </div>
                  </div>

                  <details className="team-hours-week">
                    <summary className="team-hours-week-summary">
                      <span className="team-hours-view-label">View weekly hours</span>

                      <span className="team-hours-hide-label">Hide weekly hours</span>

                      <Chevron />
                    </summary>

                    <div className="team-hours-week-content">
                      {DAYS.map((day) => {
                        const hours = getDayHours(Number(day.value), schedule, businessHours);

                        return (
                          <div key={day.value} className="team-hours-day">
                            <strong>{day.label}</strong>

                            <div>
                              <HoursDisplay hours={hours} />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </details>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </details>
  );
}
