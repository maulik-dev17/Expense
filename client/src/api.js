const API = "/api/";

async function message(res) {
  if (res.status === 429) return "Too many tries. Wait a minute and try again.";
  const isJson = res.headers.get("content-type")?.includes("json");
  if (!isJson) return "Something went wrong on the server. Try again.";
  const data = await res.json();
  if (data.non_field_errors) return "Wrong username or password.";
  return data.error || data.detail ||
    Object.entries(data).map(([field, text]) => `${field}: ${[text].flat().join(" ")}`).join(" ");
}

async function request(url, method = "GET", body) {
  const token = sessionStorage.getItem("token");
  const headers = {};
  if (body) headers["Content-Type"] = "application/json";
  if (token) headers["Authorization"] = `Token ${token}`;

  const res = await fetch(url, { method, headers, body: body && JSON.stringify(body) });
  if (!res.ok) {
    if (res.status === 401 && token) {
      sessionStorage.clear(); // token is no longer valid
      window.location.reload();
    }
    throw new Error(await message(res));
  }
  return res.status === 204 ? null : res.json();
}

export async function login(username, password) {
  sessionStorage.clear();
  const data = await request(API + "login/", "POST", { username, password });
  sessionStorage.setItem("token", data.token);
}
export async function logout() {
  try {
    await request(API + "logout/", "POST");
  } finally {
    sessionStorage.clear();
  }
}

const url = (path, id) => `${API}${path}/${id ? `${id}/` : ""}`;
export const list = (path) => request(url(path));
export const save = (path, id, data) => request(url(path, id), id ? "PATCH" : "POST", data);
export const remove = (path, id) => request(url(path, id), "DELETE");
