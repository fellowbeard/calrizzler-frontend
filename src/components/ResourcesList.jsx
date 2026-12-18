import { useEffect, useState } from "react";

import { apiFetch } from "../utils/api.js";
import ResourceForm from "./forms/ResourceForm.jsx";
import { EditIcon, PlusIcon } from "./icons.jsx";

export default function ResourcesList({ currentUser, onboarding = false, onComplete }) {
  const [resources, setResources] = useState([]);
  const [errorMessage, setErrorMessage] = useState("");
  const [isLoading, setIsLoading] = useState(true);

  const [showResourceForm, setShowResourceForm] = useState(false);
  const [editingResource, setEditingResource] = useState(null);

  const isOwner = currentUser?.role === "owner";

  useEffect(() => {
    let active = true;

    apiFetch("/api/v1/resources")
      .then((data) => {
        if (!active) return;

        setResources(data);
        setErrorMessage("");
      })
      .catch((error) => {
        if (!active) return;

        setResources([]);
        setErrorMessage(error.message);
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

  function handleNewResource() {
    if (showResourceForm && !editingResource) {
      handleCancelResource();
      return;
    }

    setEditingResource(null);
    setShowResourceForm(true);
  }

  function handleCancelResource() {
    setEditingResource(null);
    setShowResourceForm(false);
  }

  function handleEditResource(resource) {
    setEditingResource(resource);
    setShowResourceForm(true);
  }

  function handleResourceCreated(createdResource) {
    setResources((currentResources) => [...currentResources, createdResource]);

    handleCancelResource();
  }

  function handleResourceUpdated(updatedResource) {
    setResources((currentResources) =>
      currentResources.map((resource) => (resource.id === updatedResource.id ? updatedResource : resource))
    );

    handleCancelResource();
  }

  function handleResourceDeleted(deletedResourceId) {
    setResources((currentResources) => currentResources.filter((resource) => resource.id !== deletedResourceId));

    handleCancelResource();
  }

  const Container = onboarding ? "div" : "main";

  return (
    <Container
      className={onboarding ? "spaces-page spaces-page-onboarding" : "app-page spaces-page"}
    >
      <header className="spaces-page-header">
        {!onboarding && <h1 className="m-0 text-3xl font-bold text-heading sm:text-4xl">Spaces</h1>}

        {isOwner && !isLoading && (
          <button
            type="button"
            className="spaces-new-button"
            onClick={handleNewResource}
            aria-expanded={showResourceForm && !editingResource}
          >
            {showResourceForm && !editingResource ? (
              "Cancel"
            ) : (
              <>
                <PlusIcon size={22} strokeWidth={2.5} />
                New Space
              </>
            )}
          </button>
        )}
      </header>

      {errorMessage && (
        <p className="spaces-error" role="alert">
          {errorMessage}
        </p>
      )}

      {isLoading ? (
        <p className="spaces-loading" role="status">
          Loading spaces...
        </p>
      ) : (
        <>
          {isOwner && showResourceForm && (
            <ResourceForm
              key={editingResource?.id || "new"}
              existingResource={editingResource}
              onResourceCreated={handleResourceCreated}
              onResourceUpdated={handleResourceUpdated}
              onResourceDeleted={handleResourceDeleted}
              onCancel={handleCancelResource}
            />
          )}

          {!errorMessage && (
            <>
              <p className="spaces-count" role="status">
                {resources.length} {resources.length === 1 ? "space" : "spaces"}
              </p>

              {resources.length > 0 ? (
                <ul className="spaces-directory">
                  {resources.map((resource) => (
                    <li key={resource.id} className="spaces-card">
                      <strong className="spaces-card-title">{resource.name}</strong>

                      {isOwner && (
                        <button
                          type="button"
                          className="spaces-edit-button"
                          onClick={() => handleEditResource(resource)}
                          aria-label={`Edit ${resource.name}`}
                        >
                          <EditIcon size={18} />
                          Edit
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="spaces-empty">
                  <p>No spaces yet.</p>
                </div>
              )}
            </>
          )}

          {onboarding && (
            <div className="onboarding-actions">
              <button
                type="button"
                className="onboarding-primary"
                disabled={resources.length === 0 || showResourceForm || Boolean(errorMessage)}
                onClick={onComplete}
              >
                Continue →
              </button>

              {resources.length === 0 && <p className="onboarding-hint">Add at least one space to continue.</p>}
            </div>
          )}
        </>
      )}
    </Container>
  );
}
