import "./App.css";
import { useEffect, useState } from "react";
import { Routes, Route, useLocation, Navigate } from "react-router-dom";

import Register from "./components/Register.jsx";
import Onboarding from "./components/Onboarding.jsx";
import UserDashboard from "./components/UserDashboard.jsx";
import Login from "./components/Login.jsx";
import ClientCard from "./components/ClientCard.jsx";
import NewClient from "./components/forms/NewClient.jsx";
import NewAppointment from "./components/forms/NewAppointment.jsx";
import ClientsList from "./components/ClientsList.jsx";
import ServicesList from "./components/ServicesList.jsx";
import ResourcesList from "./components/ResourcesList.jsx";
import AppointmentsList from "./components/AppointmentsList.jsx";
import AccountSettings from "./components/AccountSettings.jsx";
import AcceptInvitation from "./components/AcceptInvitation.jsx";
import ForgotPassword from "./components/ForgotPassword.jsx";
import ResetPassword from "./components/ResetPassword.jsx";
import GooeyMenu from "./components/GooeyMenu.jsx";
import Settings from "./components/Settings.jsx";
import BusinessInformation from "./components/BusinessInformation.jsx";
import BusinessHours from "./components/BusinessHours.jsx";
import StaffManagement from "./components/StaffManagement.jsx";
import MyWorkingHours from "./components/MyWorkingHours.jsx";
import MyProfile from "./components/MyProfile.jsx";
import Search from "./components/Search.jsx";

import { apiFetch } from "./utils/api.js";
import { getToken, removeToken } from "./utils/auth.js";

