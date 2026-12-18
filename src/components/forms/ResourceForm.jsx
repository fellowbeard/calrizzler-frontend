import { useRef, useState } from "react";

import { apiFetch } from "../../utils/api.js";

const BLANK_RESOURCE = {
  name: "",
};

export default function ResourceForm({
  existingResource = null,
  onResourceCreated,
  onResourceUpdated,
  onResourceDeleted,
  onCancel,
}) {
  const isEditing = Boolean(existingResource);

  const [resource, setResource] = useState({
    name: existingResource?.name || "",
  });

  const [error, setError] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const requestRef = useRef(false);

  const isBusy = isSaving || isDeleting;

  function handleChange(event) {
    const { name, value } = event.target;

    setResource((previous) => ({
      ...previous,
      [name]: value,
    }));

    setError("");
  }

  async function handleSubmit(event) {
    event.preventDefault();

    if (requestRef.current) return;

    requestRef.current = true;
    setIsSaving(true);
    setError("");

    const url = isEditing ? `/api/v1/resources/${existingResource.id}` : "/api/v1/resources";

    const method = isEditing ? "PATCH" : "POST";

    try {
      const savedResource = await apiFetch(url, {
        method,
        body: JSON.stringify({
          resource,
        }),
      });

      if (isEditing) {
        onResourceUpdated?.(savedResource);
      } else {
        onResourceCreated?.(savedResource);
        setResource(BLANK_RESOURCE);
      }
    } catch (requestError) {
      const nameErrors = requestError.validationErrors?.filter((validationError) => validationError.field === "name");

      if (nameErrors?.length) {
        setError(
          nameErrors
            .map(({ message }) =>
              message === "has already been taken" ? "A space with this name already exists." : `Space name ${message}.`
            )
            .join(" ")
        );
      } else {
        setError(requestError.validationErrors?.[0]?.message || requestError.message || "Space could not be saved.");
      }
    } finally {
      requestRef.current = false;
      setIsSaving(false);
    }
  }

  async function handleDelete() {
    if (!existingResource || requestRef.current) return;

    requestRef.current = true;
    setIsDeleting(true);
    setError("");

    try {
      await apiFetch(`/api/v1/resources/${existingResource.id}`, {
        method: "DELETE",
      });

      onResourceDeleted?.(existingResource.id);
      setResource(BLANK_RESOURCE);
    } catch (requestError) {
      setError(requestError.message || "Space could not be deleted.");
    } finally {
      requestRef.current = false;
      setIsDeleting(false);
    }
  }

  return (
    <form className="space-form" onSubmit={handleSubmit} aria-busy={isBusy}>
      <h3 className="space-form-title">{isEditing ? "Edit Space" : "New Space"}</h3>

      <div className="space-form-field">
        <label htmlFor="resource-name">Space Name</label>

        <input
          id="resource-name"
          name="name"
          value={resource.name}
          onChange={handleChange}
          placeholder="Chair 1, Room A, Booth 2"
          disabled={isBusy}
          aria-describedby={error ? "space-form-error" : undefined}
        />
      </div>

      {error && (
        <p id="space-form-error" className="space-form-error" role="alert">
          {error}
        </p>
      )}

      <div className="space-form-actions">
        {isEditing && (
          <button type="button" className="space-form-delete" onClick={handleDelete} disabled={isBusy}>
            {isDeleting ? "Deleting..." : "Delete Space"}
          </button>
        )}

        <div className="space-form-save-actions">
          {onCancel && (
            <button type="button" className="space-form-secondary" onClick={onCancel} disabled={isBusy}>
              Cancel
            </button>
          )}

          <button type="submit" className="space-form-primary" disabled={isBusy}>
            {isSaving ? "Saving..." : isEditing ? "Update Space" : "Save Space"}
          </button>
        </div>
      </div>
    </form>
  );
}
