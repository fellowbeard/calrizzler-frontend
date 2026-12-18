import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

import { apiFetch } from "../utils/api.js";
import { formatDuration } from "../utils/duration.js";
import { calculateEndTime, formatDateTimeInTimezone } from "../utils/timezone.js";

const EMPTY_RESULTS = {
  clients: [],
  appointments: [],
  services: [],
};

const AVATAR_COLORS = ["var(--yellow)", "var(--hot-pink)", "var(--orange)", "var(--antique-white)"];

const currencyFormatter = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
});

function SearchIcon({ name }) {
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
      {name === "search" && (
        <>
          <circle cx="11" cy="11" r="7" />
          <path d="m16 16 5 5" />
        </>
      )}

      {name === "chevron-right" && <path d="m9 18 6-6-6-6" />}

      {name === "chevron-down" && <path d="m6 9 6 6 6-6" />}
    </svg>
  );
}

function getClientName(client) {
  return [client?.first_name, client?.last_name].filter(Boolean).join(" ") || "Client";
}

function getInitials(client) {
  return (
    [client.first_name, client.last_name]
      .filter(Boolean)
      .map((name) => name.charAt(0).toUpperCase())
      .join("") || "?"
  );
}

function formatPrice(price) {
  if (price === null || price === undefined || price === "" || !Number.isFinite(Number(price))) {
    return "";
  }

  return currencyFormatter.format(Number(price));
}

function formatStatus(status) {
  const labels = {
    scheduled: "Scheduled",
    completed: "Completed",
    canceled: "Canceled",
  };

  return labels[status] || status || "Unknown";
}

function ResultsHeading({ title, count }) {
  return (
    <div className="search-results-heading">
      <h2>{title}</h2>

      <span>
        {count} {count === 1 ? "result" : "results"}
      </span>
    </div>
  );
}

