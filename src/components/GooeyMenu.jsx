import { useEffect, useId, useRef, useState } from "react";

import { NavLink } from "react-router-dom";

import LogOut from "./LogOut.jsx";

function SearchIcon() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <circle cx="11" cy="11" r="7" />
      <path d="m16 16 5 5" />
    </svg>
  );
}

function SettingsIcon() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8Z" />
      <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.08A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.08A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.08A1.65 1.65 0 0 0 15 4.6a1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.08A1.65 1.65 0 0 0 19.4 15Z" />
    </svg>
  );
}

function LogoutIcon() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M12 3h7a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-7" />
      <path d="M15 12H3 M8 7l-5 5 5 5" />
    </svg>
  );
}

export default function GooeyMenu({ setCurrentUser, setCurrentAccount }) {
  const [isOpen, setIsOpen] = useState(false);

  const menuRef = useRef(null);
  const toggleRef = useRef(null);

  const titleId = useId();
  const itemsId = useId();

  const menuItems = [
    {
      label: "Dashboard",
      icon: "D",
      to: "/userdashboard",
    },
    {
      label: "Search",
      icon: <SearchIcon />,
      to: "/search",
    },
    {
      label: "Appointments",
      icon: "A",
      to: "/appointments",
    },
    {
      label: "Clients",
      icon: "C",
      to: "/clients",
    },
    {
      label: "Services",
      icon: "S",
      to: "/services",
    },
    {
      label: "Spaces",
      icon: "R",
      to: "/resources",
    },
    {
      label: "Settings",
      icon: <SettingsIcon />,
      to: "/settings",
    },
  ];

  const logoutIndex = menuItems.length;
  const menuCount = menuItems.length + 1;

  useEffect(() => {
    if (!isOpen) return;

    function handleKeyDown(event) {
      if (event.key === "Escape") {
        event.preventDefault();

        setIsOpen(false);
        toggleRef.current?.focus();

        return;
      }

      if (event.key !== "Tab") return;

      const focusableElements = Array.from(
        menuRef.current?.querySelectorAll("button:not([disabled]), a[href]") || []
      ).filter((element) => element.tabIndex >= 0);

      const firstElement = focusableElements[0];
      const lastElement = focusableElements[focusableElements.length - 1];

      if (!firstElement || !lastElement) return;

      if (event.shiftKey && document.activeElement === firstElement) {
        event.preventDefault();
        lastElement.focus();
      } else if (!event.shiftKey && document.activeElement === lastElement) {
        event.preventDefault();
        firstElement.focus();
      }
    }

    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen]);

  function closeMenu() {
    setIsOpen(false);
    toggleRef.current?.focus();
  }

  return (
    <>
      <nav
        ref={menuRef}
        className={`gooey-menu ${isOpen ? "gooey-menu--open" : ""}`}
        aria-labelledby={titleId}
        style={{
          "--menu-count": menuCount,
        }}
      >
        <span id={titleId} className="visually-hidden">
          Main navigation
        </span>

        {/* Preserve the original gooey SVG filter */}
        <svg className="gooey-menu__filter" aria-hidden="true" focusable="false">
          <defs>
            <filter id="calrizzler-goo" x="-50%" y="-20%" width="200%" height="140%" colorInterpolationFilters="sRGB">
              <feGaussianBlur in="SourceGraphic" stdDeviation="6" result="blur" />

              <feColorMatrix
                in="blur"
                mode="matrix"
                values="
                  1 0 0 0 0
                  0 1 0 0 0
                  0 0 1 0 0
                  0 0 0 20 -9
                "
                result="goo"
              />

              <feBlend in="SourceGraphic" in2="goo" />
            </filter>
          </defs>
        </svg>

        {/* Preserve the animated connected shapes */}
        <div className="gooey-menu__shapes" aria-hidden="true">
          {Array.from({ length: menuCount }).map((_, index) => (
            <span
              key={index}
              className="gooey-menu__shape"
              style={{
                "--index": index,
              }}
            />
          ))}
        </div>

        {/* Hamburger toggle */}
        <button
          ref={toggleRef}
          type="button"
          className="gooey-menu__toggle"
          aria-label={isOpen ? "Close navigation menu" : "Open navigation menu"}
          aria-expanded={isOpen}
          aria-controls={itemsId}
          onClick={() => setIsOpen((current) => !current)}
        >
          <span className="gooey-menu__hamburger" aria-hidden="true">
            <span />
            <span />
            <span />
          </span>
        </button>

        {/* Navigation items */}
        <div id={itemsId} className="gooey-menu__items" aria-hidden={!isOpen} inert={!isOpen}>
          {menuItems.map((item, index) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) => `gooey-menu__item ${isActive ? "gooey-menu__item--active" : ""}`}
              style={{
                "--index": index,
              }}
              tabIndex={isOpen ? 0 : -1}
              onClick={closeMenu}
            >
              <span className="gooey-menu__icon" aria-hidden="true">
                {item.icon}
              </span>

              <span className="gooey-menu__label">{item.label}</span>
            </NavLink>
          ))}

          {/* Logout */}
          <div
            className="gooey-menu__item gooey-menu__logout"
            style={{
              "--index": logoutIndex,
            }}
            onClick={closeMenu}
          >
            <span className="gooey-menu__icon" aria-hidden="true">
              <LogoutIcon />
            </span>

            <div className="gooey-menu__logout-control">
              <LogOut setCurrentUser={setCurrentUser} setCurrentAccount={setCurrentAccount} />
            </div>
          </div>
        </div>
      </nav>

      {/* Responsive backdrop */}
      {isOpen && (
        <button
          type="button"
          className="gooey-menu__backdrop"
          aria-label="Close navigation menu"
          tabIndex={-1}
          onClick={closeMenu}
        />
      )}
    </>
  );
}
