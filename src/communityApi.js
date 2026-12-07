const API_BASE = (import.meta.env.VITE_API_BASE_URL || "https://anime-night.cidkageno2006129.workers.dev").replace(/\/$/, "");
const CLIENT_KEY = "anime-night-client-id";
const NAME_KEY = "anime-night-display-name";
const LEGACY_STORE = "anime-night-community-v1";
const AUTH_TOKEN_KEY = "anime-night-auth-token";
const AUTH_USER_KEY = "anime-night-auth-user";

function getClientId() {
  let id = localStorage.getItem(CLIENT_KEY);
  if (!id) {
    id = globalThis.crypto?.randomUUID?.() || `client-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    localStorage.setItem(CLIENT_KEY, id);
  }
  return id;
}

export function getStoredAccount() {
  try { return JSON.parse(localStorage.getItem(AUTH_USER_KEY) || "null"); }
  catch { return null; }
}
export function getAuthToken() { return localStorage.getItem(AUTH_TOKEN_KEY) || ""; }
function saveAuthSession(result) {
  localStorage.setItem(AUTH_TOKEN_KEY, result.token);
  localStorage.setItem(AUTH_USER_KEY, JSON.stringify(result.user));
  localStorage.setItem(NAME_KEY, result.user.username);
  return result.user;
}
export function clearAuthSession() {
  localStorage.removeItem(AUTH_TOKEN_KEY);
  localStorage.removeItem(AUTH_USER_KEY);
}

export function getCommunityIdentity(displayName) {
  const account = getStoredAccount();
  if (account?.id) return { clientId: account.id, displayName: account.username };
  const savedName = String(displayName || localStorage.getItem(NAME_KEY) || "").trim();
  if (savedName) localStorage.setItem(NAME_KEY, savedName);
  return { clientId: getClientId(), displayName: savedName || "Anime Night User" };
}

export async function apiRequest(path, { method = "GET", body, query } = {}) {
  const url = new URL(`${API_BASE}/api${path}`, window.location.origin);
  if (query) for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null) url.searchParams.set(key, String(value));
  }
  const token = getAuthToken();
  const headers = {};
  if (body) headers["Content-Type"] = "application/json";
  if (token) headers.Authorization = `Bearer ${token}`;
  const response = await fetch(url, {
    method, headers: Object.keys(headers).length ? headers : undefined,
    body: body ? JSON.stringify(body) : undefined
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload.error || `API request failed (${response.status})`);
  return payload;
}

export async function registerAccount({ email, username, password }) {
  const result = await apiRequest("/auth/register", {
    method: "POST",
    body: { email, username, password, legacyClientId: getClientId() }
  });
  return saveAuthSession(result);
}
export async function loginAccount({ identifier, password }) {
  const result = await apiRequest("/auth/login", {
    method: "POST",
    body: { identifier, password, legacyClientId: getClientId() }
  });
  return saveAuthSession(result);
}
export async function logoutAccount() {
  try { if (getAuthToken()) await apiRequest("/auth/logout", { method: "POST", body: {} }); }
  finally { clearAuthSession(); }
}
export async function refreshAccount() {
  if (!getAuthToken()) return null;
  try {
    const result = await apiRequest("/auth/me");
    localStorage.setItem(AUTH_USER_KEY, JSON.stringify(result.user));
    return result.user;
  } catch {
    clearAuthSession();
    return null;
  }
}

export async function migrateLegacyCommunity(displayName, watchlist = []) {
  const key = "anime-night-api-migrated-v1";
  if (localStorage.getItem(key)) return { success: true, skipped: true };
  let legacy = {};
  try { legacy = JSON.parse(localStorage.getItem(LEGACY_STORE) || "{}"); } catch {}
  const identity = getCommunityIdentity(displayName);
  const result = await apiRequest("/migrate", {
    method: "POST",
    body: {
      ...identity,
      groups: Array.isArray(legacy.groups) ? legacy.groups : [],
      topics: Array.isArray(legacy.topics) ? legacy.topics : [],
      animeComments: legacy.animeComments || {},
      watchlist
    }
  });
  localStorage.setItem(key, "1");
  return result;
}

export const accountApi = {
  summary: () => apiRequest("/account/summary"),
  updateProfile: profile => apiRequest("/account/profile", { method: "PATCH", body: typeof profile === "string" ? { displayName: profile } : profile }),
  preferences: () => apiRequest("/account/preferences"),
  updatePreferences: preferences => apiRequest("/account/preferences", { method: "PATCH", body: preferences }),
  adminOverview: () => apiRequest("/admin/overview"),
  adminUsers: () => apiRequest("/admin/users"),
  updateUser: (id, changes) => apiRequest(`/admin/users/${encodeURIComponent(id)}`, { method: "PATCH", body: changes }),
  content: kind => apiRequest("/admin/content", { query: { kind, limit: 75 } }),
  deleteContent: (kind, id) => apiRequest(`/admin/content/${encodeURIComponent(kind)}/${encodeURIComponent(id)}`, { method: "DELETE", body: {} }),
  audit: () => apiRequest("/admin/audit"),
  emailOutbox: () => apiRequest("/admin/email-outbox")
};


async function uploadRequest(path, formData) {
  const token = getAuthToken();
  const headers = token ? { Authorization: `Bearer ${token}` } : {};
  const response = await fetch(`${API_BASE}/api${path}`, { method: "POST", headers, body: formData });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload.error || `Upload failed (${response.status})`);
  return payload;
}

const addMediaOrigin = result => ({ ...result, items: (result.items || []).map(item => ({ ...item, mediaUrl: item.mediaUrl?.startsWith("http") ? item.mediaUrl : `${API_BASE}${item.mediaUrl || ""}` })) });

export const mediaApi = {
  videoFeed: () => apiRequest("/videos/feed"),
  creations: async mine => addMediaOrigin(await apiRequest("/creations", { query: mine ? { mine: 1 } : undefined })),
  submitCreation: ({ title, description, category, file }) => {
    const form = new FormData();
    form.append("title", title); form.append("description", description);
    form.append("category", category); form.append("file", file);
    return uploadRequest("/creations", form);
  },
  pendingCreations: async () => addMediaOrigin(await apiRequest("/admin/creations")),
  reviewCreation: (id, action, reason = "") => apiRequest(`/admin/creations/${encodeURIComponent(id)}/review`, { method: "POST", body: { action, reason } }),
  videoSources: () => apiRequest("/admin/video-sources"),
  addVideoSource: (channelId, title) => apiRequest("/admin/video-sources", { method: "POST", body: { channelId, title } }),
  deleteVideoSource: id => apiRequest(`/admin/video-sources/${encodeURIComponent(id)}`, { method: "DELETE", body: {} })
};

export const communityApi = {
  health: () => apiRequest("/health"),
  topics: (identity, groupId) => apiRequest("/topics", { query: { clientId: identity.clientId, ...(groupId ? { groupId } : {}) } }),
  createTopic: (identity, topic) => apiRequest("/topics", { method: "POST", body: { ...identity, ...topic } }),
  deleteTopic: (identity, id) => apiRequest(`/topics/${encodeURIComponent(id)}`, { method: "DELETE", body: identity }),
  replies: (identity, id) => apiRequest(`/topics/${encodeURIComponent(id)}/replies`, { query: { clientId: identity.clientId } }),
  addReply: (identity, id, content) => apiRequest(`/topics/${encodeURIComponent(id)}/replies`, { method: "POST", body: { ...identity, content } }),
  toggleLike: (identity, id) => apiRequest(`/topics/${encodeURIComponent(id)}/like`, { method: "POST", body: identity }),
  groups: identity => apiRequest("/groups", { query: { clientId: identity.clientId } }),
  createGroup: (identity, group) => apiRequest("/groups", { method: "POST", body: { ...identity, ...group } }),
  deleteGroup: (identity, id) => apiRequest(`/groups/${encodeURIComponent(id)}`, { method: "DELETE", body: identity }),
  joinGroup: (identity, id) => apiRequest(`/groups/${encodeURIComponent(id)}/join`, { method: "POST", body: identity }),
  comments: animeId => apiRequest("/anime-comments", { query: { animeId } }),
  addComment: (identity, animeId, content) => apiRequest("/anime-comments", { method: "POST", body: { ...identity, animeId, content } }),
  deleteComment: (identity, id) => apiRequest("/anime-comments", { method: "DELETE", body: { ...identity, id } }),
  watchlist: identity => apiRequest("/watchlist", { query: { clientId: identity.clientId } }),
  saveAnime: (identity, animeData) => apiRequest("/watchlist", { method: "POST", body: { ...identity, animeId: String(animeData.id), animeData } }),
  removeAnime: (identity, animeId) => apiRequest("/watchlist", { method: "DELETE", body: { ...identity, animeId: String(animeId) } })
};


export const socialApi = {
  users: query => apiRequest("/social/users", { query: { q: query || "" } }),
  profile: username => apiRequest(`/users/${encodeURIComponent(username)}`),
  following: () => apiRequest("/social/following"),
  follow: id => apiRequest(`/social/users/${encodeURIComponent(id)}/follow`, { method: "POST", body: {} }),
  unfollow: id => apiRequest(`/social/users/${encodeURIComponent(id)}/follow`, { method: "DELETE", body: {} }),
  notifications: () => apiRequest("/social/notifications"),
  markRead: id => apiRequest(`/social/notifications/${encodeURIComponent(id)}`, { method: "PATCH", body: {} }),
  markAllRead: () => apiRequest("/social/notifications/read-all", { method: "POST", body: {} }),
  messages: userId => apiRequest("/social/messages", { query: { with: userId } }),
  sendMessage: (recipientId, content) => apiRequest("/social/messages", { method: "POST", body: { recipientId, content } })
};