function App() {
  const [currentUser, setCurrentUser] = useState(null);
  const [currentAccount, setCurrentAccount] = useState(null);
  const [isAuthLoading, setIsAuthLoading] = useState(() => Boolean(getToken()));
  const [accountError, setAccountError] = useState("");
  const [accountRetry, setAccountRetry] = useState(0);

  const location = useLocation();
  const isOwner = currentUser?.role === "owner";

  const hasCurrentAccount = currentAccount !== null && currentAccount.id === currentUser?.account_id;

  const requiresOnboarding = isOwner && hasCurrentAccount && currentAccount.onboarding_required === true;

  const isRecoveryPage = ["/accept-invitation", "/forgot-password", "/reset-password"].includes(location.pathname);

  const isPublicAuthPage = isRecoveryPage || ["/", "/register"].includes(location.pathname);

  const isOnboardingPage = location.pathname === "/onboarding";

  useEffect(() => {
    const token = getToken();

    if (!token) {
      return;
    }

    apiFetch("/api/v1/me")
      .then((user) => {
        setCurrentUser(user);
      })
      .catch(() => {
        removeToken();
        setCurrentUser(null);
        setCurrentAccount(null);
      })
      .finally(() => {
        setIsAuthLoading(false);
      });
  }, []);

  useEffect(() => {
    if (!currentUser) {
      return;
    }

    let active = true;

    apiFetch("/api/v1/account")
      .then((account) => {
        if (!active) return;

        setCurrentAccount(account);
        setAccountError("");
      })
      .catch((error) => {
        if (!active) return;

        setCurrentAccount(null);
        setAccountError(error.message || "Unable to load your business.");
      });

    return () => {
      active = false;
    };
  }, [currentUser, accountRetry]);

  if (isAuthLoading && !isRecoveryPage) {
    return <p>Loading...</p>;
  }

  if (currentUser && !hasCurrentAccount && !isRecoveryPage) {
    if (accountError) {
      return (
        <main>
          <p role="alert">{accountError}</p>

          <button
            type="button"
            onClick={() => {
              setAccountError("");
              setAccountRetry((current) => current + 1);
            }}
          >
            Try Again
          </button>

          <button
            type="button"
            onClick={() => {
              removeToken();
              setCurrentUser(null);
              setCurrentAccount(null);
              setAccountError("");
            }}
          >
            Log Out
          </button>
        </main>
      );
    }

    return <p>Loading your business...</p>;
  }

  if (requiresOnboarding && !isOnboardingPage && !isRecoveryPage) {
    return <Navigate to="/onboarding" replace />;
  }

  if (currentUser && !requiresOnboarding && isOnboardingPage) {
    return <Navigate to="/userdashboard" replace />;
  }

  if (currentUser && (location.pathname === "/" || location.pathname === "/register")) {
    return <Navigate to="/userdashboard" replace />;
  }

  return (
    <>
      {currentUser && !isPublicAuthPage && !isOnboardingPage && (
        <GooeyMenu currentUser={currentUser} setCurrentUser={setCurrentUser} setCurrentAccount={setCurrentAccount} />
      )}

      <Routes>
        <Route path="/" element={<Login setCurrentUser={setCurrentUser} />} />

        <Route path="/register" element={<Register setCurrentUser={setCurrentUser} />} />

        <Route
          path="/onboarding"
          element={
            currentUser && requiresOnboarding ? (
              <Onboarding
                key={currentUser.account_id}
                currentUser={currentUser}
                currentAccount={currentAccount}
                setCurrentUser={setCurrentUser}
                setCurrentAccount={setCurrentAccount}
              />
            ) : (
              <Navigate to="/" replace />
            )
          }
        />

        <Route
          path="/userdashboard"
          element={
            currentUser ? (
              <UserDashboard currentUser={currentUser} currentAccount={currentAccount} />
            ) : (
              <p>Please log in first.</p>
            )
          }
        />

        <Route
          path="/appointments"
          element={
            currentUser ? (
              <AppointmentsList currentUser={currentUser} currentAccount={currentAccount} />
            ) : (
              <p>Please log in first.</p>
            )
          }
        />

        <Route
          path="/appointments/new"
          element={
            currentUser ? (
              <NewAppointment currentUser={currentUser} currentAccount={currentAccount} />
            ) : (
              <p>Please log in first.</p>
            )
          }
        />

        <Route
          path="/clients/:id"
          element={
            currentUser ? (
              <ClientCard currentUser={currentUser} currentAccount={currentAccount} />
            ) : (
              <p>Please log in first.</p>
            )
          }
        />

        <Route
          path="/clients/new"
          element={currentUser ? <NewClient currentUser={currentUser} /> : <p>Please log in first.</p>}
        />

        <Route path="/clients" element={currentUser ? <ClientsList /> : <p>Please log in first.</p>} />

        <Route
          path="/services"
          element={currentUser ? <ServicesList currentUser={currentUser} /> : <p>Please log in first.</p>}
        />

        <Route
          path="/resources"
          element={currentUser ? <ResourcesList currentUser={currentUser} /> : <p>Please log in first.</p>}
        />

        <Route
          path="/account/settings"
          element={
            currentUser && isOwner ? (
              <AccountSettings
                currentUser={currentUser}
                currentAccount={currentAccount}
                setCurrentAccount={setCurrentAccount}
              />
            ) : (
              <p>You do not have permission to access account settings.</p>
            )
          }
        />

        <Route
          path="/settings/business"
          element={
            currentUser ? (
              <BusinessInformation currentUser={currentUser} setCurrentAccount={setCurrentAccount} />
            ) : (
              <p>Please log in first.</p>
            )
          }
        />

        <Route
          path="/settings/business-hours"
          element={
            currentUser?.role === "owner" ? (
              <main>
                <BusinessHours currentUser={currentUser} />
              </main>
            ) : (
              <p>You do not have permission to edit business hours.</p>
            )
          }
        />

        <Route
          path="/settings/my-working-hours"
          element={
            currentUser?.role === "owner" || currentUser?.role === "staff" ? (
              <MyWorkingHours currentUser={currentUser} />
            ) : (
              <p>You do not have permission to manage working hours.</p>
            )
          }
        />

        <Route
          path="/settings"
          element={currentUser ? <Settings currentUser={currentUser} /> : <p>Please log in first.</p>}
        />

        <Route
          path="/settings/staff"
          element={
            currentUser?.role === "owner" ? (
              <StaffManagement currentUser={currentUser} />
            ) : (
              <p>You do not have permission to manage staff.</p>
            )
          }
        />

        <Route
          path="/settings/profile"
          element={
            currentUser?.role === "owner" || currentUser?.role === "staff" ? (
              <MyProfile currentUser={currentUser} setCurrentUser={setCurrentUser} />
            ) : (
              <p>You do not have permission to access this profile.</p>
            )
          }
        />

        <Route
          path="/search"
          element={currentUser ? <Search currentAccount={currentAccount} /> : <p>Please log in first.</p>}
        />

        <Route path="/accept-invitation" element={<AcceptInvitation />} />

        <Route path="/forgot-password" element={<ForgotPassword />} />

        <Route path="/reset-password" element={<ResetPassword />} />
      </Routes>
    </>
  );
}

export default App;
