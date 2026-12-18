import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

import { apiFetch } from "../utils/api.js";
import AppointmentForm from "./forms/AppointmentForm.jsx";

import {
  calculateEndTime,
  datePartsInTimezone,
  formatTimeInTimezone,
  timezoneAbbreviation,
} from "../utils/timezone.js";

import { formatDuration } from "../utils/duration.js";

const FILTERS = [
  { value: "upcoming", label: "Upcoming" },
  { value: "past", label: "Past" },
  { value: "all", label: "All Appointments" },
];

function formatAppointmentDate(dateTime, timezone) {
  return new Intl.DateTimeFormat("en-US", {
    timeZone: timezone,
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(new Date(dateTime));
}

function PlusIcon() {
  return (
    <svg
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
}

function ChevronIcon() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="appointment-card-chevron"
      aria-hidden="true"
    >
      <path d="m6 9 6 6 6-6" />
    </svg>
  );
}

export default function AppointmentsList({ currentUser, currentAccount }) {
  const navigate = useNavigate();

  const [appointments, setAppointments] = useState([]);
  const [errorMessage, setErrorMessage] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [editingAppointment, setEditingAppointment] = useState(null);
  const [activeFilter, setActiveFilter] = useState("upcoming");

  const timezone = currentAccount?.timezone;

  const fetchAppointments = useCallback(() => {
    apiFetch("/api/v1/appointments")
      .then((data) => {
        setAppointments(data);
        setErrorMessage("");
      })
      .catch((error) => {
        setAppointments([]);
        setErrorMessage(error.message);
      })
      .finally(() => {
        setIsLoading(false);
      });
  }, []);

  useEffect(() => {
    fetchAppointments();
  }, [fetchAppointments]);

  function handleAppointmentUpdated() {
    setEditingAppointment(null);
    fetchAppointments();
  }

  function handleCancelAppointmentEdit() {
    setEditingAppointment(null);
  }

  function handleFilterChange(filter) {
    setActiveFilter(filter);
    setEditingAppointment(null);
  }

  const now = new Date();

  const sortedAppointments = [...appointments]
    .sort((a, b) => new Date(a.scheduled_at) - new Date(b.scheduled_at) || a.id - b.id)
    .map((appointment) => {
      const endTime = calculateEndTime(appointment.scheduled_at, appointment.duration_minutes);

      return {
        appointment,
        endTime,
        isPastAppointment: endTime < now,
      };
    });

  const upcomingCount = sortedAppointments.filter(({ isPastAppointment }) => !isPastAppointment).length;

  const pastCount = sortedAppointments.length - upcomingCount;

  const filterCounts = {
    upcoming: upcomingCount,
    past: pastCount,
    all: sortedAppointments.length,
  };

  const visibleAppointments = sortedAppointments
    .filter(({ isPastAppointment }) => {
      if (activeFilter === "upcoming") {
        return !isPastAppointment;
      }

      if (activeFilter === "past") {
        return isPastAppointment;
      }

      return true;
    })
    .sort((a, b) => {
      if (activeFilter === "past") {
        return (
          new Date(b.appointment.scheduled_at) - new Date(a.appointment.scheduled_at) ||
          b.appointment.id - a.appointment.id
        );
      }

      return (
        new Date(a.appointment.scheduled_at) - new Date(b.appointment.scheduled_at) ||
        a.appointment.id - b.appointment.id
      );
    });

  const emptyMessages = {
    upcoming: "No upcoming appointments.",
    past: "No past appointments.",
    all: "No appointments yet.",
  };

  return (
    <main className="appointments-page flex flex-col gap-6 p-6 sm:p-8">
      <header className="appointments-page-header">
        <h1 className="m-0 text-3xl font-bold text-heading sm:text-4xl">Appointments</h1>

        <button type="button" className="appointments-new-button" onClick={() => navigate("/appointments/new")}>
          <PlusIcon />
          New Appointment
        </button>
      </header>

      {errorMessage && (
        <p className="appointments-error" role="alert">
          {errorMessage}
        </p>
      )}

      {isLoading ? (
        <p role="status">Loading appointments...</p>
      ) : !errorMessage ? (
        <>
          <div className="appointments-filters" role="group" aria-label="Filter appointments">
            {FILTERS.map((filter) => (
              <button
                key={filter.value}
                type="button"
                className={`appointments-filter ${activeFilter === filter.value ? "appointments-filter-active" : ""}`}
                aria-pressed={activeFilter === filter.value}
                onClick={() => handleFilterChange(filter.value)}
              >
                {filter.label}

                <span className="appointments-filter-count">{filterCounts[filter.value]}</span>
              </button>
            ))}
          </div>

          <div className="sr-only" role="status">
            {visibleAppointments.length} appointments shown
          </div>

          {visibleAppointments.length === 0 ? (
            <div className="appointments-empty">
              <p>{emptyMessages[activeFilter]}</p>
            </div>
          ) : (
            <ul key={activeFilter} className="appointments-list">
              {visibleAppointments.map(({ appointment, endTime, isPastAppointment }) => {
                const clientName = appointment.client
                  ? `${appointment.client.first_name} ${appointment.client.last_name ?? ""}`.trim()
                  : "No client";

                const resourceName = appointment.resource?.name || appointment.resource_name || "No space";

                const serviceNames = (appointment.services ?? [])
                  .map((service) => service.title)
                  .filter(Boolean)
                  .join(", ");

                const isEditing = editingAppointment?.id === appointment.id;

                const startDate = datePartsInTimezone(appointment.scheduled_at, timezone);

                const endDate = datePartsInTimezone(endTime, timezone);

                const endsOnDifferentDay =
                  startDate &&
                  endDate &&
                  (startDate.year !== endDate.year ||
                    startDate.month !== endDate.month ||
                    startDate.day !== endDate.day);

                return (
                  <li key={appointment.id} className="appointment-list-item">
                    <details
                      className={`appointment-disclosure ${isPastAppointment ? "appointment-disclosure-past" : ""}`}
                      onToggle={(event) => {
                        if (!event.currentTarget.open) {
                          setEditingAppointment((current) => (current?.id === appointment.id ? null : current));
                        }
                      }}
                    >
                      <summary className="appointment-summary">
                        <span className="appointment-summary-main">
                          <span className="appointment-summary-schedule">
                            <span className="appointment-card-date">
                              {formatAppointmentDate(appointment.scheduled_at, timezone)}
                            </span>

                            <span className="appointment-card-time">
                              {formatTimeInTimezone(appointment.scheduled_at, timezone)}
                              {" – "}
                              {endsOnDifferentDay && `${formatAppointmentDate(endTime, timezone)}, `}
                              {formatTimeInTimezone(endTime, timezone)} {timezoneAbbreviation(timezone)}
                            </span>
                          </span>

                          <strong className="appointment-card-client">{clientName}</strong>
                        </span>

                        <span className="appointment-summary-actions">
                          <span
                            className={`appointment-card-status ${
                              isPastAppointment ? "appointment-card-status-past" : ""
                            }`}
                          >
                            {isPastAppointment ? "Past" : "Upcoming"}
                          </span>

                          <ChevronIcon />
                        </span>
                      </summary>

                      <div className="appointment-disclosure-content">
                        <div className="appointment-expanded-details">
                          <div className="appointment-detail">
                            <span className="appointment-card-label">Services</span>

                            {serviceNames || "No services listed"}
                          </div>

                          <div className="appointment-detail">
                            <span className="appointment-card-label">Space</span>

                            {resourceName}
                          </div>

                          <div className="appointment-detail">
                            <span className="appointment-card-label">Duration</span>

                            {formatDuration(appointment.duration_minutes)}
                          </div>
                        </div>

                        {appointment.notes?.trim() && (
                          <div className="appointment-card-notes">
                            <span className="appointment-card-label">Notes</span>

                            {appointment.notes}
                          </div>
                        )}

                        {!isPastAppointment && (
                          <button
                            type="button"
                            className="appointment-edit-button"
                            aria-expanded={isEditing}
                            aria-controls={isEditing ? `appointment-editor-${appointment.id}` : undefined}
                            onClick={() => setEditingAppointment(isEditing ? null : appointment)}
                          >
                            {isEditing ? "Close Editor" : "Edit Appointment"}
                          </button>
                        )}

                        {isEditing && !isPastAppointment && (
                          <div id={`appointment-editor-${appointment.id}`} className="appointment-edit-dropdown">
                            <AppointmentForm
                              key={appointment.id}
                              currentUser={currentUser}
                              currentAccount={currentAccount}
                              existingAppointment={appointment}
                              onAppointmentUpdated={handleAppointmentUpdated}
                              onCancel={handleCancelAppointmentEdit}
                            />
                          </div>
                        )}
                      </div>
                    </details>
                  </li>
                );
              })}
            </ul>
          )}
        </>
      ) : null}
    </main>
  );
}
