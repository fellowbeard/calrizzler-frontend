import { useEffect, useRef, useState } from "react";

import { apiFetch } from "../utils/api.js";
import { formatDuration } from "../utils/duration.js";
import ServiceForm from "./forms/ServiceForm.jsx";

function formatPrice(price) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }).format(Number(price));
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

function ChevronIcon({ expanded = false }) {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`services-chevron ${expanded ? "is-expanded" : ""}`}
      aria-hidden="true"
    >
      <path d="m6 9 6 6 6-6" />
    </svg>
  );
}

function EditIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="m16 3 5 5M4 15 16 3a2 2 0 0 1 3 0l2 2a2 2 0 0 1 0 3L9 20l-6 1z" />
    </svg>
  );
}

export default function ServicesList({ currentUser, onboarding = false, onComplete }) {
  const servicesRef = useRef(null);

  const [services, setServices] = useState([]);
  const [archivedServices, setArchivedServices] = useState([]);
  const [showArchivedServices, setShowArchivedServices] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [isLoading, setIsLoading] = useState(true);

  const [showServiceForm, setShowServiceForm] = useState(false);
  const [editingService, setEditingService] = useState(null);
  const [selectedService, setSelectedService] = useState(null);

  const isOwner = currentUser?.role === "owner";

  useEffect(() => {
    apiFetch("/api/v1/services")
      .then((data) => {
        setServices(data);
        setErrorMessage("");
      })
      .catch((error) => {
        setServices([]);
        setErrorMessage(error.message);
      })
      .finally(() => {
        setIsLoading(false);
      });
  }, []);

  useEffect(() => {
    if (!isOwner) return;

    apiFetch("/api/v1/services/archived")
      .then((data) => {
        setArchivedServices(data);
      })
      .catch((error) => {
        setErrorMessage(error.message || "Could not load archived services.");
      });
  }, [isOwner]);

  useEffect(() => {
    function handleClickOutside(event) {
      if (servicesRef.current && !servicesRef.current.contains(event.target)) {
        setSelectedService(null);
      }
    }

    document.addEventListener("mousedown", handleClickOutside);

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  function handleNewService() {
    if (showServiceForm && !editingService) {
      handleCancelService();
      return;
    }

    setEditingService(null);
    setSelectedService(null);
    setShowServiceForm(true);
  }

  function handleCancelService() {
    setEditingService(null);
    setShowServiceForm(false);
  }

  function handleEditService(service) {
    setEditingService(service);
    setSelectedService(null);
    setShowServiceForm(true);
  }

  function handleServiceCreated(createdService) {
    setServices((currentServices) => [...currentServices, createdService]);

    setEditingService(null);
    setShowServiceForm(false);
  }

  function handleServiceUpdated(updatedService) {
    setServices((currentServices) =>
      currentServices.map((service) => (service.id === updatedService.id ? updatedService : service))
    );

    setEditingService(null);
    setSelectedService(null);
    setShowServiceForm(false);
  }

  function handleServiceDeleted(deletedServiceId) {
    const archivedService = services.find((service) => service.id === deletedServiceId);

    setServices((currentServices) => currentServices.filter((service) => service.id !== deletedServiceId));

    if (archivedService) {
      setArchivedServices((current) =>
        current.some((service) => service.id === archivedService.id) ? current : [...current, archivedService]
      );
    }

    setEditingService(null);
    setSelectedService(null);
    setShowServiceForm(false);
  }

  async function handleRestoreService(service) {
    try {
      setErrorMessage("");

      const restoredService = await apiFetch(`/api/v1/services/${service.id}/restore`, { method: "PATCH" });

      setArchivedServices((current) => current.filter((item) => item.id !== service.id));

      setServices((current) =>
        current.some((item) => item.id === restoredService.id) ? current : [...current, restoredService]
      );
    } catch (error) {
      setErrorMessage(error.message || "Service could not be restored.");
    }
  }

  function handleServiceSelect(service) {
    setSelectedService((currentService) => (currentService?.id === service.id ? null : service));
  }

  const Container = onboarding ? "div" : "main";

  return (
    <Container
      ref={servicesRef}
      className={onboarding ? "services-page services-page-onboarding" : "services-page flex flex-col gap-6 p-6 sm:p-8"}
    >
      <header className="services-page-header">
        {!onboarding && <h1 className="m-0 text-3xl font-bold text-heading sm:text-4xl">Services</h1>}

        {isOwner && !isLoading && (
          <button
            type="button"
            className="services-new-button"
            onClick={handleNewService}
            aria-expanded={showServiceForm && !editingService}
          >
            {showServiceForm && !editingService ? (
              "Cancel"
            ) : (
              <>
                <PlusIcon />
                New Service
              </>
            )}
          </button>
        )}
      </header>

      {errorMessage && (
        <p className="services-error" role="alert">
          {errorMessage}
        </p>
      )}

      {isLoading ? (
        <p role="status">Loading services...</p>
      ) : (
        <>
          {isOwner && showServiceForm && (
            <ServiceForm
              key={editingService?.id || "new"}
              currentUser={currentUser}
              existingService={editingService}
              onServiceCreated={handleServiceCreated}
              onServiceUpdated={handleServiceUpdated}
              onServiceDeleted={handleServiceDeleted}
              onCancel={handleCancelService}
            />
          )}

          <p className="services-count" role="status">
            {services.length} active {services.length === 1 ? "service" : "services"}
          </p>

          {services.length > 0 ? (
            <ul className="services-directory">
              {services.map((service) => {
                const isExpanded = selectedService?.id === service.id;

                return (
                  <li key={service.id} className="services-card">
                    <div className="services-card-main">
                      <button
                        type="button"
                        className="services-card-summary"
                        onClick={() => handleServiceSelect(service)}
                        aria-expanded={isExpanded}
                        aria-controls={`service-description-${service.id}`}
                      >
                        <span className="services-card-content">
                          <strong className="services-card-title">{service.title}</strong>

                          <span className="services-card-meta">
                            <span className="services-card-price">{formatPrice(service.price)}</span>

                            <span aria-hidden="true">·</span>

                            <span>{formatDuration(service.duration_minutes)}</span>
                          </span>
                        </span>

                        <ChevronIcon expanded={isExpanded} />
                      </button>

                      {isOwner && (
                        <button
                          type="button"
                          className="services-secondary-button"
                          onClick={() => handleEditService(service)}
                        >
                          <EditIcon />
                          Edit
                        </button>
                      )}
                    </div>

                    <div
                      id={`service-description-${service.id}`}
                      className="services-card-description"
                      hidden={!isExpanded}
                    >
                      {service.description || "No description available."}
                    </div>
                  </li>
                );
              })}
            </ul>
          ) : (
            <div className="services-empty">
              <p>No services yet.</p>
            </div>
          )}

          {isOwner && !onboarding && (
            <section className="services-archive-section">
              <button
                type="button"
                className="services-archive-toggle"
                aria-expanded={showArchivedServices}
                aria-controls="archived-services-directory"
                onClick={() => setShowArchivedServices((current) => !current)}
              >
                {showArchivedServices ? "Hide Archived Services" : "Show Archived Services"}

                <span className="services-archive-count">{archivedServices.length}</span>

                <ChevronIcon expanded={showArchivedServices} />
              </button>

              <div id="archived-services-directory" className="services-archive-content" hidden={!showArchivedServices}>
                <h2>Archived Services</h2>

                {archivedServices.length > 0 ? (
                  <ul className="services-directory">
                    {archivedServices.map((service) => (
                      <li key={service.id} className="services-card services-card-archived">
                        <div className="services-card-main">
                          <div className="services-card-content">
                            <strong className="services-card-title">{service.title}</strong>

                            <span className="services-card-meta">
                              <span className="services-card-price">{formatPrice(service.price)}</span>

                              <span aria-hidden="true">·</span>

                              <span>{formatDuration(service.duration_minutes)}</span>
                            </span>

                            <span className="services-archived-label">Archived</span>
                          </div>

                          <button
                            type="button"
                            className="services-secondary-button"
                            onClick={() => handleRestoreService(service)}
                          >
                            Restore
                          </button>
                        </div>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <div className="services-empty">
                    <p>No archived services.</p>
                  </div>
                )}
              </div>
            </section>
          )}

          {onboarding && (
            <div className="onboarding-actions">
              <button
                type="button"
                className="onboarding-primary"
                disabled={services.length === 0 || showServiceForm || Boolean(errorMessage)}
                onClick={onComplete}
              >
                Continue →
              </button>

              {services.length === 0 && <p className="onboarding-hint">Add at least one service to continue.</p>}
            </div>
          )}
        </>
      )}
    </Container>
  );
}
