
// The token lives in sessionStorage so a login is scoped to the browser tab:
// it survives reloads but is cleared when the tab is closed, forcing a fresh
// login in a new tab.
export function authHeaders() {
  return {
    "Content-Type": "application/json",
    Authorization: `Bearer ${getToken()}`,
  };
}

export function setToken(token) {
  sessionStorage.setItem("token", token);
  // Clear any token left behind by older builds that used localStorage.
  localStorage.removeItem("token");
}

export function getToken() {
  return sessionStorage.getItem("token");
}

export function removeToken() {
  sessionStorage.removeItem("token");
  localStorage.removeItem("token");
}
