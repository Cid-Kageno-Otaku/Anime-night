
const schema = [
  `CREATE TABLE IF NOT EXISTS community_topics (
    id TEXT PRIMARY KEY,
    client_id TEXT NOT NULL,
    author TEXT NOT NULL,
    title TEXT NOT NULL,
    content TEXT NOT NULL,
    group_id TEXT,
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
    anime_data TEXT,
    updated_at TEXT NOT NULL,
    PRIMARY KEY (client_id, anime_id)
  )`
];

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
  "Access-Control-Max-Age": "86400"
};

const json = (data, status = 200) =>
  Response.json(data, {
    status,
    headers: { "Cache-Control": "no-store", ...corsHeaders }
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
  for (const sql of schema) await db.prepare(sql).run();
  const topicColumns = await db.prepare("PRAGMA table_info(community_topics)").all();
  if (!topicColumns.results.some(column => column.name === "group_id")) {
    await db.prepare("ALTER TABLE community_topics ADD COLUMN group_id TEXT").run();
  }
  const watchlistColumns = await db.prepare("PRAGMA table_info(community_watchlist)").all();
  if (!watchlistColumns.results.some(column => column.name === "anime_data")) {
    await db.prepare("ALTER TABLE community_watchlist ADD COLUMN anime_data TEXT").run();
  }
}

async function handleApi(request, env) {
  const db = env.DB;
  const url = new URL(request.url);
  const path = url.pathname;
  const method = request.method;

  await setup(db);

  // One-time import of data from the previous browser-only version.
  if (path === "/api/migrate" && method === "POST") {
    const data = await bodyOf(request);
    const user = identity(data);
    if (!user) return json({ error: "Invalid user" }, 400);
    const groups = Array.isArray(data.groups) ? data.groups.slice(0, 300) : [];
    const topics = Array.isArray(data.topics) ? data.topics.slice(0, 1000) : [];
    const commentsByAnime = data.animeComments && typeof data.animeComments === "object" ? data.animeComments : {};
    const watchlist = Array.isArray(data.watchlist) ? data.watchlist.slice(0, 500) : [];
    const iso = value => {
      const date = value ? new Date(value) : new Date();
      return Number.isNaN(date.getTime()) ? now() : date.toISOString();
    };
    for (const group of groups) {
      if (!validText(group?.id, 100) || !validText(group?.name, 80)) continue;
      await db.prepare(`INSERT OR IGNORE INTO community_groups
        (id, client_id, owner, name, description, visibility, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?)`).bind(
        String(group.id), user.clientId, String(group.owner || user.displayName).slice(0,60),
        String(group.name).trim().slice(0,80), String(group.about || group.description || "").slice(0,1000),
        group.visibility === "private" ? "private" : "public", iso(group.createdAt)
      ).run();
      await db.prepare(`INSERT OR IGNORE INTO community_group_members
        (group_id, client_id, display_name, created_at) VALUES (?, ?, ?, ?)`).bind(
        String(group.id), user.clientId, user.displayName, now()
      ).run();
    }
    for (const topic of topics) {
      if (!validText(topic?.id, 100) || !validText(topic?.title, 180) || !validText(topic?.body || topic?.content, 10000)) continue;
      const groupId = topic.groupId && groups.some(group => String(group.id) === String(topic.groupId)) ? String(topic.groupId) : null;
      await db.prepare(`INSERT OR IGNORE INTO community_topics
        (id, client_id, author, title, content, group_id, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?)`).bind(
        String(topic.id), user.clientId, String(topic.author || user.displayName).slice(0,60),
        String(topic.title).trim(), String(topic.body || topic.content).trim(), groupId, iso(topic.createdAt)
      ).run();
      for (const reply of (Array.isArray(topic.replies) ? topic.replies : []).slice(0,500)) {
        if (!validText(reply?.id,100) || !validText(reply?.text || reply?.content,5000)) continue;
        await db.prepare(`INSERT OR IGNORE INTO community_replies
          (id, topic_id, client_id, author, content, created_at) VALUES (?, ?, ?, ?, ?, ?)`).bind(
          String(reply.id), String(topic.id), user.clientId, String(reply.author || user.displayName).slice(0,60),
          String(reply.text || reply.content).trim(), iso(reply.createdAt)
        ).run();
      }
      for (const [index, likedBy] of (Array.isArray(topic.likes) ? topic.likes : []).entries()) {
        const likeClient = String(likedBy) === user.displayName ? user.clientId : `legacy:${topic.id}:${index}`;
        await db.prepare(`INSERT OR IGNORE INTO community_topic_likes
          (topic_id, client_id, created_at) VALUES (?, ?, ?)`).bind(String(topic.id), likeClient, now()).run();
      }
    }
    for (const [animeId, comments] of Object.entries(commentsByAnime).slice(0,500)) {
      if (!Array.isArray(comments)) continue;
      for (const comment of comments.slice(0,500)) {
        if (!validText(comment?.id,100) || !validText(comment?.text,3000)) continue;
        await db.prepare(`INSERT OR IGNORE INTO community_anime_comments
          (id, anime_id, client_id, author, content, created_at) VALUES (?, ?, ?, ?, ?, ?)`).bind(
          String(comment.id), String(animeId).slice(0,150), user.clientId,
          String(comment.name || user.displayName).slice(0,60), String(comment.text).trim(), iso(comment.createdAt)
        ).run();
      }
    }
    for (const item of watchlist) {
      if (!item?.id) continue;
      await db.prepare(`INSERT OR IGNORE INTO community_watchlist
        (client_id, anime_id, status, anime_data, updated_at) VALUES (?, ?, ?, ?, ?)`).bind(
        user.clientId, String(item.id), "watching", JSON.stringify(item), now()
      ).run();
    }
    return json({ success: true, imported: { groups: groups.length, topics: topics.length, watchlist: watchlist.length } });
  }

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

  if (path === "/api/anime-comments" && method === "DELETE") {
    const data = await bodyOf(request);
    const user = identity(data);
    if (!user || !validText(data.id, 100)) return json({ error: "Invalid comment data" }, 400);
    const result = await db.prepare("DELETE FROM community_anime_comments WHERE id = ? AND client_id = ?").bind(data.id, user.clientId).run();
    return json({ success: true, deleted: result.meta?.changes > 0 });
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
    const clientId = url.searchParams.get("clientId") || "";
    const hasGroupFilter = url.searchParams.has("groupId");
    const groupId = url.searchParams.get("groupId");
    if (groupId) {
      const group = await db.prepare("SELECT id, visibility, client_id FROM community_groups WHERE id = ?").bind(groupId).first();
      if (!group) return json({ error: "Group not found" }, 404);
      if (group.visibility === "private" && group.client_id !== clientId) {
        const member = await db.prepare("SELECT 1 FROM community_group_members WHERE group_id = ? AND client_id = ?").bind(groupId, clientId).first();
        if (!member) return json({ error: "Private group access denied" }, 403);
      }
    }
    const result = await db.prepare(
      `SELECT t.id, t.client_id AS clientId, t.author, t.group_id AS groupId,
       t.title, t.content, t.created_at AS createdAt,
       (SELECT COUNT(*) FROM community_topic_likes l WHERE l.topic_id = t.id) AS likes,
       (SELECT COUNT(*) FROM community_topic_likes l WHERE l.topic_id = t.id AND l.client_id = ?) AS liked
       FROM community_topics t
       WHERE ((? = 0 AND t.group_id IS NULL) OR (? = 1 AND t.group_id = ?))
       ORDER BY t.created_at DESC`
    ).bind(clientId, hasGroupFilter ? 1 : 0, hasGroupFilter ? 1 : 0, groupId).all();
    return json({ success: true, topics: result.results });
  }

  if (path === "/api/topics" && method === "POST") {
    const data = await bodyOf(request);
    const user = identity(data);

    if (!user || !validText(data.title, 180) ||
        !validText(data.content, 10000)) {
      return json({ error: "Invalid topic data" }, 400);
    }
    const groupId = validText(data.groupId, 100) ? data.groupId : null;
    if (groupId) {
      const group = await db.prepare("SELECT id, visibility, client_id FROM community_groups WHERE id = ?").bind(groupId).first();
      if (!group) return json({ error: "Group not found" }, 404);
      if (group.visibility === "private" && group.client_id !== user.clientId) {
        const member = await db.prepare("SELECT 1 FROM community_group_members WHERE group_id = ? AND client_id = ?").bind(groupId, user.clientId).first();
        if (!member) return json({ error: "Private group access denied" }, 403);
      }
    }
    const id = makeId();
    await db.prepare(
      `INSERT INTO community_topics
       (id, client_id, author, title, content, group_id, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    ).bind(
      id, user.clientId, user.displayName,
      data.title.trim(), data.content.trim(), groupId, now()
    ).run();

    return json({ success: true, id }, 201);
  }

  // Topic replies
  const repliesMatch = path.match(/^\/api\/topics\/([^/]+)\/replies$/);

  if (repliesMatch && method === "GET") {
    const topic = await db.prepare("SELECT group_id AS groupId FROM community_topics WHERE id = ?").bind(repliesMatch[1]).first();
    if (!topic) return json({ error: "Topic not found" }, 404);
    if (topic.groupId) {
      const group = await db.prepare("SELECT visibility FROM community_groups WHERE id = ?").bind(topic.groupId).first();
      const clientId = url.searchParams.get("clientId") || "";
      if (group?.visibility === "private") {
        const member = await db.prepare("SELECT 1 FROM community_group_members WHERE group_id = ? AND client_id = ?").bind(topic.groupId, clientId).first();
        if (!member) return json({ error: "Private group access denied" }, 403);
      }
    }
    const result = await db.prepare(
      `SELECT id, topic_id AS topicId, author,
       content, created_at AS createdAt
       FROM community_replies WHERE topic_id = ? ORDER BY created_at ASC`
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
      "SELECT id, group_id AS groupId FROM community_topics WHERE id = ?"
    ).bind(topicId).first();

    if (!topic) return json({ error: "Topic not found" }, 404);
    if (topic.groupId) {
      const group = await db.prepare("SELECT visibility FROM community_groups WHERE id = ?").bind(topic.groupId).first();
      if (group?.visibility === "private") {
        const member = await db.prepare("SELECT 1 FROM community_group_members WHERE group_id = ? AND client_id = ?").bind(topic.groupId, user.clientId).first();
        if (!member) return json({ error: "Private group access denied" }, 403);
      }
    }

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

  const topicDeleteMatch = path.match(/^\/api\/topics\/([^/]+)$/);
  if (topicDeleteMatch && method === "DELETE") {
    const data = await bodyOf(request);
    const user = identity(data);
    if (!user) return json({ error: "Invalid user" }, 400);
    const topic = await db.prepare("SELECT id, client_id FROM community_topics WHERE id = ?").bind(topicDeleteMatch[1]).first();
    if (!topic) return json({ error: "Topic not found" }, 404);
    if (topic.client_id !== user.clientId) return json({ error: "Only the author can delete this topic" }, 403);
    await db.prepare("DELETE FROM community_replies WHERE topic_id = ?").bind(topicDeleteMatch[1]).run();
    await db.prepare("DELETE FROM community_topic_likes WHERE topic_id = ?").bind(topicDeleteMatch[1]).run();
    await db.prepare("DELETE FROM community_topics WHERE id = ?").bind(topicDeleteMatch[1]).run();
    return json({ success: true });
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

  const groupDeleteMatch = path.match(/^\/api\/groups\/([^/]+)$/);
  if (groupDeleteMatch && method === "DELETE") {
    const data = await bodyOf(request);
    const user = identity(data);
    if (!user) return json({ error: "Invalid user" }, 400);
    const group = await db.prepare("SELECT id, client_id FROM community_groups WHERE id = ?").bind(groupDeleteMatch[1]).first();
    if (!group) return json({ error: "Group not found" }, 404);
    if (group.client_id !== user.clientId) return json({ error: "Only the group owner can delete it" }, 403);
    const topicRows = await db.prepare("SELECT id FROM community_topics WHERE group_id = ?").bind(groupDeleteMatch[1]).all();
    for (const topic of topicRows.results) {
      await db.prepare("DELETE FROM community_replies WHERE topic_id = ?").bind(topic.id).run();
      await db.prepare("DELETE FROM community_topic_likes WHERE topic_id = ?").bind(topic.id).run();
    }
    await db.prepare("DELETE FROM community_topics WHERE group_id = ?").bind(groupDeleteMatch[1]).run();
    await db.prepare("DELETE FROM community_group_members WHERE group_id = ?").bind(groupDeleteMatch[1]).run();
    await db.prepare("DELETE FROM community_groups WHERE id = ?").bind(groupDeleteMatch[1]).run();
    return json({ success: true });
  }

  // Groups
  if (path === "/api/groups" && method === "GET") {
    const clientId = url.searchParams.get("clientId");

    if (!clientId) return json({ error: "clientId required" }, 400);

    const result = await db.prepare(
      `SELECT g.id, g.owner, g.client_id AS clientId, g.name, g.description,
       g.visibility, g.created_at AS createdAt,
       (SELECT COUNT(*) FROM community_group_members m WHERE m.group_id = g.id) AS memberCount,
       EXISTS (SELECT 1 FROM community_group_members m WHERE m.group_id = g.id AND m.client_id = ?) AS isMember
       FROM community_groups g
       WHERE g.visibility = 'public'
       OR g.client_id = ?
       OR EXISTS (
         SELECT 1 FROM community_group_members m
         WHERE m.group_id = g.id AND m.client_id = ?
       )
       ORDER BY g.created_at DESC`
    ).bind(clientId, clientId, clientId).all();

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
      `SELECT anime_id AS animeId, status, anime_data AS animeData,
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
       (client_id, anime_id, status, anime_data, updated_at)
       VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(client_id, anime_id)
       DO UPDATE SET status = excluded.status,
       anime_data = COALESCE(excluded.anime_data, community_watchlist.anime_data),
       updated_at = excluded.updated_at`
    ).bind(user.clientId, data.animeId, status, data.animeData ? JSON.stringify(data.animeData) : null, now()).run();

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
      if (request.method === "OPTIONS") {
        return new Response(null, { status: 204, headers: corsHeaders });
      }
      try {
        return await handleApi(request, env);
      } catch (error) {
        console.error("Anime Night API error:", error);
        return json({ success: false, error: "Server error" }, 500);
      }
    }

    return env.ASSETS.fetch(request);
  }
};
