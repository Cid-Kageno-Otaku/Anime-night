
const schema = [
  `CREATE TABLE IF NOT EXISTS community_topics (
    id TEXT PRIMARY KEY,
    client_id TEXT NOT NULL,
    author TEXT NOT NULL,
    title TEXT NOT NULL,
    content TEXT NOT NULL,
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS community_replies (
    id TEXT PRIMARY KEY,
    topic_id TEXT NOT NULL,
    client_id TEXT NOT NULL,
    author TEXT NOT NULL,
    content TEXT NOT NULL,
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS community_topic_likes (
    topic_id TEXT NOT NULL,
    client_id TEXT NOT NULL,
    created_at TEXT NOT NULL,
    PRIMARY KEY (topic_id, client_id)
  )`,
  `CREATE TABLE IF NOT EXISTS community_anime_comments (
    id TEXT PRIMARY KEY,
    anime_id TEXT NOT NULL,
    client_id TEXT NOT NULL,
    author TEXT NOT NULL,
    content TEXT NOT NULL,
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS community_groups (
    id TEXT PRIMARY KEY,
    client_id TEXT NOT NULL,
    owner TEXT NOT NULL,
    name TEXT NOT NULL,
    description TEXT DEFAULT '',
    visibility TEXT NOT NULL DEFAULT 'public',
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS community_group_members (
    group_id TEXT NOT NULL,
    client_id TEXT NOT NULL,
    display_name TEXT NOT NULL,
    created_at TEXT NOT NULL,
    PRIMARY KEY (group_id, client_id)
  )`,
  `CREATE TABLE IF NOT EXISTS community_watchlist (
    client_id TEXT NOT NULL,
    anime_id TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'watching',
    updated_at TEXT NOT NULL,
    PRIMARY KEY (client_id, anime_id)
  )`
];

const json = (data, status = 200) =>
  Response.json(data, {
    status,
    headers: { "Cache-Control": "no-store" }
  });

const makeId = () => crypto.randomUUID();
const now = () => new Date().toISOString();

async function bodyOf(request) {
  try {
    return await request.json();
  } catch {
    return null;
  }
}

function validText(value, max = 5000) {
  return typeof value === "string" &&
    value.trim().length > 0 &&
    value.length <= max;
}

function identity(data) {
  if (
    !validText(data?.clientId, 100) ||
    !validText(data?.displayName, 60)
  ) return null;

  return {
    clientId: data.clientId.trim(),
    displayName: data.displayName.trim()
  };
}

async function setup(db) {
  for (const sql of schema) {
    await db.prepare(sql).run();
  }
}

