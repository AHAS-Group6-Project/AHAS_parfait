// Small helper to call our backend. Every request goes to /api/... and
// Vite forwards it to the Express server (see vite.config.js).
export async function apiRequest(method, path, body) {
  let response;
  let data;
  try {
    response = await fetch("/api" + path, {
      method: method,
      headers: { "Content-Type": "application/json" },
      body: body ? JSON.stringify(body) : undefined,
    });
    data = await response.json();
  } catch {
    // No answer, or an answer that isn't JSON: the backend is not running or not reachable.
    throw new Error("Cannot reach the server. Check that the backend is running, then try again.");
  }

  // If the server answered with an error status, throw its message
  // so the page can show it to the user.
  if (!response.ok) {
    throw new Error(data.message || "Something went wrong");
  }
  return data;
}
