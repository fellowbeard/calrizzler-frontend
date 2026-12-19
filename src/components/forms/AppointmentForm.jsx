import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";

import { apiFetch } from "../../utils/api.js";
import { toDateTimeLocalValue } from "../../utils/timezone.js";
import { formatDuration } from "../../utils/duration.js";
import { formatTime } from "../../utils/hours.js";

const MINUTE_OPTIONS = Array.from({ length: 60 }, (_, index) => index);

function formatAppointmentError(requestError) {
  const fieldLabels = {
    appointment_services: "Services",
    service: "Service",
    services: "Services",
    service_ids: "Services",
    client: "Client",
    client_id: "Client",
    resource: "Space",
    resource_id: "Space",
    scheduled_at: "Appointment time",
    duration_minutes: "Duration",
    price_at_booking: "Booking price",
    status: "Status",
    notes: "Notes",
    first_name: "First name",
    last_name: "Last name",
    email: "Email",
    phone: "Phone",
  };

  const messages = (requestError.validationErrors ?? [])
    .filter(({ message }) => typeof message === "string" && message.trim())
    .map(({ field, message }) => {
      if (field === "scheduled_at" && message === "cannot be scheduled in the past") {
        return "You cannot schedule an appointment in the past. Please select a future date and time.";
      }

      if (field === "base" || !field) {
        return message;
      }

      const label = fieldLabels[field] || field.replaceAll("_", " ");

      return `${label}: ${message}`;
    });

  return [...new Set(messages)].join("; ") || requestError.message || "Appointment could not be saved.";
}

