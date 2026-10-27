// Small helper to call our backend. Every request goes to /api/... and
// Vite forwards it to the Express server (see vite.config.js).
export async function apiRequest(method, path, body) {
  const response = await fetch("/api" + path, {
    method: method,
    headers: { "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });

  const data = await response.json();

  // If the server answered with an error status, throw its message
  // so the page can show it to the user.
  if (!response.ok) {
    throw new Error(data.message || "Something went wrong");
  }
  return data;
}
