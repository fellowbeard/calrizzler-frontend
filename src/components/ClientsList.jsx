import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";

import { apiFetch } from "../utils/api.js";

const AVATAR_COLORS = ["yellow", "pink", "orange", "antique"];

function getClientInitials(client) {
  return [client.first_name?.trim().charAt(0), client.last_name?.trim().charAt(0)]
    .filter(Boolean)
    .join("")
    .toUpperCase();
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

function SearchIcon() {
  return (
    <svg
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-4-4" />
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
      aria-hidden="true"
    >
      <path d="m9 6 6 6-6 6" />
    </svg>
  );
}

export default function ClientsList() {
  const navigate = useNavigate();

  const [clients, setClients] = useState([]);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [completedSearch, setCompletedSearch] = useState(null);
  const [errorMessage, setErrorMessage] = useState("");

  const isLoading = search.trim() !== debouncedSearch || completedSearch !== debouncedSearch;

  useEffect(() => {
    const timeout = setTimeout(() => {
      setDebouncedSearch(search.trim());
    }, 300);

    return () => clearTimeout(timeout);
  }, [search]);

  useEffect(() => {
    let active = true;

    const query = debouncedSearch ? `?search=${encodeURIComponent(debouncedSearch)}` : "";

    apiFetch(`/api/v1/clients${query}`)
      .then((data) => {
        if (!active) return;

        setClients(data);
        setErrorMessage("");
      })
      .catch((error) => {
        if (!active) return;

        setClients([]);
        setErrorMessage(error.message);
      })
      .finally(() => {
        if (active) {
          setCompletedSearch(debouncedSearch);
        }
      });

    return () => {
      active = false;
    };
  }, [debouncedSearch]);

  function handleNewClient() {
    navigate("/clients/new");
  }

  return (
    <main className="clients-page flex flex-col gap-6 p-6 sm:p-8">
      <header className="clients-page-header">
        <h1 className="m-0 text-3xl font-bold text-heading sm:text-4xl">Clients</h1>

        <button type="button" className="clients-new-button" onClick={handleNewClient}>
          <PlusIcon />
          New Client
        </button>
      </header>

      <div className="clients-search-field">
        <SearchIcon />

        <label htmlFor="client-search" className="sr-only">
          Search Clients
        </label>

        <input
          id="client-search"
          type="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search by name, email, or phone"
          autoComplete="off"
        />
      </div>

      {isLoading ? (
        <p className="clients-loading" role="status">
          Loading clients...
        </p>
      ) : errorMessage ? (
        <p className="clients-error" role="alert">
          {errorMessage}
        </p>
      ) : (
        <>
          <p className="clients-count" role="status">
            {clients.length} {clients.length === 1 ? "client" : "clients"}
          </p>

          {clients.length > 0 ? (
            <ul className="clients-directory">
              {clients.map((client) => {
                const avatarColor = AVATAR_COLORS[Number(client.id) % AVATAR_COLORS.length];

                return (
                  <li key={client.id}>
                    <Link to={`/clients/${client.id}`} className="client-directory-link">
                      <span className={`client-directory-avatar avatar-${avatarColor}`} aria-hidden="true">
                        {getClientInitials(client)}
                      </span>

                      <strong className="client-directory-name">
                        {client.first_name} {client.last_name}
                      </strong>

                      <span className="client-directory-chevron">
                        <ChevronIcon />
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          ) : (
            <div className="clients-empty">
              <p>{debouncedSearch ? "No clients match your search." : "No clients yet."}</p>
            </div>
          )}
        </>
      )}
    </main>
  );
}
