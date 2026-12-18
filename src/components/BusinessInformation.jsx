import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiFetch } from "../utils/api.js";
import { TIMEZONE_OPTIONS } from "../utils/timezone.js";
import { DAYS, formatRanges } from "../utils/hours.js";
import { useZipLookup } from "../hooks/useZipLookup.js";
import { formatStreetAddress } from "../utils/addressFormatting.js";

const EMPTY_FORM = {
  business_name: "",
  timezone: "America/Denver",
  phone: "",
  address_line1: "",
  address_line2: "",
  city: "",
  state: "",
  postal_code: "",
};

function BusinessIcon({ name }) {
  const paths = {
    edit: (
      <>
        <path d="m16 3 5 5L8 21H3v-5L16 3Z" />
        <path d="m13 6 5 5" />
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
    clock: (
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="M12 7v5l3 2" />
      </>
    ),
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

function formatBusinessPhone(phone) {
  if (!phone) return "Not provided";

  const digits = phone.replace(/\D/g, "");

  if (digits.length === 10) {
    return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`;
  }

  return phone;
}

function accountToForm(account) {
  return {
    business_name: account.business_name ?? "",
    timezone: account.timezone ?? "America/Denver",
    phone: account.phone ?? "",
    address_line1: account.address_line1 ?? "",
    address_line2: account.address_line2 ?? "",
    city: account.city ?? "",
    state: account.state ?? "",
    postal_code: account.postal_code ?? "",
  };
}

export default function BusinessInformation({ currentUser, setCurrentAccount, onboarding = false, onComplete }) {
  const isOwner = currentUser?.role === "owner";

  const [account, setAccount] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [businessHours, setBusinessHours] = useState([]);

  const [isEditing, setIsEditing] = useState(onboarding);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  const [error, setError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  const { lookupZip, cancelLookup, isLookingUpZip, zipError } = useZipLookup();

  const pageClassName = onboarding
    ? "business-information-page business-information-onboarding"
    : "business-information-page flex flex-col gap-6 p-6 sm:p-8";

  useEffect(() => {
    let active = true;

    Promise.all([apiFetch("/api/v1/account"), apiFetch("/api/v1/working_hours")])
      .then(([accountData, hours]) => {
        if (!active) return;

        setAccount(accountData);
        setForm(accountToForm(accountData));
        setBusinessHours(hours);
        setError("");
      })
      .catch((requestError) => {
        if (active) {
          setError(requestError.message);
        }
      })
      .finally(() => {
        if (active) {
          setIsLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, []);

  function updateField(field, value) {
    setForm((previous) => ({
      ...previous,
      [field]: value,
    }));
  }

  function handleZipChange(event) {
    const zip = event.target.value.replace(/\D/g, "").slice(0, 5);

    updateField("postal_code", zip);

    void lookupZip(zip, ({ city, state }) => {
      setForm((previous) => ({
        ...previous,
        city,
        state,
      }));
    });
  }

  function handleStartEditing() {
    if (!isOwner || !account) return;

    cancelLookup();
    setForm(accountToForm(account));
    setError("");
    setSuccessMessage("");
    setIsEditing(true);
  }

  function handleCancelEditing() {
    cancelLookup();

    if (account) {
      setForm(accountToForm(account));
    }

    setError("");
    setIsEditing(false);
  }

  async function handleSave(event) {
    event.preventDefault();

    if (!isOwner || isSaving) return;

    cancelLookup();
    setIsSaving(true);
    setError("");
    setSuccessMessage("");

    try {
      const updatedAccount = await apiFetch("/api/v1/account", {
        method: "PATCH",
        body: JSON.stringify({
          account: {
            ...form,
            address_line1: formatStreetAddress(form.address_line1),
            address_line2: form.address_line2.trim(),
            city: form.city.trim(),
            state: form.state.trim().toUpperCase(),
            postal_code: form.postal_code.trim(),
          },
        }),
      });

      setAccount(updatedAccount);
      setForm(accountToForm(updatedAccount));
      setCurrentAccount(updatedAccount);

      setIsEditing(false);
      setSuccessMessage("Business information updated!");
      onComplete?.();
    } catch (requestError) {
      setError(
        requestError.validationErrors?.[0]?.message || requestError.message || "Unable to update business information."
      );
    } finally {
      setIsSaving(false);
    }
  }

  if (isLoading) {
    return (
      <main className={pageClassName}>
        <p role="status">Loading business information...</p>
      </main>
    );
  }

  if (!account) {
    return (
      <main className={pageClassName}>
        {!onboarding && <h1 className="m-0 text-3xl font-bold text-heading sm:text-4xl">Business Information</h1>}

        <p className="business-error" role="alert">
          {error || "Unable to load business information."}
        </p>
      </main>
    );
  }

  const timezoneLabel =
    TIMEZONE_OPTIONS.find((option) => option.value === account.timezone)?.label ?? account.timezone ?? "Not provided";

  const cityState = [account.city, account.state].filter(Boolean).join(", ");

  const cityStateZip = [cityState, account.postal_code].filter(Boolean).join(" ");

  const addressLines = [account.address_line1, account.address_line2, cityStateZip].filter(Boolean);

  return (
    <main className={pageClassName}>
      {!onboarding && <h1 className="m-0 text-3xl font-bold text-heading sm:text-4xl">Business Information</h1>}

      {error && !isEditing && (
        <p className="business-error" role="alert">
          {error}
        </p>
      )}

      <section className={`business-section ${!isEditing ? "business-summary-card" : ""}`}>
        {isEditing && !onboarding && <h2>Edit Business Information</h2>}

        {!isEditing ? (
          <>
            <div className="business-card-header">
              <h2 className="business-card-name">{account.business_name || "Business Information"}</h2>

              {isOwner && (
                <button
                  type="button"
                  className="business-primary business-edit-button"
                  aria-label="Edit Business Information"
                  onClick={handleStartEditing}
                >
                  <BusinessIcon name="edit" />
                  Edit
                </button>
              )}
            </div>

            <dl className="business-contact-list">
              <div className="business-contact-row">
                <span className="business-contact-icon">
                  <BusinessIcon name="phone" />
                </span>

                <div className="business-contact-details">
                  <dt>Business Phone</dt>
                  <dd>{formatBusinessPhone(account.phone)}</dd>
                </div>
              </div>

              <div className="business-contact-row">
                <span className="business-contact-icon">
                  <BusinessIcon name="address" />
                </span>

                <div className="business-contact-details">
                  <dt>Business Address</dt>

                  <dd>
                    {addressLines.length > 0
                      ? addressLines.map((line, index) => (
                          <span className="business-address-line" key={index}>
                            {line}
                          </span>
                        ))
                      : "Not provided"}
                  </dd>
                </div>
              </div>

              <div className="business-contact-row">
                <span className="business-contact-icon">
                  <BusinessIcon name="clock" />
                </span>

                <div className="business-contact-details">
                  <dt>Timezone</dt>
                  <dd>{timezoneLabel}</dd>
                </div>
              </div>
            </dl>

            {successMessage && (
              <p className="business-success" role="status">
                <span aria-hidden="true">✓</span>
                {successMessage}
              </p>
            )}
          </>
        ) : (
          <form className="business-form" onSubmit={handleSave} aria-busy={isSaving}>
            <div className="business-information-grid">
              <div className="business-field business-full-width">
                <label htmlFor="business_name">Business Name</label>

                <input
                  id="business_name"
                  name="business_name"
                  type="text"
                  value={form.business_name}
                  onChange={(event) => updateField("business_name", event.target.value)}
                  autoComplete="organization"
                  disabled={isSaving}
                  required
                />
              </div>

              <div className="business-field">
                <label htmlFor="timezone">Timezone</label>

                <select
                  id="timezone"
                  name="timezone"
                  value={form.timezone}
                  onChange={(event) => updateField("timezone", event.target.value)}
                  disabled={isSaving}
                >
                  {TIMEZONE_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="business-field">
                <label htmlFor="business_phone">Business Phone</label>

                <input
                  id="business_phone"
                  name="phone"
                  type="tel"
                  value={form.phone}
                  onChange={(event) => updateField("phone", event.target.value)}
                  disabled={isSaving}
                  autoComplete="tel"
                  placeholder="Business phone number"
                />
              </div>
            </div>

            <fieldset className="business-address-fieldset">
              <legend>Business Address</legend>

              <div className="business-field">
                <label htmlFor="address_line1">Street Address</label>

                <input
                  id="address_line1"
                  name="address_line1"
                  type="text"
                  value={form.address_line1}
                  onChange={(event) => updateField("address_line1", event.target.value)}
                  disabled={isSaving}
                  autoComplete="address-line1"
                  placeholder="123 Main Street"
                />
              </div>

              <div className="business-field">
                <label htmlFor="address_line2">Address Line 2</label>

                <input
                  id="address_line2"
                  name="address_line2"
                  type="text"
                  value={form.address_line2}
                  onChange={(event) => updateField("address_line2", event.target.value)}
                  disabled={isSaving}
                  autoComplete="address-line2"
                  placeholder="Suite, unit, etc. (optional)"
                />
              </div>

              <div className="business-address-grid">
                <div className="business-field business-zip-field">
                  <label htmlFor="postal_code">ZIP Code</label>

                  <input
                    id="postal_code"
                    name="postal_code"
                    type="text"
                    inputMode="numeric"
                    maxLength={5}
                    pattern="[0-9]{5}"
                    value={form.postal_code}
                    onChange={handleZipChange}
                    disabled={isSaving}
                    autoComplete="postal-code"
                    placeholder="70130"
                  />

                  {isLookingUpZip && <p role="status">Looking up ZIP code...</p>}

                  {zipError && (
                    <p className="business-error" role="alert">
                      {zipError} You can enter the city and state manually.
                    </p>
                  )}
                </div>

                <div className="business-field">
                  <label htmlFor="city">City</label>

                  <input
                    id="city"
                    name="city"
                    type="text"
                    value={form.city}
                    onChange={(event) => {
                      cancelLookup();
                      updateField("city", event.target.value);
                    }}
                    disabled={isSaving}
                    autoComplete="address-level2"
                    placeholder="City"
                  />
                </div>

                <div className="business-field">
                  <label htmlFor="state">State</label>

                  <input
                    id="state"
                    name="state"
                    type="text"
                    value={form.state}
                    onChange={(event) => {
                      cancelLookup();
                      updateField("state", event.target.value.toUpperCase().slice(0, 2));
                    }}
                    disabled={isSaving}
                    autoComplete="address-level1"
                    maxLength={2}
                    placeholder="LA"
                  />
                </div>
              </div>
            </fieldset>

            {error && (
              <p className="business-error" role="alert">
                {error}
              </p>
            )}

            <div className="business-form-actions">
              {!onboarding && (
                <button type="button" className="business-secondary" onClick={handleCancelEditing} disabled={isSaving}>
                  Cancel
                </button>
              )}

              <button type="submit" className="business-primary" disabled={isSaving}>
                {isSaving ? "Saving..." : onboarding ? "Save & Continue" : "Save Changes"}
              </button>
            </div>
          </form>
        )}
      </section>

      {!onboarding && (
        <section className="business-section business-summary-card">
          <div className="business-card-header">
            <h2>Business Hours</h2>

            {isOwner && (
              <Link
                className="business-primary business-edit-button"
                to="/settings/business-hours"
                aria-label="Edit Business Hours"
              >
                <BusinessIcon name="edit" />
                Edit
              </Link>
            )}
          </div>

          <dl className="business-hours-summary">
            {DAYS.map((day) => {
              const ranges = businessHours.filter((record) => Number(record.day_of_week) === day.value);

              const isClosed = ranges.length === 0 || ranges.some((record) => record.is_closed);

              return (
                <div key={day.value} className="business-hours-summary-row">
                  <dt>{day.label}</dt>

                  <dd className={isClosed ? "business-hours-closed" : undefined}>
                    {isClosed ? "Closed" : formatRanges(ranges)}
                  </dd>
                </div>
              );
            })}
          </dl>
        </section>
      )}
    </main>
  );
}
