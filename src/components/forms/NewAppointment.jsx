import { useSearchParams } from "react-router-dom";

import AppointmentForm from "./AppointmentForm.jsx";

export default function NewAppointment({ currentUser, currentAccount }) {
  const [searchParams] = useSearchParams();

  const clientId = searchParams.get("client_id") || "";

  return (
    <main className="appointments-page new-appointment-page flex flex-col gap-6 p-6 sm:p-8">
      <AppointmentForm currentUser={currentUser} currentAccount={currentAccount} initialClientId={clientId} />
    </main>
  );
}