export default function Search({ currentAccount }) {
  const [search, setSearch] = useState("");
  const [date, setDate] = useState("");
  const [status, setStatus] = useState("");

  const [results, setResults] = useState(EMPTY_RESULTS);
  const [error, setError] = useState("");
  const [completedRequest, setCompletedRequest] = useState(null);

  const [debouncedSearch, setDebouncedSearch] = useState("");

  const trimmedSearch = search.trim();

  const hasSearch = Boolean(trimmedSearch || date || status);

  const requestParams = new URLSearchParams();

  if (debouncedSearch) {
    requestParams.set("q", debouncedSearch);
  }

  if (date) {
    requestParams.set("date", date);
  }

  if (status) {
    requestParams.set("status", status);
  }

  const requestKey = requestParams.toString();

  const isLoading = hasSearch && (trimmedSearch !== debouncedSearch || completedRequest !== requestKey);

  useEffect(() => {
    const timeout = setTimeout(() => {
      setDebouncedSearch(trimmedSearch);
    }, 300);

    return () => clearTimeout(timeout);
  }, [trimmedSearch]);

  useEffect(() => {
    if (trimmedSearch !== debouncedSearch) return;

    if (!requestKey) return;

    let active = true;

    apiFetch(`/api/v1/search?${requestKey}`)
      .then((data) => {
        if (!active) return;

        setResults({
          clients: data.clients || [],
          appointments: data.appointments || [],
          services: data.services || [],
        });

        setError("");
        setCompletedRequest(requestKey);
      })
      .catch((err) => {
        if (!active) return;

        setError(err instanceof Error ? err.message : "Unable to search.");

        setCompletedRequest(requestKey);
      });

    return () => {
      active = false;
    };
  }, [trimmedSearch, debouncedSearch, requestKey]);

  const hasResults = results.clients.length > 0 || results.appointments.length > 0 || results.services.length > 0;

  function resetRequest() {
    setCompletedRequest(null);
    setError("");
  }

  function handleSearchChange(event) {
    const value = event.target.value;

    if (value.trim() !== trimmedSearch) {
      resetRequest();
    }

    setSearch(value);
  }

  function handleDateChange(event) {
    setDate(event.target.value);
    resetRequest();
  }

  function handleStatusChange(event) {
    setStatus(event.target.value);
    resetRequest();
  }

  function clearFilters() {
    setSearch("");
    setDate("");
    setStatus("");
    setDebouncedSearch("");
    setResults(EMPTY_RESULTS);
    setCompletedRequest(null);
    setError("");
  }

  return (
    <main className="search-page flex flex-col gap-6 p-6 sm:p-8">
      <h1>Search</h1>

      {/* Universal search input */}

      <div className="search-input-wrapper">
        <span className="search-input-icon">
          <SearchIcon name="search" />
        </span>

        <label htmlFor="universal-search" className="sr-only">
          Universal search
        </label>

        <input
          id="universal-search"
          type="search"
          value={search}
          onChange={handleSearchChange}
          placeholder="Search by clients or services..."
          autoComplete="off"
        />
      </div>

      {/* Appointment filters */}

      <section className="search-filters">
        <h2>Appointment Filters</h2>

        <div className="search-filter-grid">
          <div className="search-filter-field">
            <label htmlFor="search-date">Date</label>

            <input id="search-date" type="date" value={date} onChange={handleDateChange} />
          </div>

          <div className="search-filter-field">
            <label htmlFor="search-status">Status</label>

            <select id="search-status" value={status} onChange={handleStatusChange}>
              <option value="">All statuses</option>

              <option value="scheduled">Scheduled</option>

              <option value="completed">Completed</option>

              <option value="canceled">Canceled</option>
            </select>
          </div>
        </div>

        <div className="search-filter-actions">
          <button type="button" className="search-clear-button" onClick={clearFilters} disabled={!hasSearch}>
            Clear All
          </button>
        </div>
      </section>

      {/* Search states and results */}

      {!hasSearch ? (
        <div className="search-empty">
          <span className="search-empty-icon">
            <SearchIcon name="search" />
          </span>

          <h2>Find what you need</h2>

          <p>Search your clients, appointments, and services.</p>
        </div>
      ) : isLoading ? (
        <p className="search-feedback" role="status">
          Searching...
        </p>
      ) : error ? (
        <p className="search-error" role="alert">
          {error}
        </p>
      ) : !hasResults ? (
        <div className="search-empty" role="status">
          <span className="search-empty-icon">
            <SearchIcon name="search" />
          </span>

          <h2>{date || status ? "No appointments found." : "No results found."}</h2>

          <p>Try a different search or adjust your filters.</p>
        </div>
      ) : (
        <div className="search-results">
          {/* Client results */}

          {results.clients.length > 0 && (
            <section className="search-results-section">
              <ResultsHeading title="Clients" count={results.clients.length} />

              <ul className="search-results-list">
                {results.clients.map((client) => (
                  <li key={client.id}>
                    <Link to={`/clients/${client.id}`} className="client-directory-link search-client-card">
                      <span
                        className="search-client-avatar"
                        style={{
                          backgroundColor: AVATAR_COLORS[(Number(client.id) || 0) % AVATAR_COLORS.length],
                        }}
                        aria-hidden="true"
                      >
                        {getInitials(client)}
                      </span>

                      <strong className="search-client-name">{getClientName(client)}</strong>

                      <span className="search-card-chevron">
                        <SearchIcon name="chevron-right" />
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* Appointment results */}

          {results.appointments.length > 0 && (
            <section className="search-results-section">
              <ResultsHeading title="Appointments" count={results.appointments.length} />

              <ul className="search-results-list">
                {[...results.appointments]
                  .sort((a, b) => new Date(b.scheduled_at) - new Date(a.scheduled_at) || Number(b.id) - Number(a.id))
                  .map((appointment) => {
                    const endTime = calculateEndTime(appointment.scheduled_at, appointment.duration_minutes);

                    const isPast = endTime !== null && endTime < new Date();

                    const serviceNames = appointment.services?.map((service) => service.title).join(" + ") || "None";

                    return (
                      <li key={appointment.id}>
                        <details
                          className={`search-result-card ${isPast ? "search-result-past" : "search-result-upcoming"}`}
                        >
                          <summary className="search-result-summary">
                            <div className="search-result-content">
                              {appointment.scheduled_at && (
                                <time dateTime={appointment.scheduled_at}>
                                  {formatDateTimeInTimezone(appointment.scheduled_at, currentAccount?.timezone)}
                                </time>
                              )}

                              <strong>{appointment.client ? getClientName(appointment.client) : "Appointment"}</strong>

                              <span className="search-result-meta">{serviceNames}</span>
                            </div>

                            <span className="search-card-chevron">
                              <SearchIcon name="chevron-down" />
                            </span>
                          </summary>

                          <div className="search-result-details">
                            <p>
                              Status: <strong>{formatStatus(appointment.status)}</strong>
                            </p>

                            {Number.isInteger(appointment.duration_minutes) && (
                              <p>Duration: {formatDuration(appointment.duration_minutes)}</p>
                            )}

                            {appointment.resource?.name && <p>Space: {appointment.resource.name}</p>}

                            {appointment.client?.id && (
                              <Link className="search-result-link" to={`/clients/${appointment.client.id}`}>
                                View Client
                                <SearchIcon name="chevron-right" />
                              </Link>
                            )}
                          </div>
                        </details>
                      </li>
                    );
                  })}
              </ul>
            </section>
          )}

          {/* Service results */}

          {results.services.length > 0 && (
            <section className="search-results-section">
              <ResultsHeading title="Services" count={results.services.length} />

              <ul className="search-results-list">
                {results.services.map((service) => {
                  const price = formatPrice(service.price);

                  const hasDuration = Number.isInteger(service.duration_minutes);

                  return (
                    <li key={service.id}>
                      <details className="search-result-card">
                        <summary className="search-result-summary">
                          <div className="search-result-content">
                            <strong>{service.title}</strong>

                            {(price || hasDuration) && (
                              <span className="search-service-meta">
                                {price && <span className="search-service-price">{price}</span>}

                                {price && hasDuration && <span aria-hidden="true">·</span>}

                                {hasDuration && <span>{formatDuration(service.duration_minutes)}</span>}
                              </span>
                            )}
                          </div>

                          <span className="search-card-chevron">
                            <SearchIcon name="chevron-down" />
                          </span>
                        </summary>

                        <div className="search-result-details">
                          <p>{service.description || "No description provided."}</p>
                        </div>
                      </details>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}
        </div>
      )}
    </main>
  );
}
