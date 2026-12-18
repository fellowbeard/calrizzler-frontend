import { useState } from "react";
import { useNavigate } from "react-router-dom";

import { apiFetch } from "../../utils/api.js";
import { useZipLookup } from "../../hooks/useZipLookup.js";
import { formatStreetAddress } from "../../utils/addressFormatting.js";

export default function NewClient() {
  const navigate = useNavigate();

  const [client, setClient] = useState({
    first_name: "",
    last_name: "",
    email: "",
    phone: "",
    address_line1: "",
    address_line2: "",
    city: "",
    state: "",
    postal_code: "",
  });

  const [error, setError] = useState("");

  const { lookupZip, cancelLookup, isLookingUpZip, zipError } = useZipLookup();

  function handleChange(event) {
    const { name, value } = event.target;

    if (name === "postal_code") {
      const zip = value.replace(/\D/g, "").slice(0, 5);

      setClient((previous) => ({
        ...previous,
        postal_code: zip,
      }));

      void lookupZip(zip, ({ city, state }) => {
        setClient((previous) => ({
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

    setClient((previous) => ({
      ...previous,
      [name]: value,
    }));
  }

  function handleSubmit(event) {
    event.preventDefault();
    cancelLookup();

    apiFetch("/api/v1/clients", {
      method: "POST",
      body: JSON.stringify({
        client: {
          ...client,
          address_line1: formatStreetAddress(client.address_line1),
        },
      }),
    })
      .then((createdClient) => {
        navigate(`/clients/${createdClient.id}`);
      })
      .catch((apiError) => {
        setError(apiError.message);
      });
  }

  function handleCancel() {
    cancelLookup();
    navigate("/clients");
  }

  return (
    <main className="clients-page new-client-page flex flex-col gap-6 p-6 sm:p-8">
      <h1 className="m-0 text-3xl font-bold text-heading sm:text-4xl">New Client</h1>

      {error && (
        <p className="client-form-error" role="alert">
          {error}
        </p>
      )}

      <form className="client-form" onSubmit={handleSubmit}>
        {/* Client information */}

        <section className="client-form-section">
          <h2>Client Information</h2>

          <div className="client-form-grid">
            <div className="client-form-field">
              <label htmlFor="first_name">First Name</label>

              <input
                id="first_name"
                name="first_name"
                value={client.first_name}
                onChange={handleChange}
                autoComplete="given-name"
              />
            </div>

            <div className="client-form-field">
              <label htmlFor="last_name">Last Name</label>

              <input
                id="last_name"
                name="last_name"
                value={client.last_name}
                onChange={handleChange}
                autoComplete="family-name"
              />
            </div>

            <div className="client-form-field">
              <label htmlFor="email">Email</label>

              <input
                id="email"
                name="email"
                type="email"
                value={client.email}
                onChange={handleChange}
                autoComplete="email"
              />
            </div>

            <div className="client-form-field">
              <label htmlFor="phone">Phone</label>

              <input
                id="phone"
                name="phone"
                type="tel"
                value={client.phone}
                onChange={handleChange}
                autoComplete="tel"
              />
            </div>
          </div>
        </section>

        {/* Address */}

        <section className="client-form-section">
          <fieldset className="client-address-fieldset">
            <legend>
              Address
              <span className="client-form-optional"> (Optional)</span>
            </legend>

            <div className="client-address-fields">
              <div className="client-form-field">
                <label htmlFor="address_line1">Street Address</label>

                <input
                  id="address_line1"
                  name="address_line1"
                  value={client.address_line1}
                  onChange={handleChange}
                  autoComplete="address-line1"
                />
              </div>

              <div className="client-form-field">
                <label htmlFor="address_line2">Apartment / Suite</label>

                <input
                  id="address_line2"
                  name="address_line2"
                  value={client.address_line2}
                  onChange={handleChange}
                  autoComplete="address-line2"
                />
              </div>

              <div className="client-address-grid">
                <div className="client-form-field">
                  <label htmlFor="postal_code">ZIP Code</label>

                  <input
                    id="postal_code"
                    name="postal_code"
                    value={client.postal_code}
                    onChange={handleChange}
                    autoComplete="postal-code"
                    inputMode="numeric"
                    maxLength={5}
                  />
                </div>

                <div className="client-form-field">
                  <label htmlFor="city">City</label>

                  <input
                    id="city"
                    name="city"
                    value={client.city}
                    onChange={handleChange}
                    autoComplete="address-level2"
                  />
                </div>

                <div className="client-form-field">
                  <label htmlFor="state">State</label>

                  <input
                    id="state"
                    name="state"
                    value={client.state}
                    onChange={handleChange}
                    autoComplete="address-level1"
                    maxLength={2}
                  />
                </div>
              </div>

              {isLookingUpZip && (
                <p className="client-form-hint" role="status">
                  Looking up ZIP code...
                </p>
              )}

              {zipError && (
                <p className="client-form-error" role="alert">
                  {zipError} You can enter the city and state manually.
                </p>
              )}
            </div>
          </fieldset>
        </section>

        {/* Actions */}

        <div className="client-form-actions">
          <button type="button" className="client-form-secondary" onClick={handleCancel}>
            Cancel
          </button>

          <button type="submit" className="client-form-primary">
            Create Client
          </button>
        </div>
      </form>
    </main>
  );
}
