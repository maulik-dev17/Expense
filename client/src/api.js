const API = import.meta.env.VITE_API_URL || "/api/";

let unauthorizedHandler = null;
let handledUnauthorized = false;

export function setUnauthorizedHandler(fn) {
  unauthorizedHandler = fn;
}

export function resetUnauthorizedFlag() {
  handledUnauthorized = false;
}

async function readErrorMessage(res) {
  if (res.status === 429) return "Too many tries. Wait a minute and try again.";
  if (res.status === 403) return "You do not have permission to do that.";
  const isJson = res.headers.get("content-type")?.includes("json");
  if (!isJson) {
    return res.status >= 500
      ? "Something went wrong on the server. Try again."
      : "Unexpected response from the server.";
  }
  try {
    const data = await res.json();
    if (data.non_field_errors) return "Wrong username or password.";
    return (
      data.error ||
      data.detail ||
      Object.entries(data)
        .map(([field, text]) => `${field}: ${[text].flat().join(" ")}`)
        .join(" ")
    );
  } catch {
    return "Something went wrong on the server. Try again.";
  }
}

async function request(url, method = "GET", body, signal) {
  const token = sessionStorage.getItem("token");
  const headers = {};
  if (body) headers["Content-Type"] = "application/json";
  if (token) headers["Authorization"] = `Token ${token}`;

  let res;
  try {
    res = await fetch(url, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
      signal,
    });
  } catch (err) {
    if (err?.name === "AbortError") throw err;
    throw new Error("Cannot reach the server.", { cause: err });
  }

  if (!res.ok) {
    if (res.status === 401 && token && !handledUnauthorized) {
      handledUnauthorized = true;
      sessionStorage.clear();
      if (unauthorizedHandler) {
        unauthorizedHandler();
      }
    }
    throw new Error(await readErrorMessage(res));
  }

  if (res.status === 204) return null;

  const isJson = res.headers.get("content-type")?.includes("json");
  if (!isJson) throw new Error("Unexpected response from the server.");
  try {
    return await res.json();
  } catch {
    throw new Error("Unexpected response from the server.");
  }
}

export async function login(username, password) {
  sessionStorage.clear();
  resetUnauthorizedFlag();
  const data = await request(API + "login/", "POST", { username, password });
  sessionStorage.setItem("token", data.token);
  return { username: data.username, is_admin: Boolean(data.is_admin) };
}

export async function logout() {
  try {
    await request(API + "logout/", "POST");
  } finally {
    sessionStorage.clear();
    resetUnauthorizedFlag();
  }
}

export const getMe = (signal) => request(API + "me/", "GET", undefined, signal);
export const getMeta = (signal) => request(API + "meta/", "GET", undefined, signal);

const resourceUrl = (path, id) => `${API}${path}/${id ? `${id}/` : ""}`;
export const list = (path, signal) => request(resourceUrl(path), "GET", undefined, signal);
export const save = (path, id, data) => request(resourceUrl(path, id), id ? "PATCH" : "POST", data);
export const remove = (path, id) => request(resourceUrl(path, id), "DELETE");
