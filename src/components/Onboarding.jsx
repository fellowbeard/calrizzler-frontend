import { useEffect, useRef, useState } from "react";

import BusinessInformation from "./BusinessInformation.jsx";
import BusinessHours from "./BusinessHours.jsx";
import ResourcesList from "./ResourcesList.jsx";
import ServicesList from "./ServicesList.jsx";
import InviteUser from "./InviteUser.jsx";
import LogOut from "./LogOut.jsx";

import { apiFetch } from "../utils/api.js";

const STEPS = [
  {
    title: "Welcome",
  },
  {
    title: "Business Information",
    description: "Tell us a little more about your business.",
  },
  {
    title: "Business Hours",
    description: "Let us know when your business is open.",
  },
  {
    title: "Spaces",
    description: "Add the spaces or equipment used for appointments.",
  },
  {
    title: "Services",
    description: "Add the services your business offers.",
  },
  {
    title: "Invite Your Team",
    description: "Bring your team on board, or do this later.",
  },
  {
    title: "You're All Set!",
    description: "You're ready to start using Calrizzler.",
  },
];

export default function Onboarding({ currentUser, currentAccount, setCurrentUser, setCurrentAccount }) {
  const step = currentAccount?.onboarding_step;

  const [isAdvancing, setIsAdvancing] = useState(false);
  const [error, setError] = useState("");

  const advancingRef = useRef(false);
  const headingRef = useRef(null);

  useEffect(() => {
    window.scrollTo({ top: 0 });
    headingRef.current?.focus({ preventScroll: true });
  }, [step]);

  async function nextStep() {
    if (advancingRef.current) return;

    advancingRef.current = true;
    setIsAdvancing(true);
    setError("");

    try {
      const account = await apiFetch("/api/v1/account/advance_onboarding", {
        method: "PATCH",
        body: JSON.stringify({
          current_step: step,
        }),
      });

      setCurrentAccount(account);
    } catch (error) {
      if (error.code === "onboarding_step_mismatch" || error.code === "onboarding_already_completed") {
        try {
          const account = await apiFetch("/api/v1/account");

          setCurrentAccount(account);

          if (account.onboarding_step === step) {
            setError("Unable to advance onboarding. Please try again.");
          }
        } catch (refreshError) {
          setError(refreshError.message || "Unable to refresh your onboarding progress.");
        }
      } else {
        setError(error.message || "Unable to save your onboarding progress.");
      }
    } finally {
      advancingRef.current = false;
      setIsAdvancing(false);
    }
  }

  if (!currentAccount) {
    return (
      <main>
        <p>Loading your business...</p>
      </main>
    );
  }

  if (!Number.isInteger(step) || !STEPS[step]) {
    return (
      <main>
        <p role="alert">Unable to load your onboarding step.</p>

        <LogOut setCurrentUser={setCurrentUser} setCurrentAccount={setCurrentAccount} />
      </main>
    );
  }

  function renderStep() {
    switch (step) {
      case 0:
        return (
          <div className="onboarding-welcome">
            <p>
              Your account for <strong>{currentAccount.business_name}</strong> is ready.
            </p>

            <p>We'll walk you through a few simple steps to get your business up and running.</p>

            <ul className="onboarding-checklist">
              <li>Personalize your business</li>
              <li>Set your business hours</li>
              <li>Add your spaces</li>
              <li>Create your services</li>
              <li>Invite your team</li>
            </ul>

            <button type="button" className="onboarding-primary" onClick={nextStep} disabled={isAdvancing}>
              Let's Get Started →
            </button>
          </div>
        );

      case 1:
        return (
          <BusinessInformation
            currentUser={currentUser}
            setCurrentAccount={setCurrentAccount}
            onboarding
            onComplete={nextStep}
          />
        );

      case 2:
        return <BusinessHours currentUser={currentUser} onboarding onComplete={nextStep} />;

      case 3:
        return <ResourcesList currentUser={currentUser} onboarding onComplete={nextStep} />;

      case 4:
        return <ServicesList currentUser={currentUser} onboarding onComplete={nextStep} />;

      case 5:
        return <InviteUser onboarding onComplete={nextStep} />;

      case 6:
        return (
          <div className="onboarding-welcome">
            <p>
              <strong>{currentAccount.business_name}</strong> is set up and ready to go.
            </p>

            <p>You can now start adding clients, scheduling appointments, and managing your business.</p>

            <button type="button" className="onboarding-primary" onClick={nextStep} disabled={isAdvancing}>
              Go to My Dashboard →
            </button>
          </div>
        );

      default:
        return null;
    }
  }

  return (
    <div className="onboarding-page">
      <header className="onboarding-header">
        <span className="onboarding-brand">calrizzler.</span>

        <div className="onboarding-header-actions">
          <span className="onboarding-step-count">
            Step {step + 1} of {STEPS.length}
          </span>

          <fieldset className="onboarding-logout" disabled={isAdvancing}>
            <LogOut setCurrentUser={setCurrentUser} setCurrentAccount={setCurrentAccount} />
          </fieldset>
        </div>
      </header>

      <div
        className="onboarding-progress"
        role="progressbar"
        aria-label="Onboarding progress"
        aria-valuemin={0}
        aria-valuemax={STEPS.length}
        aria-valuenow={step + 1}
      >
        {STEPS.map((item, index) => (
          <span
            key={item.title}
            className={index <= step ? "onboarding-progress-segment is-active" : "onboarding-progress-segment"}
          />
        ))}
      </div>

      <section className="onboarding-card" aria-busy={isAdvancing}>
        <div className="onboarding-step-header">
          <h1 ref={headingRef} tabIndex={-1}>
            {step === 0 ? `Welcome to Calrizzler, ${currentUser.first_name}!` : STEPS[step].title}
          </h1>

          {STEPS[step].description && <p>{STEPS[step].description}</p>}
        </div>

        {error && (
          <div className="onboarding-actions">
            <p role="alert">{error}</p>

            <button type="button" className="onboarding-primary" onClick={nextStep} disabled={isAdvancing}>
              Retry Continue
            </button>
          </div>
        )}

        {isAdvancing && <p role="status">Saving your progress...</p>}

        <fieldset className="onboarding-step-content" disabled={isAdvancing}>
          {renderStep()}
        </fieldset>
      </section>
    </div>
  );
}
