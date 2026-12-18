import { useState, useEffect, useCallback, useRef } from "react";
import { useParams, useNavigate } from "react-router-dom";

import AppointmentForm from "./forms/AppointmentForm.jsx";
import { apiFetch } from "../utils/api.js";
import { formatDuration } from "../utils/duration.js";
import { calculateEndTime, formatDateTimeInTimezone } from "../utils/timezone.js";
import { useZipLookup } from "../hooks/useZipLookup.js";
import { formatStreetAddress } from "../utils/addressFormatting.js";

const AVATAR_COLORS = ["var(--yellow)", "var(--hot-pink)", "var(--orange)", "var(--antique-white)"];

const EMPTY_FORM = {
  first_name: "",
  last_name: "",
  email: "",
  phone: "",
  address_line1: "",
  address_line2: "",
  city: "",
  state: "",
  postal_code: "",
};

const currencyFormatter = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
});

function clientToForm(client) {
  return Object.fromEntries(Object.keys(EMPTY_FORM).map((field) => [field, client[field] ?? ""]));
}

function ClientIcon({ name }) {
  const paths = {
    edit: (
      <>
        <path d="m16 3 5 5L8 21H3v-5L16 3Z" />
        <path d="m13 6 5 5" />
      </>
    ),
    plus: <path d="M12 5v14M5 12h14" />,
    mail: (
      <>
        <rect x="3" y="5" width="18" height="14" rx="2" />
        <path d="m3 7 9 6 9-6" />
      </>
    ),
    phone: (
      <path d="M22 16.9v3a2 2 0 0 1-2.2 2A19.8 19.8 0 0 1 3.1 5.2 2 2 0 0 1 5.1 3h3a2 2 0 0 1 2 1.7l.7 3a2 2 0 0 1-.6 2l-1.3 1.2a16 16 0 0 0 4.2 4.2l1.2-1.3a2 2 0 0 1 2-.6l3 .7a2 2 0 0 1 2.7 2Z" />
    ),
    address: (
      <>
        <path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0Z" />
        <circle cx="12" cy="10" r="3" />
      </>
    ),
    chevron: <path d="m6 9 6 6 6-6" />,
  };

  return (
    <svg
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {paths[name]}
    </svg>
  );
}

function SuccessMessage({ children }) {
  return (
    <p className="client-detail-success" role="status">
      <span aria-hidden="true">✓</span>
      {children}
    </p>
  );
}

