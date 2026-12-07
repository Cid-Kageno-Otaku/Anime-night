const API_BASE = (import.meta.env.VITE_API_BASE_URL || "https://anime-night.cidkageno2006129.workers.dev").replace(/\/$/, "");
const CLIENT_KEY = "anime-night-client-id";
const NAME_KEY = "anime-night-display-name";
const LEGACY_STORE = "anime-night-community-v1";

function getClientId() {
  let id = localStorage.getItem(CLIENT_KEY);
  if (!id) {
    id = globalThis.crypto?.randomUUID?.() || `client-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    localStorage.setItem(CLIENT_KEY, id);
  }
  return id;
}

export function getCommunityIdentity(displayName) {
  const savedName = String(displayName || localStorage.getItem(NAME_KEY) || "").trim();
  if (savedName) localStorage.setItem(NAME_KEY, savedName);
  return { clientId: getClientId(), displayName: savedName || "Anime Night User" };
}

export async function apiRequest(path, { method = "GET", body, query } = {}) {
  const url = new URL(`${API_BASE}/api${path}`, window.location.origin);
  if (query) for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null) url.searchParams.set(key, String(value));
  }
  const response = await fetch(url, {
    method,
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload.error || `API request failed (${response.status})`);
  return payload;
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