async function handleApi(request, env) {
  const db = env.DB;
  const url = new URL(request.url);
  const path = url.pathname;
  const method = request.method;

  await setup(db);

  // Health
  if (path === "/api/health" && method === "GET") {
    const result = await db.prepare(
      "SELECT name FROM sqlite_master WHERE type='table' ORDER BY name"
    ).all();

    return json({
      success: true,
      database: "connected",
      tables: result.results.map(row => row.name)
    });
  }

  // Anime comments
  if (path === "/api/anime-comments" && method === "GET") {
    const animeId = url.searchParams.get("animeId");
    if (!animeId) return json({ error: "animeId required" }, 400);

    const result = await db.prepare(
      `SELECT id, anime_id AS animeId, author,
       content, created_at AS createdAt
       FROM community_anime_comments
       WHERE anime_id = ?
       ORDER BY created_at DESC`
    ).bind(animeId).all();

    return json({ success: true, comments: result.results });
  }

  if (path === "/api/anime-comments" && method === "POST") {
    const data = await bodyOf(request);
    const user = identity(data);

    if (!user || !validText(data.animeId, 150) ||
        !validText(data.content, 3000)) {
      return json({ error: "Invalid comment data" }, 400);
    }

    const id = makeId();

    await db.prepare(
      `INSERT INTO community_anime_comments
       (id, anime_id, client_id, author, content, created_at)
       VALUES (?, ?, ?, ?, ?, ?)`
    ).bind(
      id, data.animeId, user.clientId,
      user.displayName, data.content.trim(), now()
    ).run();

    return json({ success: true, id }, 201);
  }

  // Topics
  if (path === "/api/topics" && method === "GET") {
    const result = await db.prepare(
      `SELECT t.id, t.client_id AS clientId, t.author,
       t.title, t.content, t.created_at AS createdAt,
       (SELECT COUNT(*) FROM community_topic_likes l
        WHERE l.topic_id = t.id) AS likes
       FROM community_topics t
       ORDER BY t.created_at DESC`
    ).all();

    return json({ success: true, topics: result.results });
  }

  if (path === "/api/topics" && method === "POST") {
    const data = await bodyOf(request);
    const user = identity(data);

    if (!user || !validText(data.title, 180) ||
        !validText(data.content, 10000)) {
      return json({ error: "Invalid topic data" }, 400);
    }

    const id = makeId();

    await db.prepare(
      `INSERT INTO community_topics
       (id, client_id, author, title, content, created_at)
       VALUES (?, ?, ?, ?, ?, ?)`
    ).bind(
      id, user.clientId, user.displayName,
      data.title.trim(), data.content.trim(), now()
    ).run();

    return json({ success: true, id }, 201);
  }

  // Topic replies
  const repliesMatch = path.match(/^\/api\/topics\/([^/]+)\/replies$/);

  if (repliesMatch && method === "GET") {
    const result = await db.prepare(
      `SELECT id, topic_id AS topicId, author,
       content, created_at AS createdAt
       FROM community_replies
       WHERE topic_id = ?
       ORDER BY created_at ASC`
    ).bind(repliesMatch[1]).all();

    return json({ success: true, replies: result.results });
  }

  if (repliesMatch && method === "POST") {
    const data = await bodyOf(request);
    const user = identity(data);
    const topicId = repliesMatch[1];

    if (!user || !validText(data.content, 5000)) {
      return json({ error: "Invalid reply data" }, 400);
    }

    const topic = await db.prepare(
      "SELECT id FROM community_topics WHERE id = ?"
    ).bind(topicId).first();

    if (!topic) return json({ error: "Topic not found" }, 404);

    const id = makeId();

    await db.prepare(
      `INSERT INTO community_replies
       (id, topic_id, client_id, author, content, created_at)
       VALUES (?, ?, ?, ?, ?, ?)`
    ).bind(
      id, topicId, user.clientId,
      user.displayName, data.content.trim(), now()
    ).run();

    return json({ success: true, id }, 201);
  }

  // Topic likes: same request toggles like on/off
  const likeMatch = path.match(/^\/api\/topics\/([^/]+)\/like$/);

  if (likeMatch && method === "POST") {
    const data = await bodyOf(request);
    const user = identity(data);

    if (!user) return json({ error: "Invalid user" }, 400);

    const topicId = likeMatch[1];

    const topic = await db.prepare(
      "SELECT id FROM community_topics WHERE id = ?"
    ).bind(topicId).first();

    if (!topic) return json({ error: "Topic not found" }, 404);

    const existing = await db.prepare(
      `SELECT topic_id FROM community_topic_likes
       WHERE topic_id = ? AND client_id = ?`
    ).bind(topicId, user.clientId).first();

    if (existing) {
      await db.prepare(
        `DELETE FROM community_topic_likes
         WHERE topic_id = ? AND client_id = ?`
      ).bind(topicId, user.clientId).run();
    } else {
      await db.prepare(
        `INSERT INTO community_topic_likes
         (topic_id, client_id, created_at) VALUES (?, ?, ?)`
      ).bind(topicId, user.clientId, now()).run();
    }

    const count = await db.prepare(
      "SELECT COUNT(*) AS count FROM community_topic_likes WHERE topic_id = ?"
    ).bind(topicId).first();

    return json({
      success: true,
      liked: !existing,
      likes: count.count
    });
  }

  // Groups
  if (path === "/api/groups" && method === "GET") {
    const clientId = url.searchParams.get("clientId");

    if (!clientId) return json({ error: "clientId required" }, 400);

    const result = await db.prepare(
      `SELECT g.id, g.owner, g.name, g.description,
       g.visibility, g.created_at AS createdAt
       FROM community_groups g
       WHERE g.visibility = 'public'
       OR g.client_id = ?
       OR EXISTS (
         SELECT 1 FROM community_group_members m
         WHERE m.group_id = g.id AND m.client_id = ?
       )
       ORDER BY g.created_at DESC`
    ).bind(clientId, clientId).all();

    return json({ success: true, groups: result.results });
  }

  if (path === "/api/groups" && method === "POST") {
    const data = await bodyOf(request);
    const user = identity(data);

    if (!user || !validText(data.name, 80)) {
      return json({ error: "Invalid group data" }, 400);
    }

    const visibility = data.visibility === "private" ? "private" : "public";
    const id = makeId();

    await db.prepare(
      `INSERT INTO community_groups
       (id, client_id, owner, name, description, visibility, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    ).bind(
      id, user.clientId, user.displayName,
      data.name.trim(),
      typeof data.description === "string" ? data.description.slice(0, 1000) : "",
      visibility, now()
    ).run();

    await db.prepare(
      `INSERT INTO community_group_members
       (group_id, client_id, display_name, created_at)
       VALUES (?, ?, ?, ?)`
    ).bind(id, user.clientId, user.displayName, now()).run();

    return json({ success: true, id }, 201);
  }

  const joinMatch = path.match(/^\/api\/groups\/([^/]+)\/join$/);

  if (joinMatch && method === "POST") {
    const data = await bodyOf(request);
    const user = identity(data);
    if (!user) return json({ error: "Invalid user" }, 400);

    const group = await db.prepare(
      "SELECT id, visibility FROM community_groups WHERE id = ?"
    ).bind(joinMatch[1]).first();

    if (!group) return json({ error: "Group not found" }, 404);

    if (group.visibility === "private") {
      return json({
        success: false,
        error: "Private group access requires owner approval"
      }, 403);
    }

    await db.prepare(
      `INSERT OR IGNORE INTO community_group_members
       (group_id, client_id, display_name, created_at)
       VALUES (?, ?, ?, ?)`
    ).bind(
      joinMatch[1], user.clientId, user.displayName, now()
    ).run();

    return json({ success: true });
  }

  // Watchlist / favorites
  if (path === "/api/watchlist" && method === "GET") {
    const clientId = url.searchParams.get("clientId");
    if (!clientId) return json({ error: "clientId required" }, 400);

    const result = await db.prepare(
      `SELECT anime_id AS animeId, status,
       updated_at AS updatedAt
       FROM community_watchlist
       WHERE client_id = ?
       ORDER BY updated_at DESC`
    ).bind(clientId).all();

    return json({ success: true, watchlist: result.results });
  }

  if (path === "/api/watchlist" && method === "POST") {
    const data = await bodyOf(request);
    const user = identity(data);

    if (!user || !validText(data.animeId, 150)) {
      return json({ error: "Invalid watchlist data" }, 400);
    }

    const status = validText(data.status, 40) ? data.status.trim() : "watching";

    await db.prepare(
      `INSERT INTO community_watchlist
       (client_id, anime_id, status, updated_at)
       VALUES (?, ?, ?, ?)
       ON CONFLICT(client_id, anime_id)
       DO UPDATE SET status = excluded.status,
       updated_at = excluded.updated_at`
    ).bind(user.clientId, data.animeId, status, now()).run();

    return json({ success: true });
  }

  if (path === "/api/watchlist" && method === "DELETE") {
    const data = await bodyOf(request);
    const user = identity(data);

    if (!user || !validText(data.animeId, 150)) {
      return json({ error: "Invalid watchlist data" }, 400);
    }

    await db.prepare(
      `DELETE FROM community_watchlist
       WHERE client_id = ? AND anime_id = ?`
    ).bind(user.clientId, data.animeId).run();

    return json({ success: true });
  }

  return json({ error: "API endpoint not found" }, 404);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname.startsWith("/api/")) {
      try {
        return await handleApi(request, env);
      } catch (error) {
        return json({
          success: false,
          error: "Server error",
          details: error.message
        }, 500);
      }
    }

    return env.ASSETS.fetch(request);
  }
};