export default function ClientCard({ currentUser, currentAccount }) {
  const { id } = useParams();
  const navigate = useNavigate();

  const canWrite = currentUser?.role === "owner" || currentUser?.role === "staff";

  const [client, setClient] = useState(null);
  const [clientForm, setClientForm] = useState(EMPTY_FORM);
  const [isEditingClient, setIsEditingClient] = useState(false);

  const [noteBody, setNoteBody] = useState("");
  const [editingNoteId, setEditingNoteId] = useState(null);
  const [editingNoteBody, setEditingNoteBody] = useState("");

  const [editingAppointment, setEditingAppointment] = useState(null);

  const [errorMessage, setErrorMessage] = useState("");
  const [clientError, setClientError] = useState("");
  const [noteError, setNoteError] = useState("");

  const [clientSuccess, setClientSuccess] = useState("");
  const [noteSuccess, setNoteSuccess] = useState("");

  const [savingAction, setSavingAction] = useState(null);
  const savingRef = useRef(false);

  const isSaving = savingAction !== null;

  const { lookupZip, cancelLookup, isLookingUpZip, zipError } = useZipLookup();

  const fetchClient = useCallback(
    (isActive = () => true) => {
      return apiFetch(`/api/v1/clients/${id}`)
        .then((data) => {
          if (!isActive()) return;

          cancelLookup();
          setClient(data);
          setClientForm(clientToForm(data));
          setErrorMessage("");
        })
        .catch((error) => {
          if (isActive()) {
            setErrorMessage(error.message);
          }
        });
    },
    [id, cancelLookup]
  );

  useEffect(() => {
    let active = true;

    fetchClient(() => active);

    return () => {
      active = false;
    };
  }, [fetchClient]);

  function handleClientChange(event) {
    const { name, value } = event.target;

    setClientSuccess("");

    if (name === "postal_code") {
      const zip = value.replace(/\D/g, "").slice(0, 5);

      setClientForm((previous) => ({
        ...previous,
        postal_code: zip,
      }));

      void lookupZip(zip, ({ city, state }) => {
        setClientForm((previous) => ({
          ...previous,
          city,
          state,
        }));
      });

      return;
    }

    if (name === "city" || name === "state") {
      cancelLookup();
    }

    setClientForm((previous) => ({
      ...previous,
      [name]: value,
    }));
  }

  function handleStartClientEdit() {
    if (!canWrite || savingRef.current) return;

    cancelLookup();
    setClientForm(clientToForm(client));
    setClientError("");
    setClientSuccess("");
    setIsEditingClient(true);
  }

  async function handleUpdateClient(event) {
    event.preventDefault();

    if (!canWrite || savingRef.current) return;

    cancelLookup();
    setClientError("");
    setClientSuccess("");

    savingRef.current = true;
    setSavingAction("client");

    try {
      const updatedClient = await apiFetch(`/api/v1/clients/${client.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          client: {
            ...clientForm,
            address_line1: formatStreetAddress(clientForm.address_line1),
          },
        }),
      });

      setClient((previous) => ({
        ...previous,
        ...updatedClient,
      }));

      setClientForm(
        clientToForm({
          ...client,
          ...updatedClient,
        })
      );

      setIsEditingClient(false);
      setClientSuccess("Client information updated!");
    } catch (error) {
      setClientError(error.validationErrors?.[0]?.message || error.message);
    } finally {
      savingRef.current = false;
      setSavingAction(null);
    }
  }

  function handleCancelClientEdit() {
    cancelLookup();
    setClientForm(clientToForm(client));
    setIsEditingClient(false);
    setClientError("");
  }

  function handleCreateAppointment() {
    navigate(`/appointments/new?client_id=${client.id}`);
  }

  async function handleAddNote(event) {
    event.preventDefault();

    if (!canWrite || savingRef.current) return;

    setNoteError("");
    setNoteSuccess("");

    if (!noteBody.trim()) {
      setNoteError("Enter a note.");
      return;
    }

    savingRef.current = true;
    setSavingAction("add-note");

    try {
      const newNote = await apiFetch("/api/v1/notes", {
        method: "POST",
        body: JSON.stringify({
          note: {
            client_id: client.id,
            body: noteBody.trim(),
          },
        }),
      });

      setClient((previous) => ({
        ...previous,
        notes: [...(previous.notes || []), newNote],
      }));

      setNoteBody("");
      setNoteSuccess("Note saved!");
    } catch (error) {
      setNoteError(error.validationErrors?.[0]?.message || error.message);
    } finally {
      savingRef.current = false;
      setSavingAction(null);
    }
  }

  function startEditingNote(note) {
    if (!canWrite || savingRef.current) return;

    setEditingNoteId(note.id);
    setEditingNoteBody(note.body);
    setNoteError("");
    setNoteSuccess("");
  }

  function cancelNoteEdit() {
    setEditingNoteId(null);
    setEditingNoteBody("");
    setNoteError("");
  }

  async function handleUpdateNote(event) {
    event.preventDefault();

    if (!canWrite || savingRef.current) return;

    setNoteError("");
    setNoteSuccess("");

    if (!editingNoteBody.trim()) {
      setNoteError("Enter a note.");
      return;
    }

    savingRef.current = true;
    setSavingAction("edit-note");

    try {
      const updatedNote = await apiFetch(`/api/v1/notes/${editingNoteId}`, {
        method: "PATCH",
        body: JSON.stringify({
          note: {
            body: editingNoteBody.trim(),
          },
        }),
      });

      setClient((previous) => ({
        ...previous,
        notes: previous.notes.map((note) => (note.id === updatedNote.id ? updatedNote : note)),
      }));

      setEditingNoteId(null);
      setEditingNoteBody("");
      setNoteSuccess("Note updated!");
    } catch (error) {
      setNoteError(error.validationErrors?.[0]?.message || error.message);
    } finally {
      savingRef.current = false;
      setSavingAction(null);
    }
  }

  function handleAppointmentUpdated() {
    setEditingAppointment(null);
    fetchClient();
  }

  function handleCancelAppointmentEdit() {
    setEditingAppointment(null);
  }

  if (!client) {
    return (
      <main className="client-detail-page flex flex-col gap-6 p-6 sm:p-8">
        {errorMessage ? (
          <p className="client-detail-error" role="alert">
            {errorMessage}
          </p>
        ) : (
          <p role="status">Loading client...</p>
        )}
      </main>
    );
  }

  const clientName = [client.first_name, client.last_name].filter(Boolean).join(" ") || "Client";

  const initials =
    [client.first_name, client.last_name]
      .filter(Boolean)
      .map((name) => name.charAt(0).toUpperCase())
      .join("") || "?";

  const avatarColor = AVATAR_COLORS[(Number(client.id) || 0) % AVATAR_COLORS.length];

  const cityState = [client.city, client.state].filter(Boolean).join(", ");

  const addressLines = [
    client.address_line1,
    client.address_line2,
    [cityState, client.postal_code].filter(Boolean).join(" "),
  ].filter(Boolean);

  const appointments = [...(client.appointments || [])].sort(
    (a, b) => new Date(b.scheduled_at) - new Date(a.scheduled_at) || Number(b.id) - Number(a.id)
  );

  function renderClientField(name, label, options = {}) {
    return (
      <div className={`client-detail-field ${options.className || ""}`}>
        <label htmlFor={`edit_${name}`}>{label}</label>

        <input
          id={`edit_${name}`}
          name={name}
          type={options.type || "text"}
          value={clientForm[name]}
          onChange={handleClientChange}
          autoComplete={options.autoComplete}
          inputMode={options.inputMode}
          maxLength={options.maxLength}
          required={options.required}
          disabled={isSaving}
        />

        {name === "postal_code" && (
          <>
            {isLookingUpZip && <p role="status">Looking up ZIP code...</p>}

            {zipError && (
              <p className="client-detail-error" role="alert">
                {zipError} You can enter the city and state manually.
              </p>
            )}
          </>
        )}
      </div>
    );
  }

  return (
    <main className="client-detail-page flex flex-col gap-6 p-6 sm:p-8">
      {errorMessage && (
        <p className="client-detail-error" role="alert">
          {errorMessage}
        </p>
      )}

      {/* Client name and booking action */}

      <header className="client-detail-panel client-detail-header">
        <div className="client-detail-identity">
          <span className="client-detail-avatar" style={{ backgroundColor: avatarColor }} aria-hidden="true">
            {initials}
          </span>

          <h1>{clientName}</h1>
        </div>

        {canWrite && (
          <button
            type="button"
            className="client-detail-button client-detail-pink"
            onClick={handleCreateAppointment}
            disabled={isSaving}
          >
            <ClientIcon name="plus" />
            New Appointment
          </button>
        )}
      </header>

      {/* Client information */}

      <section className="client-detail-panel">
        <div className="client-detail-section-header">
          <h2>Client Information</h2>

          {canWrite && !isEditingClient && (
            <button
              type="button"
              className="client-detail-button client-detail-outline"
              onClick={handleStartClientEdit}
              disabled={isSaving}
              aria-label="Edit Client Information"
            >
              <ClientIcon name="edit" />
              Edit
            </button>
          )}
        </div>

        {isEditingClient ? (
          <form className="client-detail-form" onSubmit={handleUpdateClient} aria-busy={savingAction === "client"}>
            <div className="client-detail-form-grid">
              {renderClientField("first_name", "First Name", {
                autoComplete: "given-name",
                required: true,
              })}

              {renderClientField("last_name", "Last Name", {
                autoComplete: "family-name",
              })}

              {renderClientField("email", "Email", {
                type: "email",
                autoComplete: "email",
              })}

              {renderClientField("phone", "Phone", {
                type: "tel",
                autoComplete: "tel",
              })}
            </div>

            <fieldset className="client-detail-address-fieldset">
              <legend>Address (Optional)</legend>

              {renderClientField("address_line1", "Street Address", {
                autoComplete: "address-line1",
              })}

              {renderClientField("address_line2", "Apartment / Suite", {
                autoComplete: "address-line2",
              })}

              <div className="client-detail-address-grid">
                {renderClientField("postal_code", "ZIP Code", {
                  autoComplete: "postal-code",
                  inputMode: "numeric",
                  maxLength: 5,
                  className: "client-detail-zip",
                })}

                {renderClientField("city", "City", {
                  autoComplete: "address-level2",
                })}

                {renderClientField("state", "State", {
                  autoComplete: "address-level1",
                  maxLength: 2,
                })}
              </div>
            </fieldset>

            {clientError && (
              <p className="client-detail-error" role="alert">
                {clientError}
              </p>
            )}

            <div className="client-detail-actions">
              <button
                type="button"
                className="client-detail-button client-detail-outline"
                onClick={handleCancelClientEdit}
                disabled={isSaving}
              >
                Cancel
              </button>

              <button type="submit" className="client-detail-button client-detail-yellow" disabled={isSaving}>
                {savingAction === "client" ? "Saving..." : "Save Client"}
              </button>
            </div>
          </form>
        ) : (
          <dl className="client-detail-contact-list">
            <div className="client-detail-contact-row">
              <span className="client-detail-contact-icon">
                <ClientIcon name="mail" />
              </span>

              <div>
                <dt>Email</dt>
                <dd>{client.email || "Not provided"}</dd>
              </div>
            </div>

            <div className="client-detail-contact-row">
              <span className="client-detail-contact-icon">
                <ClientIcon name="phone" />
              </span>

              <div>
                <dt>Phone</dt>
                <dd>{client.phone || "Not provided"}</dd>
              </div>
            </div>

            {addressLines.length > 0 && (
              <div className="client-detail-contact-row">
                <span className="client-detail-contact-icon">
                  <ClientIcon name="address" />
                </span>

                <div>
                  <dt>Address</dt>

                  <dd>
                    {addressLines.map((line, index) => (
                      <span className="client-detail-address-line" key={index}>
                        {line}
                      </span>
                    ))}
                  </dd>
                </div>
              </div>
            )}
          </dl>
        )}

        {clientSuccess && <SuccessMessage>{clientSuccess}</SuccessMessage>}
      </section>

      {/* Client notes */}

      <section className="client-detail-section">
        <h2>Notes</h2>

        {noteError && (
          <p className="client-detail-error" role="alert">
            {noteError}
          </p>
        )}

        {noteSuccess && <SuccessMessage>{noteSuccess}</SuccessMessage>}

        {client.notes?.length > 0 ? (
          <div className="client-detail-note-list">
            {client.notes.map((note) => (
              <article key={note.id} className="client-detail-panel client-detail-note">
                {editingNoteId === note.id ? (
                  <form
                    className="client-detail-form"
                    onSubmit={handleUpdateNote}
                    aria-busy={savingAction === "edit-note"}
                  >
                    <label className="sr-only" htmlFor={`edit-note-${note.id}`}>
                      Edit Note
                    </label>

                    <textarea
                      id={`edit-note-${note.id}`}
                      value={editingNoteBody}
                      onChange={(event) => setEditingNoteBody(event.target.value)}
                      rows={4}
                      required
                      disabled={isSaving}
                    />

                    <div className="client-detail-actions">
                      <button
                        type="button"
                        className="client-detail-button client-detail-outline"
                        onClick={cancelNoteEdit}
                        disabled={isSaving}
                      >
                        Cancel
                      </button>

                      <button type="submit" className="client-detail-button client-detail-yellow" disabled={isSaving}>
                        {savingAction === "edit-note" ? "Saving..." : "Save Changes"}
                      </button>
                    </div>
                  </form>
                ) : (
                  <div className="client-detail-note-row">
                    <div className="client-detail-note-content">
                      <p>{note.body}</p>

                      <time dateTime={note.created_at}>
                        {new Date(note.created_at).toLocaleDateString("en-US", {
                          month: "long",
                          day: "numeric",
                          year: "numeric",
                        })}
                      </time>
                    </div>

                    {canWrite && (
                      <button
                        type="button"
                        className="client-detail-button client-detail-outline"
                        onClick={() => startEditingNote(note)}
                        disabled={isSaving}
                        aria-label="Edit Note"
                      >
                        <ClientIcon name="edit" />
                        Edit
                      </button>
                    )}
                  </div>
                )}
              </article>
            ))}
          </div>
        ) : (
          <p className="client-detail-empty">No notes yet.</p>
        )}

        {canWrite && (
          <div className="client-detail-panel">
            <h3>Add Note</h3>

            <form className="client-detail-form" onSubmit={handleAddNote} aria-busy={savingAction === "add-note"}>
              <label className="sr-only" htmlFor={`note-${client.id}`}>
                Add note
              </label>

              <textarea
                id={`note-${client.id}`}
                value={noteBody}
                onChange={(event) => {
                  setNoteBody(event.target.value);
                  setNoteSuccess("");
                }}
                placeholder="Enter a note about this client..."
                rows={4}
                required
                disabled={isSaving}
              />

              <div className="client-detail-actions">
                <button
                  type="submit"
                  className="client-detail-button client-detail-yellow"
                  disabled={isSaving || !noteBody.trim()}
                >
                  {savingAction === "add-note" ? "Saving..." : "Save Note"}
                </button>
              </div>
            </form>
          </div>
        )}
      </section>

      {/* Service history */}

      <section className="client-detail-section">
        <h2>Service History</h2>

        {appointments.length > 0 ? (
          <div className="client-detail-history-list">
            {appointments.map((appointment) => {
              const services = appointment.services || [];

              const serviceNames = services.map((service) => service.title).join(" + ") || "No services recorded";

              const serviceDurationTotal = services.reduce(
                (total, service) => total + Number(service.duration_minutes ?? 0),
                0
              );

              const endTime = calculateEndTime(appointment.scheduled_at, appointment.duration_minutes);

              const isPastAppointment = endTime !== null && endTime < new Date();

              const appointmentDate = formatDateTimeInTimezone(appointment.scheduled_at, currentAccount?.timezone);

              return (
                <details
                  key={appointment.id}
                  className={`client-detail-history-card ${
                    isPastAppointment ? "client-detail-history-past" : "client-detail-history-upcoming"
                  }`}
                >
                  <summary className="client-detail-history-summary">
                    <div className="client-detail-history-heading">
                      <time dateTime={appointment.scheduled_at}>{appointmentDate}</time>

                      <strong>{serviceNames}</strong>
                    </div>

                    <span className="client-detail-chevron">
                      <ClientIcon name="chevron" />
                    </span>
                  </summary>

                  <div className="client-detail-history-content">
                    <div className="client-detail-duration">
                      <p>
                        Appointment duration: <strong>{formatDuration(appointment.duration_minutes)}</strong>
                      </p>

                      {appointment.duration_overridden && (
                        <p className="client-detail-duration-override">
                          Manually overridden from the current service total of {formatDuration(serviceDurationTotal)}
                        </p>
                      )}
                    </div>

                    {services.length > 0 ? (
                      <div className="client-detail-services">
                        {services.map((service) => (
                          <div key={service.id} className="client-detail-service">
                            <div className="client-detail-service-info">
                              <strong>{service.title}</strong>

                              {service.description && <p>{service.description}</p>}
                            </div>

                            <span className="client-detail-service-price">
                              {service.price !== null &&
                              service.price !== undefined &&
                              Number.isFinite(Number(service.price))
                                ? currencyFormatter.format(Number(service.price))
                                : "Price unavailable"}
                            </span>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p>No services recorded for this appointment.</p>
                    )}

                    {appointment.notes?.trim() && (
                      <div className="client-detail-appointment-notes">
                        <h3>Appointment Notes</h3>

                        <p>{appointment.notes}</p>
                      </div>
                    )}

                    {!isPastAppointment && canWrite && (
                      <div className="client-detail-actions">
                        <button
                          type="button"
                          className="client-detail-button client-detail-pink"
                          onClick={() => setEditingAppointment(appointment)}
                          disabled={isSaving}
                        >
                          <ClientIcon name="edit" />
                          Edit Appointment
                        </button>
                      </div>
                    )}
                  </div>
                </details>
              );
            })}
          </div>
        ) : (
          <p className="client-detail-empty">No services yet.</p>
        )}

        {editingAppointment && (
          <div className="client-detail-appointment-editor">
            <AppointmentForm
              key={editingAppointment.id}
              currentUser={currentUser}
              currentAccount={currentAccount}
              existingAppointment={editingAppointment}
              onAppointmentUpdated={handleAppointmentUpdated}
              onCancel={handleCancelAppointmentEdit}
            />
          </div>
        )}
      </section>
    </main>
  );
}