export default function AppointmentForm({
  currentUser,
  currentAccount,
  initialClientId = "",
  existingAppointment = null,
  onAppointmentUpdated,
  onCancel,
}) {
  const navigate = useNavigate();
  const location = useLocation();
  const isEditing = Boolean(existingAppointment);

  const [services, setServices] = useState([]);
  const [selectedServiceIds, setSelectedServiceIds] = useState(
    existingAppointment?.services?.map((service) => service.id) ?? []
  );

  const [resources, setResources] = useState([]);
  const [resourceId, setResourceId] = useState(existingAppointment?.resource_id ?? "");

  const [durationMinutes, setDurationMinutes] = useState(existingAppointment?.duration_minutes ?? "");

  const [isDurationOverridden, setIsDurationOverridden] = useState(existingAppointment?.duration_overridden ?? false);
  const [isEditingDuration, setIsEditingDuration] = useState(false);

  const [clients, setClients] = useState([]);
  const [clientId, setClientId] = useState(existingAppointment?.client_id ?? initialClientId);

  const [scheduledAt, setScheduledAt] = useState(() => {
    if (!existingAppointment?.scheduled_at || !currentAccount?.timezone) {
      return "";
    }

    return toDateTimeLocalValue(existingAppointment.scheduled_at, currentAccount.timezone);
  });

  const [appointmentDate, setAppointmentDate] = useState(scheduledAt.slice(0, 10));

  const [availabilityResult, setAvailabilityResult] = useState(null);

  const [status, setStatus] = useState(existingAppointment?.status ?? "scheduled");

  const [notes, setNotes] = useState(existingAppointment?.notes ?? "");

  const [error, setError] = useState("");

  const [newClient, setNewClient] = useState({
    first_name: "",
    last_name: "",
    email: "",
    phone: "",
  });

  const isNewClient = clientId === "new";

  const selectedServices = services.filter((service) => selectedServiceIds.includes(service.id));

  const selectedServiceDurationTotal = selectedServices.reduce(
    (total, service) => total + Number(service.duration_minutes ?? 0),
    0
  );

  const parsedDuration = Number(durationMinutes);
  const durationHours = Math.floor(parsedDuration / 60);
  const remainingMinutes = parsedDuration % 60;

  const hourOptions = Array.from({ length: Math.max(12, durationHours) + 1 }, (_, index) => index);

  const hasValidAvailabilityInputs =
    !isEditing &&
    Boolean(appointmentDate) &&
    Boolean(resourceId) &&
    durationMinutes !== "" &&
    Number.isInteger(parsedDuration) &&
    parsedDuration > 0;

  const availabilityKey = hasValidAvailabilityInputs ? `${appointmentDate}|${resourceId}|${parsedDuration}` : "";

  const availabilityIsCurrent = hasValidAvailabilityInputs && availabilityResult?.key === availabilityKey;

  const isLoadingSlots = hasValidAvailabilityInputs && !availabilityIsCurrent;

  const availableSlots = availabilityIsCurrent ? availabilityResult.slots : [];

  const candidateSlots = availabilityIsCurrent ? availabilityResult.candidateSlots : [];

  const availabilityError = availabilityIsCurrent ? availabilityResult.error : "";

  useEffect(() => {
    apiFetch("/api/v1/dashboard")
      .then((data) => {
        setClients(data.clients ?? []);
      })
      .catch((requestError) => {
        setClients([]);
        setError(requestError.message);
      });

    apiFetch("/api/v1/services")
      .then((data) => {
        setServices(data ?? []);
      })
      .catch((requestError) => {
        setServices([]);
        setError(requestError.message);
      });

    apiFetch("/api/v1/resources")
      .then((data) => {
        setResources(data ?? []);
      })
      .catch((requestError) => {
        setResources([]);
        setError(requestError.message);
      });
  }, [currentUser.id]);

  useEffect(() => {
    if (!availabilityKey) return;

    let active = true;

    const params = new URLSearchParams({
      date: appointmentDate,
      duration_minutes: String(parsedDuration),
      resource_id: String(resourceId),
    });

    apiFetch(`/api/v1/availability?${params.toString()}`)
      .then((data) => {
        if (!active) return;

        // The API returns UTC ISO timestamps;
        // show them in the business's timezone.
        const toLocal = (slot) => toDateTimeLocalValue(slot, data.timezone);

        const slots = data.slots.map(toLocal);
        const candidateSlots = data.candidate_slots.map(toLocal);

        setAvailabilityResult({
          key: availabilityKey,
          slots,
          candidateSlots,
          error: "",
        });
      })
      .catch((requestError) => {
        if (!active) return;

        setAvailabilityResult({
          key: availabilityKey,
          slots: [],
          candidateSlots: [],
          error: requestError.message || "Unable to load available times.",
        });
      });

    return () => {
      active = false;
    };
  }, [availabilityKey, appointmentDate, parsedDuration, resourceId]);

  function handleNewClientChange(event) {
    const { name, value } = event.target;

    setNewClient((currentClient) => ({
      ...currentClient,
      [name]: value,
    }));
  }

  function calculateDuration(serviceIds) {
    return services
      .filter((service) => serviceIds.includes(service.id))
      .reduce((total, service) => total + Number(service.duration_minutes ?? 0), 0);
  }

  function handleServiceToggle(serviceId) {
    const updatedServiceIds = selectedServiceIds.includes(serviceId)
      ? selectedServiceIds.filter((id) => id !== serviceId)
      : [...selectedServiceIds, serviceId];

    setSelectedServiceIds(updatedServiceIds);

    if (!isDurationOverridden) {
      const nextDuration = calculateDuration(updatedServiceIds);

      setDurationMinutes(nextDuration);

      if (!isEditing && nextDuration !== parsedDuration) {
        setScheduledAt("");
        setAvailabilityResult(null);
      }
    }
  }

  function handleDurationChange(hours, minutes) {
    const nextDuration = hours * 60 + minutes;

    setDurationMinutes(nextDuration);
    setIsDurationOverridden(true);
    setError("");

    if (!isEditing && nextDuration !== parsedDuration) {
      setScheduledAt("");
      setAvailabilityResult(null);
    }
  }

  function resetToCalculatedDuration() {
    setDurationMinutes(selectedServiceDurationTotal);
    setIsDurationOverridden(false);

    if (!isEditing && selectedServiceDurationTotal !== parsedDuration) {
      setScheduledAt("");
      setAvailabilityResult(null);
    }
  }

  function handleDateChange(event) {
    setAppointmentDate(event.target.value);
    setScheduledAt("");
    setAvailabilityResult(null);
  }

  function handleResourceChange(event) {
    setResourceId(event.target.value);

    if (!isEditing) {
      setScheduledAt("");
      setAvailabilityResult(null);
    }
  }

  function saveAppointment(selectedClientId) {
    const url = isEditing ? `/api/v1/appointments/${existingAppointment.id}` : "/api/v1/appointments";

    const method = isEditing ? "PATCH" : "POST";

    return apiFetch(url, {
      method,
      body: JSON.stringify({
        appointment: {
          client_id: Number(selectedClientId),
          resource_id: Number(resourceId),
          scheduled_at: scheduledAt,
          status,
          duration_minutes: Number(durationMinutes),
          duration_overridden: isDurationOverridden,
          service_ids: selectedServiceIds.map(Number),
          notes,
        },
      }),
    });
  }

  function handleCancel() {
    if (onCancel) {
      onCancel();
      return;
    }

    // Only step back when the previous history entry belongs to this app.
    // On a fresh tab (or a direct link) going back would leave the app entirely.
    if (location.key !== "default") {
      navigate(-1);
      return;
    }

    navigate(initialClientId ? `/clients/${initialClientId}` : "/appointments", { replace: true });
  }

  function handleSubmit(event) {
    event.preventDefault();
    setError("");

    if (!clientId) {
      setError("Select a client.");
      return;
    }

    if (isNewClient && !newClient.first_name.trim()) {
      setError("Enter the new client's first name.");
      return;
    }

    if (isNewClient && !newClient.last_name.trim()) {
      setError("Enter the new client's last name.");
      return;
    }

    if (selectedServiceIds.length === 0) {
      setError("Select at least one service.");
      return;
    }

    if (!scheduledAt) {
      setError("Select an available appointment time.");
      return;
    }

    if (!resourceId) {
      setError("Select a space.");
      return;
    }

    if (durationMinutes === "") {
      setError("Unable to calculate the appointment duration.");
      return;
    }

    if (!Number.isInteger(parsedDuration) || parsedDuration < 0) {
      setError("Duration must be a whole number of 0 minutes or more.");
      return;
    }

    if (!isEditing && (isLoadingSlots || !availableSlots.includes(scheduledAt))) {
      setError("Select a currently available appointment time.");
      return;
    }

    if (isNewClient) {
      apiFetch("/api/v1/clients", {
        method: "POST",
        body: JSON.stringify({
          client: { ...newClient },
        }),
      })
        .then((createdClient) => saveAppointment(createdClient.id).then(() => createdClient))
        .then((createdClient) => {
          navigate(`/clients/${createdClient.id}`);
        })
        .catch((requestError) => {
          setError(formatAppointmentError(requestError));
        });

      return;
    }

    saveAppointment(clientId)
      .then(() => {
        if (isEditing && onAppointmentUpdated) {
          onAppointmentUpdated();
          return;
        }

        navigate(`/clients/${clientId}`);
      })
      .catch((requestError) => {
        setError(formatAppointmentError(requestError));
      });
  }

  return (
    <form className="appointment-form" onSubmit={handleSubmit}>
      <h2 className="appointment-form-title">{isEditing ? "Edit Appointment" : "New Appointment"}</h2>

      {error && (
        <p className="appointment-form-error" role="alert">
          {error}
        </p>
      )}

      {/* Client */}

      <section className={`appointment-form-section appointment-client-section ${clientId ? "is-selected" : ""}`}>
        <h3>Client</h3>

        <div className="appointment-form-field">
          <label htmlFor="client" className="sr-only">
            Client
          </label>

          <select id="client" value={clientId} onChange={(event) => setClientId(event.target.value)}>
            <option value="">Select a client</option>

            {!isEditing && <option value="new">+ New Client</option>}

            {clients.map((client) => (
              <option key={client.id} value={client.id}>
                {client.first_name} {client.last_name}
              </option>
            ))}
          </select>
        </div>

        {isNewClient && (
          <div className="appointment-new-client">
            <h4>New Client</h4>

            <div className="appointment-form-grid">
              <div className="appointment-form-field">
                <label htmlFor="first_name">First Name</label>

                <input
                  id="first_name"
                  name="first_name"
                  value={newClient.first_name}
                  onChange={handleNewClientChange}
                />
              </div>

              <div className="appointment-form-field">
                <label htmlFor="last_name">Last Name</label>

                <input id="last_name" name="last_name" value={newClient.last_name} onChange={handleNewClientChange} />
              </div>

              <div className="appointment-form-field">
                <label htmlFor="email">Email</label>

                <input id="email" name="email" type="email" value={newClient.email} onChange={handleNewClientChange} />
              </div>

              <div className="appointment-form-field">
                <label htmlFor="phone">Phone</label>

                <input id="phone" name="phone" type="tel" value={newClient.phone} onChange={handleNewClientChange} />
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Services */}

      <section className="appointment-form-section appointment-services-section">
        <fieldset className="appointment-services-fieldset">
          <legend>Services</legend>

          <div className="appointment-service-grid">
            {services.map((service) => {
              const isSelected = selectedServiceIds.includes(service.id);

              return (
                <label key={service.id} className={`appointment-service-option ${isSelected ? "is-selected" : ""}`}>
                  <input type="checkbox" checked={isSelected} onChange={() => handleServiceToggle(service.id)} />

                  <span className="appointment-service-content">
                    <strong>{service.title}</strong>

                    <span className="appointment-service-meta">
                      ${Number(service.price).toFixed(2)}
                      {" · "}
                      {formatDuration(service.duration_minutes ?? 0)}
                    </span>
                  </span>
                </label>
              );
            })}
          </div>
        </fieldset>
      </section>

      {/* Calculated duration */}

      {selectedServiceIds.length > 0 && (
        <section className="appointment-form-section appointment-duration-section">
          <div className="appointment-duration-header">
            <h3>{isDurationOverridden ? "Customized Duration" : "Calculated Duration"}</h3>

            <button
              type="button"
              className="appointment-duration-edit"
              aria-expanded={isEditingDuration}
              onClick={() => setIsEditingDuration((current) => !current)}
            >
              {isEditingDuration ? (
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="m5 12 4 4L19 6" />
                </svg>
              ) : (
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="m16 3 5 5" />
                  <path d="M4 15 16 3a2 2 0 0 1 3 0l2 2a2 2 0 0 1 0 3L9 20l-6 1z" />
                </svg>
              )}

              {isEditingDuration ? "Done" : "Edit"}
            </button>
          </div>

          <p className="appointment-duration-value" aria-live="polite">
            {formatDuration(durationMinutes === "" ? selectedServiceDurationTotal : durationMinutes)}
          </p>

          {!isEditingDuration && (
            <p className="appointment-form-hint">
              Need more or less time? Edit to customize your appointment duration.
            </p>
          )}

          {isEditingDuration && (
            <div className="appointment-duration-editor">
              <fieldset className="appointment-duration-fieldset">
                <legend className="sr-only">Total Appointment Duration</legend>

                <div className="appointment-form-grid">
                  <div className="appointment-form-field">
                    <label htmlFor="appointment-duration-hours">Hours</label>

                    <select
                      id="appointment-duration-hours"
                      value={durationHours}
                      onChange={(event) => handleDurationChange(Number(event.target.value), remainingMinutes)}
                    >
                      {hourOptions.map((hour) => (
                        <option key={hour} value={hour}>
                          {hour}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="appointment-form-field">
                    <label htmlFor="appointment-duration-minutes">Minutes</label>

                    <select
                      id="appointment-duration-minutes"
                      value={remainingMinutes}
                      onChange={(event) => handleDurationChange(durationHours, Number(event.target.value))}
                    >
                      {MINUTE_OPTIONS.map((minute) => (
                        <option key={minute} value={minute}>
                          {minute}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </fieldset>

              <p className="appointment-form-hint">Customize the time reserved for this appointment.</p>
            </div>
          )}

          {isDurationOverridden && (
            <div className="appointment-duration-override">
              <p>Original service duration: {formatDuration(selectedServiceDurationTotal)}</p>

              <button
                type="button"
                className="appointment-form-secondary"
                onClick={() => {
                  resetToCalculatedDuration();
                  setIsEditingDuration(false);
                }}
              >
                Use Service Total ({formatDuration(selectedServiceDurationTotal)})
              </button>
            </div>
          )}
        </section>
      )}

      {/* Space */}

      <section className={`appointment-form-section appointment-space-section ${resourceId ? "is-selected" : ""}`}>
        <h3>Space</h3>

        <div className="appointment-form-field">
          <label htmlFor="resource" className="sr-only">
            Space
          </label>

          <select id="resource" value={resourceId} onChange={handleResourceChange}>
            <option value="">Select a space</option>

            {resources.map((resource) => (
              <option key={resource.id} value={resource.id}>
                {resource.name}
              </option>
            ))}
          </select>
        </div>
      </section>

      {/* Date and time */}

      <section className="appointment-form-section appointment-datetime-section">
        <h3>Date &amp; Time</h3>

        {isEditing ? (
          <div className="appointment-form-field">
            <label htmlFor="scheduled_at">Scheduled At</label>

            <input
              id="scheduled_at"
              type="datetime-local"
              value={scheduledAt}
              onChange={(event) => setScheduledAt(event.target.value)}
            />
          </div>
        ) : (
          <>
            <div className="appointment-form-grid">
              <div className="appointment-form-field">
                <label htmlFor="appointment_date">Appointment Date</label>

                <input id="appointment_date" type="date" value={appointmentDate} onChange={handleDateChange} />
              </div>

              <div className="appointment-form-field">
                <label htmlFor="available_time">Available Time</label>

                <select
                  id="available_time"
                  value={scheduledAt}
                  onChange={(event) => setScheduledAt(event.target.value)}
                  disabled={!hasValidAvailabilityInputs || isLoadingSlots || Boolean(availabilityError)}
                >
                  <option value="">{isLoadingSlots ? "Loading available times..." : "Select a time"}</option>

                  {candidateSlots.map((slot) => {
                    const isAvailable = availableSlots.includes(slot);

                    return (
                      <option key={slot} value={slot} disabled={!isAvailable}>
                        {formatTime(slot)}
                        {!isAvailable ? " — Unavailable" : ""}
                      </option>
                    );
                  })}
                </select>
              </div>
            </div>

            {!hasValidAvailabilityInputs && (
              <p className="appointment-form-hint">
                Select a space, date and positive duration to see available times.
              </p>
            )}

            {availabilityError && (
              <p className="appointment-form-error" role="alert">
                {availabilityError}
              </p>
            )}

            {hasValidAvailabilityInputs && !isLoadingSlots && !availabilityError && candidateSlots.length === 0 && (
              <p className="appointment-form-hint" role="status">
                No appointment times for this date and duration.
              </p>
            )}
          </>
        )}

        {isEditing && (
          <div className="appointment-form-field">
            <label htmlFor="status">Status</label>

            <select id="status" value={status} onChange={(event) => setStatus(event.target.value)}>
              <option value="scheduled">Scheduled</option>
              <option value="completed">Completed</option>
              <option value="canceled">Canceled</option>
            </select>
          </div>
        )}
      </section>

      {/* Notes */}

      <section className="appointment-form-section appointment-notes-section">
        <h3>Optional Notes</h3>

        <div className="appointment-form-field">
          <label htmlFor="appointment_notes" className="sr-only">
            Appointment Notes (Optional)
          </label>

          <textarea
            id="appointment_notes"
            name="notes"
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            rows={4}
            placeholder="Add notes specific to this appointment..."
          />
        </div>
      </section>

      {/* Actions */}

      <div className="appointment-form-actions">
        <button type="button" className="appointment-form-secondary" onClick={handleCancel}>
          Cancel
        </button>

        <button type="submit" className="appointment-form-primary">
          {isEditing ? "Update Appointment" : "Create Appointment"}
        </button>
      </div>
    </form>
  );
}
