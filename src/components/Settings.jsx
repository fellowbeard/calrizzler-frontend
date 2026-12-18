import { Link } from "react-router-dom";

function SettingsIcon({ type }) {
  const paths = {
    profile: (
      <>
        <circle cx="12" cy="8" r="4" />
        <path d="M4 21v-2a8 8 0 0 1 16 0v2" />
      </>
    ),
    hours: (
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="M12 7v5l3 2" />
      </>
    ),
    staff: (
      <>
        <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
        <circle cx="9" cy="7" r="4" />
        <path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" />
      </>
    ),
    business: (
      <>
        <rect x="4" y="3" width="16" height="18" rx="2" />
        <path d="M9 21v-4h6v4M8 7h2M14 7h2M8 12h2M14 12h2" />
      </>
    ),
  };

  return (
    <svg
      width="26"
      height="26"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {paths[type]}
    </svg>
  );
}

function ChevronIcon() {
  return (
    <svg
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="m9 18 6-6-6-6" />
    </svg>
  );
}

export default function Settings({ currentUser }) {
  const isOwner = currentUser?.role === "owner";

  const canEditWorkingHours = isOwner || currentUser?.role === "staff";

  const sections = [
    {
      id: "profile",
      title: "My Profile",
      description: "Personal information, password and profile photo",
      to: "/settings/profile",
      visible: true,
    },
    {
      id: "hours",
      title: "My Working Hours",
      description: "Manage your schedule and availability",
      to: "/settings/my-working-hours",
      visible: canEditWorkingHours,
    },
    {
      id: "staff",
      title: "Staff Management",
      description: "Manage your team, roles and invitations",
      to: "/settings/staff",
      visible: isOwner,
    },
    {
      id: "business",
      title: "Business Information",
      description: "Business details, location and business hours",
      to: "/settings/business",
      visible: true,
    },
  ];

  return (
    <main className="settings-page flex flex-col gap-6 p-6 sm:p-8">
      <header className="settings-page-header">
        <h1 className="m-0 text-3xl font-bold text-heading sm:text-4xl">Settings</h1>

        <p className="settings-page-description">Manage your personal preferences, team and business.</p>
      </header>

      <nav aria-label="Settings sections">
        <ul className="settings-directory">
          {sections
            .filter((section) => section.visible)
            .map((section) => (
              <li key={section.id}>
                <Link to={section.to} className="settings-directory-link">
                  <span className={`settings-directory-icon settings-icon-${section.id}`}>
                    <SettingsIcon type={section.id} />
                  </span>

                  <span className="settings-directory-content">
                    <strong className="settings-directory-title">{section.title}</strong>

                    <span className="settings-directory-description">{section.description}</span>
                  </span>

                  <span className="settings-directory-chevron">
                    <ChevronIcon />
                  </span>
                </Link>
              </li>
            ))}
        </ul>
      </nav>
    </main>
  );
}
