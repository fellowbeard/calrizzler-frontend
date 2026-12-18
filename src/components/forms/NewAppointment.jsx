import { useSearchParams } from "react-router-dom";

import AppointmentForm from "./AppointmentForm.jsx";

export default function NewAppointment({ currentUser, currentAccount }) {
  const [searchParams] = useSearchParams();

  const clientId = searchParams.get("client_id") || "";

  return (
    <main className="app-page appointments-page new-appointment-page">
      <AppointmentForm currentUser={currentUser} currentAccount={currentAccount} initialClientId={clientId} />
    </main>
  );
}
