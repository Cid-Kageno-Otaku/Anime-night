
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
  )`,
  `CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY, email TEXT NOT NULL COLLATE NOCASE UNIQUE,
    username TEXT NOT NULL COLLATE NOCASE UNIQUE, password_hash TEXT NOT NULL,
    display_name TEXT, role TEXT NOT NULL DEFAULT 'user', status TEXT NOT NULL DEFAULT 'active',
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS auth_sessions (
    id TEXT PRIMARY KEY, user_id TEXT NOT NULL, token_hash TEXT NOT NULL UNIQUE,
    expires_at TEXT NOT NULL, created_at TEXT NOT NULL,
    FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
  )`,
  `CREATE TABLE IF NOT EXISTS community_creations (
    id TEXT PRIMARY KEY, user_id TEXT NOT NULL, title TEXT NOT NULL, description TEXT DEFAULT '',
    category TEXT NOT NULL, media_key TEXT NOT NULL UNIQUE, media_type TEXT NOT NULL,
    original_filename TEXT NOT NULL, file_size INTEGER NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending', rejection_reason TEXT,
    created_at TEXT NOT NULL, reviewed_at TEXT, reviewed_by TEXT, published_at TEXT
  )`,
  `CREATE TABLE IF NOT EXISTS youtube_video_sources (
    id TEXT PRIMARY KEY, channel_id TEXT NOT NULL UNIQUE, title TEXT NOT NULL,
    created_by TEXT NOT NULL, created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS user_follows (
    follower_id TEXT NOT NULL, followed_id TEXT NOT NULL, created_at TEXT NOT NULL,
    PRIMARY KEY (follower_id, followed_id), CHECK (follower_id <> followed_id)
  )`,
  `CREATE TABLE IF NOT EXISTS user_notifications (
    id TEXT PRIMARY KEY, user_id TEXT NOT NULL, actor_id TEXT, kind TEXT NOT NULL,
    message TEXT NOT NULL, target_type TEXT, target_id TEXT, is_read INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS direct_messages (
    id TEXT PRIMARY KEY, sender_id TEXT NOT NULL, recipient_id TEXT NOT NULL,
    content TEXT NOT NULL, created_at TEXT NOT NULL, read_at TEXT
  )`,
  `CREATE TABLE IF NOT EXISTS email_outbox (
    id TEXT PRIMARY KEY, user_id TEXT NOT NULL, to_email TEXT NOT NULL,
    subject TEXT NOT NULL, text_body TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'queued',
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS translation_cache (
    cache_key TEXT NOT NULL, target_language TEXT NOT NULL, translated_text TEXT NOT NULL, created_at TEXT NOT NULL, PRIMARY KEY (cache_key, target_language)
  )`,
  `CREATE TABLE IF NOT EXISTS translation_rate_limits (client_hash TEXT PRIMARY KEY, window_start INTEGER, request_count INTEGER DEFAULT 0)`,
  `CREATE TABLE IF NOT EXISTS catalog_api_cache (cache_key TEXT PRIMARY KEY, response_json TEXT NOT NULL, expires_at TEXT NOT NULL, created_at TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS staff_news (
    id TEXT PRIMARY KEY, author_id TEXT NOT NULL, title TEXT NOT NULL, summary TEXT DEFAULT '', body TEXT NOT NULL,
    cover_image_url TEXT DEFAULT '', source_url TEXT DEFAULT '', status TEXT NOT NULL DEFAULT 'published',
    created_at TEXT NOT NULL, updated_at TEXT NOT NULL, published_at TEXT NOT NULL
  )`
];

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PATCH, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
  "Access-Control-Max-Age": "86400"
};

const json = (data, status = 200) =>
  Response.json(data, {
    status,
    headers: { "Cache-Control": "no-store", ...corsHeaders }
  });

const makeId = () => crypto.randomUUID();
const now = () => new Date().toISOString();
async function queueEmail(db,userId,toEmail,subject,textBody) {
  await db.prepare("INSERT INTO email_outbox (id,user_id,to_email,subject,text_body,status,created_at,next_attempt_at) VALUES (?,?,?,?,?,'queued',?,?)").bind(makeId(),userId,toEmail,subject,textBody,now(),now()).run();
}
const storageEncoder = new TextEncoder();
const hex = bytes => Array.from(new Uint8Array(bytes),v=>v.toString(16).padStart(2,"0")).join("");
async function sha256Hex(v){return hex(await crypto.subtle.digest("SHA-256",typeof v==="string"?storageEncoder.encode(v):v));}
async function hmac(key,v){const k=await crypto.subtle.importKey("raw",key,{name:"HMAC",hash:"SHA-256"},false,["sign"]);return new Uint8Array(await crypto.subtle.sign("HMAC",k,storageEncoder.encode(v)));}
function storageConfigured(env){return Boolean(env.STORAGE_ENDPOINT&&env.STORAGE_ACCESS_KEY&&env.STORAGE_SECRET_KEY&&env.STORAGE_BUCKET);}
async function s3ObjectRequest(env,method,key,body=null,contentType=""){
  const url=new URL(env.STORAGE_ENDPOINT),bucket=encodeURIComponent(env.STORAGE_BUCKET);
  const objectPath=String(key).split("/").map(encodeURIComponent).join("/");
  url.pathname=`${url.pathname.replace(/\/$/,"")}/${bucket}/${objectPath}`;
  const payload=body===null?new Uint8Array():body instanceof Uint8Array?body:new Uint8Array(body);
  const payloadHash=await sha256Hex(payload),amzDate=new Date().toISOString().replace(/[:-]|\.\d{3}/g,""),dateStamp=amzDate.slice(0,8);
  const headers={"x-amz-content-sha256":payloadHash,"x-amz-date":amzDate};if(contentType)headers["content-type"]=contentType;
  const names=Object.keys(headers).sort(),canonicalHeaders=`host:${url.host}\n`+names.map(n=>`${n}:${headers[n].trim()}\n`).join("");
  const signedHeaders=["host",...names].sort().join(";"),canonicalRequest=[method,url.pathname,url.search.slice(1),canonicalHeaders,signedHeaders,payloadHash].join("\n");
  const region=env.STORAGE_REGION||"us-east-1",scope=`${dateStamp}/${region}/s3/aws4_request`,toSign=["AWS4-HMAC-SHA256",amzDate,scope,await sha256Hex(canonicalRequest)].join("\n");
  const kd=await hmac(storageEncoder.encode("AWS4"+env.STORAGE_SECRET_KEY),dateStamp),kr=await hmac(kd,region),ks=await hmac(await hmac(kr,"s3"),"aws4_request");
  const signingKey=await crypto.subtle.importKey("raw",ks,{name:"HMAC",hash:"SHA-256"},false,["sign"]),signature=hex(await crypto.subtle.sign("HMAC",signingKey,storageEncoder.encode(toSign)));
  headers.Authorization=`AWS4-HMAC-SHA256 Credential=${env.STORAGE_ACCESS_KEY}/${scope}, SignedHeaders=${signedHeaders}, Signature=${signature}`;
  const response=await fetch(url,{method,headers,body:method==="PUT"?payload:undefined});
  if(method==="GET"&&response.status===404)return null;if(!response.ok)throw new Error(`S3 storage request failed (${response.status})`);return response;
}
async function mediaPut(env,key,stream,contentType){if(env.MEDIA)return env.MEDIA.put(key,stream,{httpMetadata:{contentType,cacheControl:"private, max-age=0"}});if(!storageConfigured(env))throw Error("Media storage is not configured");await s3ObjectRequest(env,"PUT",key,await new Response(stream).arrayBuffer(),contentType);}
async function mediaGet(env,key){if(env.MEDIA)return env.MEDIA.get(key);if(!storageConfigured(env))return null;const r=await s3ObjectRequest(env,"GET",key);return r?{body:r.body,headers:r.headers}:null;}
async function mediaDelete(env,key){if(env.MEDIA)return env.MEDIA.delete(key);if(storageConfigured(env))await s3ObjectRequest(env,"DELETE",key);}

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

function identity(_data, authUser) {
  if (!authUser) return null;
  return { clientId: authUser.clientId, displayName: authUser.displayName };
}

// Keep password hashing parameters stable across Cloudflare test and standalone Node runtimes.
const PASSWORD_ITERATIONS = 100000;
const SESSION_DAYS = 30;
const encoder = new TextEncoder();
const toBase64Url = bytes => btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
const fromBase64Url = value => Uint8Array.from(atob(value.replace(/-/g, "+").replace(/_/g, "/")), c => c.charCodeAt(0));
async function digest(value) { return toBase64Url(await crypto.subtle.digest("SHA-256", encoder.encode(value))); }
async function passwordHash(password, saltValue) {
  const salt = saltValue ? fromBase64Url(saltValue) : crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey("raw", encoder.encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations: PASSWORD_ITERATIONS }, key, 256);
  return ["pbkdf2", PASSWORD_ITERATIONS, toBase64Url(salt), toBase64Url(bits)].join("$");
}
function constantTimeEqual(a, b) {
  const left = new Uint8Array(a), right = new Uint8Array(b);
  if (left.length !== right.length) return false;
  let diff = 0;
  for (let i = 0; i < left.length; i++) diff |= left[i] ^ right[i];
  return diff === 0;
}
async function verifyPassword(password, stored) {
  const [scheme, iterations, salt, expected] = String(stored || "").split("$");
  if (scheme !== "pbkdf2" || Number(iterations) !== PASSWORD_ITERATIONS || !salt || !expected) return false;
  try {
    const actualHash = (await passwordHash(password, salt)).split("$")[3];
    return constantTimeEqual(fromBase64Url(actualHash), fromBase64Url(expected));
  } catch {
    return false;
  }
}
function bearerToken(request) {
  const value = request.headers.get("Authorization") || "";
  return value.startsWith("Bearer ") ? value.slice(7).trim() : "";
}
async function getAuthUser(request, db) {
  const token = bearerToken(request);
  if (!token || token.length > 200) return null;
  const tokenHash = await digest(token);
  const row = await db.prepare(`SELECT u.id, u.email, u.username, u.display_name AS displayName, u.bio, u.avatar_url AS avatarUrl,
    u.role, u.status, u.created_at AS createdAt, s.expires_at AS expiresAt
    FROM auth_sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ?`).bind(tokenHash).first();
  if (!row) return null;
  if (row.expiresAt <= now()) { await db.prepare("DELETE FROM auth_sessions WHERE token_hash = ?").bind(tokenHash).run(); return null; }
  return { id: row.id, clientId: row.id, email: row.email, username: row.username, bio: row.bio || "", avatarUrl: row.avatarUrl || "",
    displayName: row.displayName || row.username, role: row.role || "user",
    status: row.status || "active", createdAt: row.createdAt };
}
async function createSession(user, db) {
  const token = toBase64Url(crypto.getRandomValues(new Uint8Array(32)));
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 86400000).toISOString();
  await db.prepare("INSERT INTO auth_sessions (id, user_id, token_hash, expires_at, created_at) VALUES (?, ?, ?, ?, ?)")
    .bind(makeId(), user.id, await digest(token), expiresAt, now()).run();
  return { token, expiresAt };
}
async function transferLegacyData(db, legacyClientId, userId) {
  if (!validText(legacyClientId, 100) || legacyClientId === userId) return;
  await db.prepare("UPDATE community_topics SET client_id = ? WHERE client_id = ?").bind(userId, legacyClientId).run();
  await db.prepare("UPDATE community_replies SET client_id = ? WHERE client_id = ?").bind(userId, legacyClientId).run();
  await db.prepare("UPDATE community_anime_comments SET client_id = ? WHERE client_id = ?").bind(userId, legacyClientId).run();
  await db.prepare("UPDATE community_groups SET client_id = ? WHERE client_id = ?").bind(userId, legacyClientId).run();
  await db.prepare(`INSERT OR IGNORE INTO community_topic_likes (topic_id, client_id, created_at) SELECT topic_id, ?, created_at FROM community_topic_likes WHERE client_id = ?`).bind(userId, legacyClientId).run();
  await db.prepare("DELETE FROM community_topic_likes WHERE client_id = ?").bind(legacyClientId).run();
  await db.prepare(`INSERT OR IGNORE INTO community_group_members (group_id, client_id, display_name, created_at) SELECT group_id, ?, display_name, created_at FROM community_group_members WHERE client_id = ?`).bind(userId, legacyClientId).run();
  await db.prepare("DELETE FROM community_group_members WHERE client_id = ?").bind(legacyClientId).run();
  await db.prepare(`INSERT OR IGNORE INTO community_watchlist (client_id, anime_id, status, anime_data, updated_at) SELECT ?, anime_id, status, anime_data, updated_at FROM community_watchlist WHERE client_id = ?`).bind(userId, legacyClientId).run();
  await db.prepare("DELETE FROM community_watchlist WHERE client_id = ?").bind(legacyClientId).run();
}

async function setup(db) {
  for (const sql of schema) await db.prepare(sql).run();
  const topicColumns = await db.prepare("PRAGMA table_info(community_topics)").all();
  if (!topicColumns.results.some(column => column.name === "group_id")) {
    await db.prepare("ALTER TABLE community_topics ADD COLUMN group_id TEXT").run();
  }
  const userColumns = await db.prepare("PRAGMA table_info(users)").all();
  if (!userColumns.results.some(column => column.name === "role")) {
    await db.prepare("ALTER TABLE users ADD COLUMN role TEXT NOT NULL DEFAULT 'user'").run();
  }
  if (!userColumns.results.some(column => column.name === "status")) {
    await db.prepare("ALTER TABLE users ADD COLUMN status TEXT NOT NULL DEFAULT 'active'").run();
  }
  if (!userColumns.results.some(column => column.name === "display_name")) {
    await db.prepare("ALTER TABLE users ADD COLUMN display_name TEXT").run();
  }
  if (!userColumns.results.some(column => column.name === "bio")) {
    await db.prepare("ALTER TABLE users ADD COLUMN bio TEXT DEFAULT ''").run();
  }
  if (!userColumns.results.some(column => column.name === "avatar_url")) {
    await db.prepare("ALTER TABLE users ADD COLUMN avatar_url TEXT DEFAULT ''").run();
  }
  if (!userColumns.results.some(column => column.name === "email_notifications")) {
    await db.prepare("ALTER TABLE users ADD COLUMN email_notifications INTEGER NOT NULL DEFAULT 1").run();
  }
  await db.prepare(`CREATE TABLE IF NOT EXISTS admin_audit_log (
    id TEXT PRIMARY KEY, actor_id TEXT NOT NULL, action TEXT NOT NULL,
    target_type TEXT, target_id TEXT, details TEXT, created_at TEXT NOT NULL
  )`).run();
  await db.prepare("CREATE INDEX IF NOT EXISTS idx_notifications_user_created ON user_notifications (user_id, created_at DESC)").run();
  await db.prepare("CREATE INDEX IF NOT EXISTS idx_catalog_api_cache_expiry ON catalog_api_cache (expires_at)").run();
  await db.prepare("CREATE INDEX IF NOT EXISTS idx_messages_conversation ON direct_messages (sender_id, recipient_id, created_at)").run();
  const emailColumns=await db.prepare("PRAGMA table_info(email_outbox)").all(), emailNames=emailColumns.results.map(c=>c.name);
  if(!emailNames.includes("attempts"))await db.prepare("ALTER TABLE email_outbox ADD COLUMN attempts INTEGER NOT NULL DEFAULT 0").run();
  if(!emailNames.includes("next_attempt_at"))await db.prepare("ALTER TABLE email_outbox ADD COLUMN next_attempt_at TEXT").run();
  if(!emailNames.includes("last_error"))await db.prepare("ALTER TABLE email_outbox ADD COLUMN last_error TEXT").run();
  if(!emailNames.includes("sent_at"))await db.prepare("ALTER TABLE email_outbox ADD COLUMN sent_at TEXT").run();
  await db.prepare("CREATE INDEX IF NOT EXISTS idx_email_outbox_queue ON email_outbox (status,next_attempt_at,created_at)").run();
  await db.prepare("CREATE INDEX IF NOT EXISTS idx_follows_followed ON user_follows (followed_id, created_at DESC)").run();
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

  const authUser = await getAuthUser(request, db);
  // Server-side AniList gateway: users never need a direct connection to AniList.
  if (path === "/api/catalog/anilist" && method === "POST") {
    const data = await bodyOf(request);
    if (!validText(data?.query, 30000)) return json({ errors: [{ message: "Invalid GraphQL query" }] }, 400);
    const variables = data.variables && typeof data.variables === "object" ? data.variables : {};
    const cacheKey = await sha256Hex(JSON.stringify({ query: data.query, variables }));
    const detailQuery = /Media\s*\(\s*id\s*:/i.test(data.query);
    const searchQuery = /search\s*:/i.test(data.query);
    const ttlMs = detailQuery ? 86400000 : searchQuery ? 300000 : 3600000;
    const cached = await db.prepare("SELECT response_json AS responseJson, expires_at AS expiresAt FROM catalog_api_cache WHERE cache_key=?").bind(cacheKey).first();
    if (cached && Date.parse(cached.expiresAt) > Date.now()) {
      return new Response(cached.responseJson, { headers: { "Content-Type": "application/json; charset=utf-8", ...corsHeaders, "Cache-Control": "public, max-age=60", "X-Catalog-Cache": "HIT" } });
    }
    await db.prepare("DELETE FROM catalog_api_cache WHERE expires_at < ?").bind(new Date(Date.now()-86400000).toISOString()).run();
    const sourceIp=request.headers.get("X-Forwarded-For")?.split(",")[0]?.trim() || request.headers.get("CF-Connecting-IP") || "unknown";
    const windowStart=Math.floor(Date.now()/60000);
    const globalRateKey=await sha256Hex("catalog:global");
    const clientRateKey=await sha256Hex("catalog:client:"+sourceIp);
    const [globalRate,clientRate]=await Promise.all([
      db.prepare("SELECT window_start AS windowStart,request_count AS requestCount FROM translation_rate_limits WHERE client_hash=?").bind(globalRateKey).first(),
      db.prepare("SELECT window_start AS windowStart,request_count AS requestCount FROM translation_rate_limits WHERE client_hash=?").bind(clientRateKey).first()
    ]);
    if((globalRate?.windowStart===windowStart && Number(globalRate.requestCount)>=25) ||
       (clientRate?.windowStart===windowStart && Number(clientRate.requestCount)>=10)) {
      if(cached)return new Response(cached.responseJson,{headers:{"Content-Type":"application/json; charset=utf-8",...corsHeaders,"Cache-Control":"public, max-age=30","X-Catalog-Cache":"STALE"}});
      return json({errors:[{message:"The shared anime catalogue is busy. Please retry in a minute."}]},429);
    }
    const upsertRate="INSERT INTO translation_rate_limits (client_hash,window_start,request_count) VALUES (?,?,1) ON CONFLICT(client_hash) DO UPDATE SET window_start=excluded.window_start,request_count=CASE WHEN translation_rate_limits.window_start=excluded.window_start THEN translation_rate_limits.request_count+1 ELSE 1 END";
    await Promise.all([
      db.prepare(upsertRate).bind(globalRateKey,windowStart).run(),
      db.prepare(upsertRate).bind(clientRateKey,windowStart).run()
    ]);
    try {
      const upstream = await fetch("https://graphql.anilist.co", {
        method: "POST",
        headers: { "Content-Type": "application/json", "Accept": "application/json", "User-Agent": "AnimeNight/1.0" },
        body: JSON.stringify({ query: data.query, variables }),
        signal: AbortSignal.timeout(15000)
      });
      const payload = await upstream.text();
      if (!upstream.ok) {
        console.error("AniList upstream returned non-success status", { status: upstream.status, retryAfter: upstream.headers.get("retry-after") || null });
        if (cached) return new Response(cached.responseJson, { headers: { "Content-Type": "application/json; charset=utf-8", ...corsHeaders, "Cache-Control": "public, max-age=30", "X-Catalog-Cache": "STALE" } });
        return new Response(JSON.stringify({ errors: [{ message: upstream.status === 429 ? "Anime catalogue is temporarily rate-limited. Please retry shortly." : "Anime catalogue provider is temporarily unavailable." }] }), { status: 503, headers: { "Content-Type": "application/json; charset=utf-8", ...corsHeaders, "Cache-Control": "no-store", "X-Catalog-Provider-Status": String(upstream.status) } });
      }
      let parsed;
      try { parsed = JSON.parse(payload); } catch { return json({ errors: [{ message: "Invalid response from anime catalogue." }] }, 502); }
      if (!parsed.errors?.length && parsed.data) {
        await db.prepare("INSERT INTO catalog_api_cache (cache_key,response_json,expires_at,created_at) VALUES (?,?,?,?) ON CONFLICT(cache_key) DO UPDATE SET response_json=excluded.response_json,expires_at=excluded.expires_at,created_at=excluded.created_at")
          .bind(cacheKey, payload, new Date(Date.now()+ttlMs).toISOString(), now()).run();
      }
      return new Response(payload, { status: upstream.status, headers: { "Content-Type": "application/json; charset=utf-8", ...corsHeaders, "Cache-Control": "public, max-age=60", "X-Catalog-Cache": "MISS" } });
    } catch (error) {
      if (cached) return new Response(cached.responseJson, { headers: { "Content-Type": "application/json; charset=utf-8", ...corsHeaders, "Cache-Control": "public, max-age=30", "X-Catalog-Cache": "STALE" } });
      console.error("AniList gateway error:", error);
      return json({ errors: [{ message: "Anime catalogue is unreachable from the server right now." }] }, 503);
    }
  }


  if (authUser?.status === "suspended" && path !== "/api/auth/logout") {
    return json({ error: "This account has been suspended. Contact an administrator." }, 403);
  }

  if(path==="/api/internal/email/dispatch"&&method==="POST"){
    const supplied=(request.headers.get("Authorization")||"").replace(/^Bearer\s+/i,"");
    if(!env.INTERNAL_API_TOKEN||supplied!==env.INTERNAL_API_TOKEN)return json({error:"Forbidden"},403);
    if(!env.MAILER_URL||!env.MAILER_TOKEN)return json({error:"Email delivery is not configured"},503);
    const q=await db.prepare("SELECT id,to_email AS toEmail,subject,text_body AS textBody,attempts FROM email_outbox WHERE status IN ('queued','retry') AND (next_attempt_at IS NULL OR next_attempt_at<=?) ORDER BY created_at ASC LIMIT 10").bind(now()).all();
    let sent=0,retried=0,failed=0;
    for(const mail of q.results){try{
      const r=await fetch(`${env.MAILER_URL.replace(/\/$/,"")}/send`,{method:"POST",headers:{"Content-Type":"application/json",Authorization:`Bearer ${env.MAILER_TOKEN}`},body:JSON.stringify({to:mail.toEmail,subject:mail.subject,text:mail.textBody})});
      if(!r.ok)throw Error(`Mailer returned HTTP ${r.status}`);
      await db.prepare("UPDATE email_outbox SET status='sent',sent_at=?,last_error=NULL WHERE id=?").bind(now(),mail.id).run();sent++;
    }catch(e){const attempts=Number(mail.attempts||0)+1,terminal=attempts>=8,delay=Math.min(3600,30*2**Math.min(attempts-1,7));
      await db.prepare("UPDATE email_outbox SET status=?,attempts=?,next_attempt_at=?,last_error=? WHERE id=?").bind(terminal?"failed":"retry",attempts,new Date(Date.now()+delay*1000).toISOString(),String(e?.message||"Delivery failed").slice(0,300),mail.id).run();if(terminal)failed++;else retried++;}}
    return json({success:true,processed:q.results.length,sent,retried,failed});
  }



  // External anime news is fetched by the server, not from visitors' browsers.
  if (path === "/api/news/world" && method === "GET") {
    const cacheKey = "ann-world-news-v1";
    const cached = await db.prepare("SELECT response_json AS responseJson, expires_at AS expiresAt FROM catalog_api_cache WHERE cache_key=?").bind(cacheKey).first();
    if (cached && Date.parse(cached.expiresAt) > Date.now()) {
      return new Response(cached.responseJson, { headers: { "Content-Type": "application/json; charset=utf-8", ...corsHeaders, "Cache-Control": "public, max-age=60", "X-News-Cache": "HIT" } });
    }
    try {
      const upstream = await fetch("https://www.animenewsnetwork.com/news/rss.xml?ann-edition=us", {
        headers: { "User-Agent": "AnimeNight/1.0 (+https://animenewsnetwork.com)", "Accept": "application/rss+xml, application/xml, text/xml" },
        signal: AbortSignal.timeout(15000)
      });
      if (!upstream.ok) throw new Error("News provider returned " + upstream.status);
      const xml = await upstream.text();
      const decode = value => String(value || "").replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
        .replace(/<[^>]+>/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
        .replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&#(\d+);/g, (_,n) => String.fromCodePoint(Number(n)))
        .replace(/&#x([\da-f]+);/gi, (_,n) => String.fromCodePoint(parseInt(n,16))).replace(/\s+/g," ").trim();
      const value = (block, tag) => decode(block.match(new RegExp("<"+tag+"\\b[^>]*>([\\s\\S]*?)</"+tag+">","i"))?.[1] || "");
      const articles = [...xml.matchAll(/<item\b[^>]*>([\s\S]*?)<\/item>/gi)].slice(0,30).map((match,index) => {
        const block = match[1], title = value(block,"title"), link = value(block,"link"), description = value(block,"description"), date = value(block,"pubDate");
        let safeUrl = "";
        try { const u = new URL(link); if (u.protocol === "https:" && (u.hostname === "animenewsnetwork.com" || u.hostname.endsWith(".animenewsnetwork.com"))) safeUrl = u.href; } catch {}
        return { id: value(block,"guid") || safeUrl || "ann-"+index, title, excerpt: description.slice(0,700), url: safeUrl, date, animeTitle: "Anime News Network" };
      }).filter(item => item.title && item.url);
      const payload = JSON.stringify({ success: true, articles });
      await db.prepare("INSERT INTO catalog_api_cache (cache_key,response_json,expires_at,created_at) VALUES (?,?,?,?) ON CONFLICT(cache_key) DO UPDATE SET response_json=excluded.response_json,expires_at=excluded.expires_at,created_at=excluded.created_at")
        .bind(cacheKey,payload,new Date(Date.now()+900000).toISOString(),now()).run();
      return new Response(payload, { headers: { "Content-Type": "application/json; charset=utf-8", ...corsHeaders, "Cache-Control": "public, max-age=60", "X-News-Cache": "MISS" } });
    } catch (error) {
      if (cached) return new Response(cached.responseJson, { headers: { "Content-Type": "application/json; charset=utf-8", ...corsHeaders, "Cache-Control": "public, max-age=30", "X-News-Cache": "STALE" } });
      console.error("Anime Night news gateway error:", error);
      return json({ success: false, articles: [], error: "External anime news is temporarily unavailable." }, 503);
    }
  }

  // Cached machine translation for API-sourced editorial/catalogue text.
  if (path === "/api/translate/status" && method === "GET") {
    return json({ available: Boolean(env.GOOGLE_TRANSLATE_API_KEY || env.DEEPL_API_KEY) });
  }
  if (path === "/api/translate" && method === "POST") {
    const sourceIp=request.headers.get("X-Forwarded-For")?.split(",")[0]?.trim() || request.headers.get("CF-Connecting-IP") || "unknown";
    const clientHash=await sha256Hex(sourceIp);
    const windowStart=Math.floor(Date.now()/60000);
    const usage=await db.prepare("SELECT window_start AS windowStart,request_count AS requestCount FROM translation_rate_limits WHERE client_hash=?").bind(clientHash).first();
    if(usage?.windowStart===windowStart && Number(usage.requestCount)>=30) return json({error:"Translation rate limit reached. Try again shortly."},429);
    const nextCount=usage?.windowStart===windowStart?Number(usage.requestCount)+1:1;
    await db.prepare("INSERT OR REPLACE INTO translation_rate_limits (client_hash,window_start,request_count) VALUES (?,?,?)").bind(clientHash,windowStart,nextCount).run();
    const data = await bodyOf(request);
    const target = String(data?.target || "").toLowerCase();
    const allowed = ["fa","ja","es","fr","de","pt","ko","zh"];
    const texts = Array.isArray(data?.texts) ? data.texts.slice(0,20).map(v => String(v ?? "")) : [];
    if (!allowed.includes(target) || !texts.length || texts.some(v => v.length > 4000) || texts.reduce((n,v)=>n+v.length,0)>24000) {
      return json({ error: "Invalid translation request" }, 400);
    }
    const keys = await Promise.all(texts.map(v => sha256Hex(v)));
    const cached = await Promise.all(keys.map((key,i)=>db.prepare("SELECT translated_text AS translatedText FROM translation_cache WHERE cache_key=? AND target_language=?").bind(key,target).first()));
    const translations = texts.map((v,i)=>cached[i]?.translatedText || null);
    const missing = texts.map((v,i)=>translations[i]===null?i:-1).filter(i=>i>=0);
    if (missing.length) {
      let translatedValues = [];
      if (target === "fa" && env.GOOGLE_TRANSLATE_API_KEY) {
        const response = await fetch("https://translation.googleapis.com/language/translate/v2?key="+encodeURIComponent(env.GOOGLE_TRANSLATE_API_KEY), {
          method:"POST", headers:{"Content-Type":"application/json"},
          body:JSON.stringify({q:missing.map(i=>texts[i]),target:"fa",format:"text"})
        });
        if (!response.ok) return json({ error:"Translation provider unavailable" }, 502);
        const payload=await response.json();
        translatedValues=(payload.data?.translations||[]).map(x=>x.translatedText||"");
      } else if (target !== "fa" && env.DEEPL_API_KEY) {
        const targetCode = ({pt:"PT-BR",zh:"ZH"})[target] || target.toUpperCase();
        const endpoint=env.DEEPL_API_URL || "https://api-free.deepl.com/v2/translate";
        const response=await fetch(endpoint,{method:"POST",headers:{"Authorization":"DeepL-Auth-Key "+env.DEEPL_API_KEY,"Content-Type":"application/json"},body:JSON.stringify({text:missing.map(i=>texts[i]),target_lang:targetCode,preserve_formatting:true})});
        if(!response.ok)return json({error:"Translation provider unavailable"},502);
        const payload=await response.json();
        translatedValues=(payload.translations||[]).map(x=>x.text||"");
      } else {
        return json({available:false,translations:texts},200);
      }
      for(let j=0;j<missing.length;j++){
        const index=missing[j],value=translatedValues[j]||texts[index];
        translations[index]=value;
        await db.prepare("INSERT OR REPLACE INTO translation_cache (cache_key,target_language,translated_text,created_at) VALUES (?,?,?,?)").bind(keys[index],target,value,now()).run();
      }
    }
    return json({available:true,translations});
  }

  // Public staff newsroom and role-protected publishing.
  if (path === "/api/staff-news" && method === "GET") {
    const result=await db.prepare("SELECT n.id,n.title,n.summary,n.body,n.cover_image_url AS coverImageUrl,n.source_url AS sourceUrl,n.created_at AS createdAt,n.published_at AS publishedAt,u.username AS author FROM staff_news n JOIN users u ON u.id=n.author_id WHERE n.status='published' ORDER BY n.published_at DESC LIMIT 100").all();
    return json({success:true,articles:result.results});
  }
  if (path === "/api/staff-news" && method === "POST") {
    if(!authUser || !["moderator","admin","super_admin"].includes(authUser.role)) return json({error:"Staff permissions required"},403);
    const data=await bodyOf(request),title=String(data?.title||"").trim(),summary=String(data?.summary||"").trim(),body=String(data?.body||"").trim();
    const coverImageUrl=String(data?.coverImageUrl||"").trim(),sourceUrl=String(data?.sourceUrl||"").trim();
    if(!validText(title,160)||!validText(body,15000)||summary.length>500) return json({error:"Enter a headline and article body within the allowed limits"},400);
    if(coverImageUrl && (!/^https:\/\//i.test(coverImageUrl)||coverImageUrl.length>1000)) return json({error:"Cover image must be an HTTPS URL"},400);
    if(sourceUrl && (!/^https:\/\//i.test(sourceUrl)||sourceUrl.length>1000)) return json({error:"Source must be an HTTPS URL"},400);
    const id=makeId(),created=now();
    await db.prepare("INSERT INTO staff_news (id,author_id,title,summary,body,cover_image_url,source_url,status,created_at,updated_at,published_at) VALUES (?,?,?,?,?,?,?,'published',?,?,?)").bind(id,authUser.id,title,summary,body,coverImageUrl,sourceUrl,created,created,created).run();
    await audit(authUser,"staff_news_published","staff_news",id,{title});
    return json({success:true,id},201);
  }
  const staffNewsMatch=path.match(/^\/api\/staff-news\/([^/]+)$/);
  if(staffNewsMatch && method==="DELETE"){
    if(!authUser || !["moderator","admin","super_admin"].includes(authUser.role)) return json({error:"Staff permissions required"},403);
    const item=await db.prepare("SELECT id,author_id AS authorId FROM staff_news WHERE id=?").bind(staffNewsMatch[1]).first();
    if(!item)return json({error:"Article not found"},404);
    if(item.authorId!==authUser.id && !["admin","super_admin"].includes(authUser.role))return json({error:"You can only remove your own articles"},403);
    await db.prepare("DELETE FROM staff_news WHERE id=?").bind(item.id).run();
    await audit(authUser,"staff_news_deleted","staff_news",item.id);
    return json({success:true});
  }

  if (path === "/api/auth/register" && method === "POST") {
    const data = await bodyOf(request);
    const email = String(data?.email || "").trim().toLowerCase();
    const username = String(data?.username || "").trim();
    const password = String(data?.password || "");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) return json({ error: "Enter a valid email address" }, 400);
    if (!/^[A-Za-z0-9_]{3,24}$/.test(username)) return json({ error: "Username must be 3–24 characters using letters, numbers, or underscore" }, 400);
    if (password.length < 10 || password.length > 128) return json({ error: "Password must be 10–128 characters" }, 400);
    const user = { id: makeId(), email, username, displayName: username, role: "user", status: "active", createdAt: now() };
    const encodedPassword = await passwordHash(password);
    try {
      await db.prepare("INSERT INTO users (id, email, username, display_name, role, status, password_hash, created_at) VALUES (?, ?, ?, ?, 'user', 'active', ?, ?)")
        .bind(user.id, email, username, username, encodedPassword, user.createdAt).run();
    } catch (error) {
      if (/unique|constraint/i.test(String(error?.message))) return json({ error: "Email or username is already registered" }, 409);
      throw error;
    }
    await transferLegacyData(db, data.legacyClientId, user.id);
    const session = await createSession(user, db);
    await queueEmail(db,user.id,email,"Welcome to Anime Night",`Hello ${username},\\n\\nYour Anime Night account is ready. You can now join discussions, follow creators and share your anime creations.\\n\\n— Anime Night`);
    return json({ success: true, token: session.token, expiresAt: session.expiresAt, user }, 201);
  }
  if (path === "/api/auth/login" && method === "POST") {
    const data = await bodyOf(request);
    const identifier = String(data?.identifier || "").trim();
    const password = String(data?.password || "");
    if (!identifier || !password) return json({ error: "Enter your email/username and password" }, 400);
    const row = await db.prepare("SELECT id, email, username, display_name AS displayName, role, status, password_hash AS passwordHash, created_at AS createdAt FROM users WHERE email = ? COLLATE NOCASE OR username = ? COLLATE NOCASE").bind(identifier, identifier).first();
    if (!row || !(await verifyPassword(password, row.passwordHash))) return json({ error: "Incorrect email/username or password" }, 401);
    if (row.status === "suspended") return json({ error: "This account has been suspended. Contact an administrator." }, 403);
    const user = { id: row.id, email: row.email, username: row.username, displayName: row.displayName || row.username, role: row.role || "user", status: row.status || "active", createdAt: row.createdAt };
    await transferLegacyData(db, data.legacyClientId, user.id);
    const session = await createSession(user, db);
    return json({ success: true, token: session.token, expiresAt: session.expiresAt, user });
  }
  if (path === "/api/auth/me" && method === "GET") {
    if (!authUser) return json({ error: "Authentication required" }, 401);
    return json({ success: true, user: { id: authUser.id, email: authUser.email, username: authUser.username, displayName: authUser.displayName, bio: authUser.bio || "", avatarUrl: authUser.avatarUrl || "", role: authUser.role, status: authUser.status, createdAt: authUser.createdAt } });
  }
  if (path === "/api/account/summary" && method === "GET") {
    if (!authUser) return json({ error: "Authentication required" }, 401);
    const [topics, replies, comments, groups, watchlist] = await Promise.all([
      db.prepare("SELECT COUNT(*) AS count FROM community_topics WHERE client_id = ?").bind(authUser.id).first(),
      db.prepare("SELECT COUNT(*) AS count FROM community_replies WHERE client_id = ?").bind(authUser.id).first(),
      db.prepare("SELECT COUNT(*) AS count FROM community_anime_comments WHERE client_id = ?").bind(authUser.id).first(),
      db.prepare("SELECT COUNT(*) AS count FROM community_groups WHERE client_id = ?").bind(authUser.id).first(),
      db.prepare("SELECT COUNT(*) AS count FROM community_watchlist WHERE client_id = ?").bind(authUser.id).first()
    ]);
    return json({ success: true, user: { id: authUser.id, username: authUser.username, displayName: authUser.displayName, email: authUser.email, bio: authUser.bio || "", avatarUrl: authUser.avatarUrl || "", role: authUser.role, status: authUser.status, createdAt: authUser.createdAt }, stats: { topics: topics.count, replies: replies.count, comments: comments.count, groups: groups.count, watchlist: watchlist.count } });
  }
  if (path === "/api/account/profile" && method === "PATCH") {
    if (!authUser) return json({ error: "Authentication required" }, 401);
    const data = await bodyOf(request);
    const displayName = String(data?.displayName || "").trim();
    const bio = String(data?.bio || "").trim();
    const avatarUrl = String(data?.avatarUrl || "").trim();
    if (!validText(displayName, 40)) return json({ error: "Display name must be 1–40 characters" }, 400);
    if (bio.length > 280) return json({ error: "Bio must be 280 characters or fewer" }, 400);
    if (avatarUrl && (!/^https:\/\//i.test(avatarUrl) || avatarUrl.length > 500)) return json({ error: "Avatar URL must be a valid HTTPS URL" }, 400);
    await db.prepare("UPDATE users SET display_name = ?, bio = ?, avatar_url = ? WHERE id = ?").bind(displayName, bio, avatarUrl, authUser.id).run();
    return json({ success: true, displayName, bio, avatarUrl });
  }

  if (path === "/api/account/preferences" && method === "GET") {
    if (!authUser) return json({ error: "Authentication required" }, 401);
    const row = await db.prepare("SELECT email_notifications AS emailNotifications FROM users WHERE id = ?").bind(authUser.id).first();
    return json({ success: true, preferences: { emailNotifications: Boolean(row?.emailNotifications) } });
  }
  if (path === "/api/account/preferences" && method === "PATCH") {
    if (!authUser) return json({ error: "Authentication required" }, 401);
    const data = await bodyOf(request);
    if (typeof data?.emailNotifications !== "boolean") return json({ error: "Invalid notification preference" }, 400);
    await db.prepare("UPDATE users SET email_notifications = ? WHERE id = ?").bind(data.emailNotifications ? 1 : 0, authUser.id).run();
    return json({ success: true, preferences: { emailNotifications: data.emailNotifications } });
  }

  if (path === "/api/social/users" && method === "GET") {
    const query = String(url.searchParams.get("q") || "").trim().slice(0, 40);
    const rows = await db.prepare(`SELECT id, username, display_name AS displayName, avatar_url AS avatarUrl, bio
      FROM users WHERE status = 'active' AND (? = '' OR username LIKE ? OR display_name LIKE ?)
      ORDER BY username LIMIT 60`).bind(query, `%${query}%`, `%${query}%`).all();
    return json({ success: true, users: rows.results, viewerId: authUser?.id || null });
  }
  const publicProfileMatch = path.match(/^\/api\/users\/([A-Za-z0-9_]{3,24})$/);
  if (publicProfileMatch && method === "GET") {
    const user = await db.prepare(`SELECT id, username, display_name AS displayName, avatar_url AS avatarUrl, bio, created_at AS createdAt
      FROM users WHERE username = ? COLLATE NOCASE AND status = 'active'`).bind(publicProfileMatch[1]).first();
    if (!user) return json({ error: "User not found" }, 404);
    const [followers, following, topics] = await Promise.all([
      db.prepare("SELECT COUNT(*) AS count FROM user_follows WHERE followed_id = ?").bind(user.id).first(),
      db.prepare("SELECT COUNT(*) AS count FROM user_follows WHERE follower_id = ?").bind(user.id).first(),
      db.prepare("SELECT COUNT(*) AS count FROM community_topics WHERE client_id = ?").bind(user.id).first()
    ]);
    const follows = authUser ? await db.prepare("SELECT 1 FROM user_follows WHERE follower_id = ? AND followed_id = ?").bind(authUser.id,user.id).first() : null;
    return json({ success: true, user, stats: { followers: followers.count, following: following.count, topics: topics.count }, isFollowing: Boolean(follows) });
  }

  async function createNotification(userId, actorId, kind, message, targetType = null, targetId = null) {
    if (!userId || userId === actorId) return;
    const id = makeId(), createdAt = now();
    await db.prepare("INSERT INTO user_notifications (id,user_id,actor_id,kind,message,target_type,target_id,is_read,created_at) VALUES (?,?,?,?,?,?,?,0,?)")
      .bind(id,userId,actorId,kind,message.slice(0,240),targetType,targetId,createdAt).run();
    const recipient = await db.prepare("SELECT email, email_notifications AS enabled FROM users WHERE id = ?").bind(userId).first();
    if (recipient?.enabled) {
      const actor = actorId ? await db.prepare("SELECT username FROM users WHERE id = ?").bind(actorId).first() : null;
      const subject = "Anime Night notification";
      const textBody = message;
      await db.prepare("INSERT INTO email_outbox (id,user_id,to_email,subject,text_body,status,created_at) VALUES (?,?,?,?,?,'queued',?)")
        .bind(makeId(),userId,recipient.email,subject,(actor?.username ? `@${actor.username}: ` : "")+textBody,createdAt).run();
    }
  }

  async function notifyMentions(text, actor, targetType, targetId) {
    const names = [...new Set((String(text || "").match(/@[A-Za-z0-9_]{3,24}/g) || []).map(x => x.slice(1).toLowerCase()))].slice(0,10);
    for (const name of names) {
      const mentioned = await db.prepare("SELECT id, username FROM users WHERE username = ? COLLATE NOCASE AND status = 'active'").bind(name).first();
      if (mentioned) await createNotification(mentioned.id,actor.id,"mention",`@${actor.username} mentioned you`,targetType,targetId);
    }
  }

  const followMatch = path.match(/^\/api\/social\/users\/([^/]+)\/follow$/);
  if (followMatch && (method === "POST" || method === "DELETE")) {
    if (!authUser) return json({ error: "Authentication required" }, 401);
    const target = await db.prepare("SELECT id, username FROM users WHERE id = ? AND status = 'active'").bind(followMatch[1]).first();
    if (!target) return json({ error: "User not found" }, 404);
    if (target.id === authUser.id) return json({ error: "You cannot follow yourself" }, 400);
    if (method === "POST") {
      const followResult = await db.prepare("INSERT OR IGNORE INTO user_follows (follower_id,followed_id,created_at) VALUES (?,?,?)").bind(authUser.id,target.id,now()).run();
      if (followResult.meta?.changes > 0) await createNotification(target.id,authUser.id,"follow",`@${authUser.username} followed you`,"profile",target.id);
    } else await db.prepare("DELETE FROM user_follows WHERE follower_id = ? AND followed_id = ?").bind(authUser.id,target.id).run();
    return json({ success: true, following: method === "POST" });
  }
  if (path === "/api/social/following" && method === "GET") {
    if (!authUser) return json({ error: "Authentication required" }, 401);
    const rows = await db.prepare(`SELECT u.id,u.username,u.display_name AS displayName,u.avatar_url AS avatarUrl
      FROM user_follows f JOIN users u ON u.id=f.followed_id WHERE f.follower_id=? ORDER BY f.created_at DESC`).bind(authUser.id).all();
    return json({ success: true, users: rows.results });
  }

  if (path === "/api/social/notifications" && method === "GET") {
    if (!authUser) return json({ error: "Authentication required" }, 401);
    const rows = await db.prepare(`SELECT n.id,n.kind,n.message,n.target_type AS targetType,n.target_id AS targetId,
      n.is_read AS isRead,n.created_at AS createdAt,u.username AS actorUsername
      FROM user_notifications n LEFT JOIN users u ON u.id=n.actor_id
      WHERE n.user_id=? ORDER BY n.created_at DESC LIMIT 100`).bind(authUser.id).all();
    return json({ success: true, notifications: rows.results, unread: rows.results.filter(x=>!x.isRead).length });
  }
  const notificationMatch = path.match(/^\/api\/social\/notifications\/([^/]+)$/);
  if (notificationMatch && method === "PATCH") {
    if (!authUser) return json({ error: "Authentication required" }, 401);
    await db.prepare("UPDATE user_notifications SET is_read=1 WHERE id=? AND user_id=?").bind(notificationMatch[1],authUser.id).run();
    return json({ success: true });
  }
  if (path === "/api/social/notifications/read-all" && method === "POST") {
    if (!authUser) return json({ error: "Authentication required" }, 401);
    await db.prepare("UPDATE user_notifications SET is_read=1 WHERE user_id=?").bind(authUser.id).run();
    return json({ success: true });
  }

  if (path === "/api/social/messages" && method === "GET") {
    if (!authUser) return json({ error: "Authentication required" }, 401);
    const otherId = String(url.searchParams.get("with") || "");
    if (!otherId) return json({ error: "Conversation user is required" }, 400);
    const rows = await db.prepare(`SELECT m.id,m.sender_id AS senderId,m.recipient_id AS recipientId,m.content,m.created_at AS createdAt,
      m.read_at AS readAt,u.username AS senderUsername
      FROM direct_messages m JOIN users u ON u.id=m.sender_id
      WHERE (m.sender_id=? AND m.recipient_id=?) OR (m.sender_id=? AND m.recipient_id=?)
      ORDER BY m.created_at ASC LIMIT 200`).bind(authUser.id,otherId,otherId,authUser.id).all();
    await db.prepare("UPDATE direct_messages SET read_at=? WHERE sender_id=? AND recipient_id=? AND read_at IS NULL").bind(now(),otherId,authUser.id).run();
    return json({ success: true, messages: rows.results });
  }
  if (path === "/api/social/messages" && method === "POST") {
    if (!authUser) return json({ error: "Authentication required" }, 401);
    const data = await bodyOf(request), recipientId = String(data?.recipientId || ""), content = String(data?.content || "").trim();
    const recipient = await db.prepare("SELECT id FROM users WHERE id=? AND status='active'").bind(recipientId).first();
    if (!recipient || recipientId===authUser.id || !validText(content,2000)) return json({ error: "Invalid message or recipient" }, 400);
    const id=makeId(), createdAt=now();
    await db.prepare("INSERT INTO direct_messages (id,sender_id,recipient_id,content,created_at) VALUES (?,?,?,?,?)").bind(id,authUser.id,recipientId,content,createdAt).run();
    await createNotification(recipientId,authUser.id,"message",`@${authUser.username} sent you a message`,"message",id);
    return json({ success: true, id, createdAt },201);
  }

  if (path === "/api/admin/email-outbox" && method === "GET") {
    if (!authUser || authUser.role !== "super_admin") return json({ error: "Super Admin access required" },403);
    const rows=await db.prepare("SELECT id,to_email AS toEmail,subject,status,created_at AS createdAt FROM email_outbox ORDER BY created_at DESC LIMIT 100").all();
    return json({ success:true,items:rows.results,deliveryEnabled:Boolean(env.MAILER_URL&&env.MAILER_TOKEN&&env.INTERNAL_API_TOKEN) });
  }

  const isStaff = user => ["moderator", "admin", "super_admin"].includes(user?.role);
  const isAdmin = user => ["admin", "super_admin"].includes(user?.role);
  const isSuperAdmin = user => user?.role === "super_admin";
  async function audit(actor, action, targetType = null, targetId = null, details = null) {
    await db.prepare("INSERT INTO admin_audit_log (id, actor_id, action, target_type, target_id, details, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)")
      .bind(makeId(), actor.id, action, targetType, targetId, details ? JSON.stringify(details) : null, now()).run();
  }

  if (path.startsWith("/api/admin/")) {
    if (!authUser) return json({ error: "Authentication required" }, 401);
    if (!isStaff(authUser)) return json({ error: "Administrator access required" }, 403);
  }

  if (path === "/api/admin/overview" && method === "GET") {
    if (!isAdmin(authUser)) return json({ error: "Admin role required" }, 403);
    const [users, activeUsers, topics, replies, comments, groups] = await Promise.all([
      db.prepare("SELECT COUNT(*) AS count FROM users").first(),
      db.prepare("SELECT COUNT(*) AS count FROM users WHERE status = 'active'").first(),
      db.prepare("SELECT COUNT(*) AS count FROM community_topics").first(),
      db.prepare("SELECT COUNT(*) AS count FROM community_replies").first(),
      db.prepare("SELECT COUNT(*) AS count FROM community_anime_comments").first(),
      db.prepare("SELECT COUNT(*) AS count FROM community_groups").first()
    ]);
    return json({ success: true, stats: { users: users.count, activeUsers: activeUsers.count, topics: topics.count, replies: replies.count, comments: comments.count, groups: groups.count } });
  }

  if (path === "/api/admin/users" && method === "GET") {
    if (!isAdmin(authUser)) return json({ error: "Admin role required" }, 403);
    const result = await db.prepare("SELECT id, username, email, role, status, created_at AS createdAt FROM users ORDER BY created_at DESC LIMIT 200").all();
    return json({ success: true, users: result.results });
  }

  const adminUserMatch = path.match(/^\/api\/admin\/users\/([^/]+)$/);
  if (adminUserMatch && method === "PATCH") {
    if (!isAdmin(authUser)) return json({ error: "Admin role required" }, 403);
    const targetId = adminUserMatch[1];
    const data = await bodyOf(request);
    const target = await db.prepare("SELECT id, role, status FROM users WHERE id = ?").bind(targetId).first();
    if (!target) return json({ error: "User not found" }, 404);
    const updates = [];
    const params = [];
    if (data?.status !== undefined) {
      if (!["active", "suspended"].includes(data.status)) return json({ error: "Invalid account status" }, 400);
      if (target.role === "super_admin" && !isSuperAdmin(authUser)) return json({ error: "Only the Super Admin can change this account" }, 403);
      updates.push("status = ?"); params.push(data.status);
    }
    if (data?.role !== undefined) {
      if (!isSuperAdmin(authUser)) return json({ error: "Only the Super Admin can change roles" }, 403);
      if (!["user", "moderator", "admin", "super_admin"].includes(data.role)) return json({ error: "Invalid role" }, 400);
      if (target.role === "super_admin" && target.id !== authUser.id) return json({ error: "Another Super Admin cannot be changed here" }, 403);
      if (target.id === authUser.id && data.role !== "super_admin") return json({ error: "You cannot remove your own Super Admin role" }, 403);
      updates.push("role = ?"); params.push(data.role);
    }
    if (!updates.length) return json({ error: "No changes supplied" }, 400);
    params.push(targetId);
    await db.prepare(`UPDATE users SET ${updates.join(", ")} WHERE id = ?`).bind(...params).run();
    await audit(authUser, "user_updated", "user", targetId, { role: data.role, status: data.status });
    return json({ success: true });
  }

  if (path === "/api/admin/content" && method === "GET") {
    const kind = url.searchParams.get("kind") || "topics";
    const limit = Math.min(Math.max(Number(url.searchParams.get("limit")) || 50, 1), 100);
    let result;
    if (kind === "topics") result = await db.prepare("SELECT id, title AS label, author, created_at AS createdAt FROM community_topics ORDER BY created_at DESC LIMIT ?").bind(limit).all();
    else if (kind === "replies") result = await db.prepare("SELECT id, content AS label, author, created_at AS createdAt FROM community_replies ORDER BY created_at DESC LIMIT ?").bind(limit).all();
    else if (kind === "comments") result = await db.prepare("SELECT id, content AS label, author, created_at AS createdAt FROM community_anime_comments ORDER BY created_at DESC LIMIT ?").bind(limit).all();
    else if (kind === "groups") result = await db.prepare("SELECT id, name AS label, owner AS author, created_at AS createdAt FROM community_groups ORDER BY created_at DESC LIMIT ?").bind(limit).all();
    else return json({ error: "Unknown content type" }, 400);
    return json({ success: true, kind, items: result.results });
  }

  const adminContentMatch = path.match(/^\/api\/admin\/content\/(topics|replies|comments|groups)\/([^/]+)$/);
  if (adminContentMatch && method === "DELETE") {
    if (!isStaff(authUser)) return json({ error: "Moderator access required" }, 403);
    const [, kind, id] = adminContentMatch;
    if (kind === "topics") {
      await db.prepare("DELETE FROM community_replies WHERE topic_id = ?").bind(id).run();
      await db.prepare("DELETE FROM community_topic_likes WHERE topic_id = ?").bind(id).run();
      await db.prepare("DELETE FROM community_topics WHERE id = ?").bind(id).run();
    } else if (kind === "replies") await db.prepare("DELETE FROM community_replies WHERE id = ?").bind(id).run();
    else if (kind === "comments") await db.prepare("DELETE FROM community_anime_comments WHERE id = ?").bind(id).run();
    else {
      const topics = await db.prepare("SELECT id FROM community_topics WHERE group_id = ?").bind(id).all();
      for (const topic of topics.results) {
        await db.prepare("DELETE FROM community_replies WHERE topic_id = ?").bind(topic.id).run();
        await db.prepare("DELETE FROM community_topic_likes WHERE topic_id = ?").bind(topic.id).run();
      }
      await db.prepare("DELETE FROM community_topics WHERE group_id = ?").bind(id).run();
      await db.prepare("DELETE FROM community_group_members WHERE group_id = ?").bind(id).run();
      await db.prepare("DELETE FROM community_groups WHERE id = ?").bind(id).run();
    }
    await audit(authUser, "content_deleted", kind, id);
    return json({ success: true });
  }

  if (path === "/api/admin/audit" && method === "GET") {
    if (!isSuperAdmin(authUser)) return json({ error: "Super Admin role required" }, 403);
    const result = await db.prepare("SELECT l.id, u.username AS actor, l.action, l.target_type AS targetType, l.target_id AS targetId, l.details, l.created_at AS createdAt FROM admin_audit_log l LEFT JOIN users u ON u.id = l.actor_id ORDER BY l.created_at DESC LIMIT 100").all();
    return json({ success: true, entries: result.results });
  }

  // Public YouTube feed. Shorts are classified using YouTube's own /shorts/ route.
  if (path === "/api/videos/feed" && method === "GET") {
    const sourceRows = await db.prepare("SELECT id, channel_id AS channelId, title FROM youtube_video_sources ORDER BY created_at DESC LIMIT 12").all();
    const batches = await Promise.all(sourceRows.results.map(async source => {
      try {
        const response = await fetch("https://www.youtube.com/feeds/videos.xml?channel_id=" + encodeURIComponent(source.channelId), { headers: { "Accept": "application/atom+xml, application/xml, text/xml" } });
        if (!response.ok) return [];
        const xml = await response.text();
        const entries = [...xml.matchAll(/<entry>([\s\S]*?)<\/entry>/g)].slice(0, 3).map(match => match[1]);
        const readTag = (entry, tag) => {
          const match = entry.match(new RegExp("<" + tag + "[^>]*>([\\s\\S]*?)</" + tag + ">"));
          return match ? match[1].replace(/<!\[CDATA\[|\]\]>/g, "").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&#39;/g, "'").trim() : "";
        };
        const candidates = entries.map(entry => {
          const videoId = readTag(entry, "yt:videoId");
          if (!/^[A-Za-z0-9_-]{11}$/.test(videoId)) return null;
          return { id: videoId, title: readTag(entry, "title"), channel: source.title,
            channelId: source.channelId, publishedAt: readTag(entry, "published"),
            thumbnail: "https://i.ytimg.com/vi/" + videoId + "/hqdefault.jpg",
            embedUrl: "https://www.youtube-nocookie.com/embed/" + videoId,
            watchUrl: "https://www.youtube.com/watch?v=" + videoId };
        }).filter(Boolean);
        return await Promise.all(candidates.map(async video => {
          try {
            const probe = await fetch("https://www.youtube.com/shorts/" + video.id, {
              redirect: "follow", headers: { "Accept": "text/html", "User-Agent": "Mozilla/5.0 (compatible; AnimeNightFeed/1.0)" }
            });
            const finalPath = new URL(probe.url || ("https://www.youtube.com/shorts/" + video.id)).pathname;
            if (/\/shorts\//.test(finalPath)) video.isShort = true;
            else if (/\/watch/.test(finalPath)) video.isShort = false;
            else if (/(^|\s)#?shorts?(\s|$)/i.test(video.title)) video.isShort = true;
            else video.isShort = null;
          } catch {
            video.isShort = /(^|\s)#?shorts?(\s|$)/i.test(video.title) ? true : null;
          }
          return video;
        }));
      } catch { return []; }
    }));
    const allVideos = batches.flat().sort((a,b) => new Date(b.publishedAt) - new Date(a.publishedAt));
    const shorts = allVideos.filter(video => video.isShort === true).slice(0, 40);
    const videos = allVideos.filter(video => video.isShort !== true).slice(0, 60);
    return json({ success: true, videos, shorts, sourceCount: sourceRows.results.length });
  }

  if (path === "/api/creations" && method === "GET") {
    const mine = url.searchParams.get("mine") === "1";
    if (mine && !authUser) return json({ error: "Authentication required" }, 401);
    const result = mine
      ? await db.prepare("SELECT id, user_id AS userId, title, description, category, media_key AS mediaKey, media_type AS mediaType, original_filename AS filename, file_size AS fileSize, status, rejection_reason AS rejectionReason, created_at AS createdAt, published_at AS publishedAt FROM community_creations WHERE user_id = ? ORDER BY created_at DESC LIMIT 100").bind(authUser.id).all()
      : await db.prepare("SELECT c.id, c.user_id AS userId, c.title, c.description, c.category, c.media_key AS mediaKey, c.media_type AS mediaType, c.original_filename AS filename, c.file_size AS fileSize, c.created_at AS createdAt, c.published_at AS publishedAt, u.username AS author FROM community_creations c JOIN users u ON u.id = c.user_id WHERE c.status = 'approved' ORDER BY c.published_at DESC LIMIT 100").all();
    return json({ success: true, items: result.results.map(item => ({ ...item, mediaUrl: `/media/${encodeURIComponent(item.mediaKey)}` })) });
  }

  if (path === "/api/creations" && method === "POST") {
    if (!authUser) return json({ error: "Please sign in before submitting an artwork" }, 401);
    if (!env.MEDIA && !storageConfigured(env)) return json({ error: "Media storage is not configured. Configure MinIO/S3 or Cloudflare R2." }, 503);
    const contentLength = Number(request.headers.get("Content-Length") || 0);
    if (contentLength > 50 * 1024 * 1024) return json({ error: "Maximum upload size is 50 MB" }, 413);
    const form = await request.formData();
    const file = form.get("file");
    const title = String(form.get("title") || "").trim();
    const description = String(form.get("description") || "").trim();
    const category = String(form.get("category") || "other");
    const allowedCategories = ["edit", "fanart", "drawing", "video", "other"];
    const allowedTypes = ["image/jpeg", "image/png", "image/webp", "image/gif", "video/mp4", "video/webm", "video/quicktime"];
    if (!file || typeof file.arrayBuffer !== "function" || !file.size) return json({ error: "Choose an image or video file" }, 400);
    if (file.size > 50 * 1024 * 1024) return json({ error: "Maximum upload size is 50 MB" }, 413);
    if (!allowedTypes.includes(file.type)) return json({ error: "Supported formats: JPG, PNG, WebP, GIF, MP4, WebM and MOV" }, 415);
    if (!validText(title, 90) || description.length > 500 || !allowedCategories.includes(category)) return json({ error: "Check the title, description and category" }, 400);
    const pendingCount = await db.prepare("SELECT COUNT(*) AS count FROM community_creations WHERE user_id = ? AND status = 'pending'").bind(authUser.id).first();
    if (pendingCount.count >= 5) return json({ error: "You can have up to 5 submissions waiting for review at a time" }, 429);
    const signature = new Uint8Array(await file.slice(0, 16).arrayBuffer());
    const ascii = (start, end) => String.fromCharCode(...signature.slice(start, end));
    const validSignature = file.type === "image/jpeg" ? signature[0] === 0xff && signature[1] === 0xd8 && signature[2] === 0xff
      : file.type === "image/png" ? signature[0] === 0x89 && signature[1] === 0x50 && signature[2] === 0x4e && signature[3] === 0x47 && signature[4] === 0x0d && signature[5] === 0x0a && signature[6] === 0x1a && signature[7] === 0x0a
      : file.type === "image/gif" ? ["GIF87a", "GIF89a"].includes(ascii(0, 6))
      : file.type === "image/webp" ? ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP"
      : file.type === "video/webm" ? signature[0] === 0x1a && signature[1] === 0x45 && signature[2] === 0xdf && signature[3] === 0xa3
      : ["video/mp4", "video/quicktime"].includes(file.type) ? ascii(4, 8) === "ftyp" : false;
    if (!validSignature) return json({ error: "The file content does not match its declared format" }, 415);
    const extension = ({ "image/jpeg":"jpg", "image/png":"png", "image/webp":"webp", "image/gif":"gif", "video/mp4":"mp4", "video/webm":"webm", "video/quicktime":"mov" })[file.type];
    const id = makeId();
    const mediaKey = `creations/${id}.${extension}`;
    await mediaPut(env,mediaKey,file.stream(),file.type);
    try {
      await db.prepare("INSERT INTO community_creations (id, user_id, title, description, category, media_key, media_type, original_filename, file_size, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?)")
        .bind(id, authUser.id, title, description, category, mediaKey, file.type, String(file.name || `upload.${extension}`).slice(0, 180), file.size, now()).run();
    } catch (error) { await mediaDelete(env,mediaKey); throw error; }
    return json({ success: true, id, status: "pending", message: "Your submission is waiting for Super Admin approval." }, 201);
  }

  if (path === "/api/admin/creations" && method === "GET") {
    if (authUser?.role !== "super_admin") return json({ error: "Super Admin access required" }, 403);
    const result = await db.prepare("SELECT c.id, c.user_id AS userId, c.title, c.description, c.category, c.media_key AS mediaKey, c.media_type AS mediaType, c.original_filename AS filename, c.file_size AS fileSize, c.status, c.created_at AS createdAt, u.username AS author FROM community_creations c JOIN users u ON u.id = c.user_id WHERE c.status = 'pending' ORDER BY c.created_at ASC LIMIT 100").all();
    return json({ success: true, items: result.results.map(item => ({ ...item, mediaUrl: `/media/${encodeURIComponent(item.mediaKey)}` })) });
  }

  const reviewMatch = path.match(/^\/api\/admin\/creations\/([^/]+)\/review$/);
  if (reviewMatch && method === "POST") {
    if (authUser?.role !== "super_admin") return json({ error: "Super Admin access required" }, 403);
    const data = await bodyOf(request);
    if (!["approve", "reject"].includes(data?.action)) return json({ error: "Choose approve or reject" }, 400);
    const item = await db.prepare("SELECT id, media_key AS mediaKey, status FROM community_creations WHERE id = ?").bind(reviewMatch[1]).first();
    if (!item) return json({ error: "Submission not found" }, 404);
    if (item.status !== "pending") return json({ error: "This submission has already been reviewed" }, 409);
    const status = data.action === "approve" ? "approved" : "rejected";
    await db.prepare("UPDATE community_creations SET status = ?, rejection_reason = ?, reviewed_at = ?, reviewed_by = ?, published_at = ? WHERE id = ? AND status = 'pending'")
      .bind(status, status === "rejected" ? String(data.reason || "Not approved").slice(0, 300) : null, now(), authUser.id, status === "approved" ? now() : null, item.id).run();
    if (status === "rejected") await mediaDelete(env,item.mediaKey);
    await audit(authUser, `creation_${status}`, "creation", item.id);
    return json({ success: true, status });
  }

  const deleteCreationMatch = path.match(/^\/api\/admin\/creations\/([^/]+)$/);
  if (deleteCreationMatch && method === "DELETE") {
    if (!isAdmin(authUser)) return json({ error: "Admin role required" }, 403);
    const item = await db.prepare("SELECT id, media_key AS mediaKey FROM community_creations WHERE id = ?").bind(deleteCreationMatch[1]).first();
    if (!item) return json({ error: "Submission not found" }, 404);
    await db.prepare("DELETE FROM community_creations WHERE id = ?").bind(item.id).run();
    await mediaDelete(env,item.mediaKey);
    await audit(authUser, "creation_deleted", "creation", item.id);
    return json({ success: true });
  }

  if (path === "/api/admin/video-sources" && method === "GET") {
    if (!isAdmin(authUser)) return json({ error: "Admin role required" }, 403);
    const result = await db.prepare("SELECT id, channel_id AS channelId, title, created_at AS createdAt FROM youtube_video_sources ORDER BY created_at DESC").all();
    return json({ success: true, sources: result.results });
  }
  if (path === "/api/admin/video-sources" && method === "POST") {
    if (!isAdmin(authUser)) return json({ error: "Admin role required" }, 403);
    const data = await bodyOf(request);
    const rawChannelId = String(data?.channelId || "").trim();
    const channelId = rawChannelId.match(/UC[A-Za-z0-9_-]{20,30}/)?.[0] || rawChannelId;
    const title = String(data?.title || "").trim();
    if (!/^UC[A-Za-z0-9_-]{20,30}$/.test(channelId) || !validText(title, 80)) return json({ error: "Enter a valid YouTube channel ID (UC…) or /channel/ URL and channel title" }, 400);
    try {
      await db.prepare("INSERT INTO youtube_video_sources (id, channel_id, title, created_by, created_at) VALUES (?, ?, ?, ?, ?)")
        .bind(makeId(), channelId, title, authUser.id, now()).run();
    } catch (error) { if (/unique|constraint/i.test(String(error?.message))) return json({ error: "This channel is already in the feed" }, 409); throw error; }
    await audit(authUser, "youtube_source_added", "youtube_channel", channelId, { title });
    return json({ success: true });
  }
  const sourceMatch = path.match(/^\/api\/admin\/video-sources\/([^/]+)$/);
  if (sourceMatch && method === "DELETE") {
    if (!isAdmin(authUser)) return json({ error: "Admin role required" }, 403);
    await db.prepare("DELETE FROM youtube_video_sources WHERE id = ?").bind(sourceMatch[1]).run();
    await audit(authUser, "youtube_source_deleted", "youtube_channel", sourceMatch[1]);
    return json({ success: true });
  }

  if (path === "/api/auth/logout" && method === "POST") {
    if (!authUser) return json({ error: "Authentication required" }, 401);
    await db.prepare("DELETE FROM auth_sessions WHERE token_hash = ?").bind(await digest(bearerToken(request))).run();
    return json({ success: true });
  }
  if (path === "/api/auth/claim-legacy" && method === "POST") {
    if (!authUser) return json({ error: "Authentication required" }, 401);
    const data = await bodyOf(request);
    await transferLegacyData(db, data?.legacyClientId, authUser.id);
    return json({ success: true });
  }
  if ((method === "POST" || method === "DELETE") && !["/api/auth/register", "/api/auth/login"].includes(path) && !authUser) {
    return json({ error: "Please sign in to continue" }, 401);
  }
  if ((path === "/api/groups" || path === "/api/watchlist") && method === "GET" && !authUser) {
    return json({ error: "Please sign in to view your account data" }, 401);
  }

  // One-time import of data from the previous browser-only version.
  if (path === "/api/migrate" && method === "POST") {
    const data = await bodyOf(request);
    const user = identity(data, authUser);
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
    const user = identity(data, authUser);
    if (!user || !validText(data.id, 100)) return json({ error: "Invalid comment data" }, 400);
    const result = await db.prepare("DELETE FROM community_anime_comments WHERE id = ? AND client_id = ?").bind(data.id, user.clientId).run();
    return json({ success: true, deleted: result.meta?.changes > 0 });
  }

  if (path === "/api/anime-comments" && method === "POST") {
    const data = await bodyOf(request);
    const user = identity(data, authUser);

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
    if (authUser) await notifyMentions(data.content, authUser, "anime_comment", id);

    return json({ success: true, id }, 201);
  }

  // Topics
  if (path === "/api/topics" && method === "GET") {
    const clientId = authUser?.clientId || "";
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
    const user = identity(data, authUser);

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
    if (authUser) await notifyMentions(data.title + " " + data.content, authUser, "topic", id);

    return json({ success: true, id }, 201);
  }

  // Topic replies
  const repliesMatch = path.match(/^\/api\/topics\/([^/]+)\/replies$/);

  if (repliesMatch && method === "GET") {
    const topic = await db.prepare("SELECT group_id AS groupId FROM community_topics WHERE id = ?").bind(repliesMatch[1]).first();
    if (!topic) return json({ error: "Topic not found" }, 404);
    if (topic.groupId) {
      const group = await db.prepare("SELECT visibility FROM community_groups WHERE id = ?").bind(topic.groupId).first();
      const clientId = authUser?.clientId || "";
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
    const user = identity(data, authUser);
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
    if (authUser) await notifyMentions(data.content, authUser, "topic", topicId);

    return json({ success: true, id }, 201);
  }

  const topicDeleteMatch = path.match(/^\/api\/topics\/([^/]+)$/);
  if (topicDeleteMatch && method === "DELETE") {
    const data = await bodyOf(request);
    const user = identity(data, authUser);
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
    const user = identity(data, authUser);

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
    const user = identity(data, authUser);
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
    const clientId = authUser?.clientId || "";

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
    const user = identity(data, authUser);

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
    const user = identity(data, authUser);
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
    const clientId = authUser?.clientId || "";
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
    const user = identity(data, authUser);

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
    const user = identity(data, authUser);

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


    if (url.pathname === "/api/catalog/image" && request.method === "GET") {
      try {
        const raw = url.searchParams.get("url") || "";
        if (raw.length > 2048) return new Response("Image URL too long", { status: 400 });
        const imageUrl = new URL(raw);
        if (imageUrl.protocol !== "https:" || !/^s[0-9]+[.]anilist[.]co$/i.test(imageUrl.hostname)) {
          return new Response("Invalid image source", { status: 400 });
        }
        const cacheKey = "catalog-images/" + await sha256Hex(imageUrl.href);
        if (storageConfigured(env) || env.MEDIA) {
          const cachedImage = await mediaGet(env, cacheKey);
          if (cachedImage) {
            const headers = new Headers(corsHeaders);
            headers.set("Content-Type", cachedImage.headers?.get("content-type") || "image/jpeg");
            headers.set("Cache-Control", "public, max-age=604800, immutable");
            headers.set("X-Image-Cache", "HIT");
            headers.set("X-Content-Type-Options", "nosniff");
            return new Response(cachedImage.body, { headers });
          }
        }
        const upstream = await fetch(imageUrl, { headers: { "User-Agent": "AnimeNight/1.0", "Accept": "image/avif,image/webp,image/png,image/jpeg,*/*;q=0.5" }, signal: AbortSignal.timeout(15000) });
        const finalImageUrl = new URL(upstream.url || imageUrl.href);
        if (finalImageUrl.protocol !== "https:" || !/^s[0-9]+[.]anilist[.]co$/i.test(finalImageUrl.hostname)) return new Response("Invalid image redirect", { status: 502 });
        if (!upstream.ok) return new Response("Image provider unavailable", { status: 502 });
        const type = (upstream.headers.get("content-type") || "").split(";")[0].toLowerCase();
        if (!["image/jpeg","image/png","image/webp","image/gif"].includes(type)) return new Response("Unsupported image type", { status: 415 });
        const bytes = await upstream.arrayBuffer();
        if (bytes.byteLength > 12 * 1024 * 1024) return new Response("Image too large", { status: 413 });
        if (storageConfigured(env) || env.MEDIA) {
          try { await mediaPut(env, cacheKey, new Response(bytes).body, type); } catch (e) { console.warn("Image cache write failed:", e?.message); }
        }
        const headers = new Headers(corsHeaders);
        headers.set("Content-Type", type);
        headers.set("Cache-Control", "public, max-age=86400");
        headers.set("X-Image-Cache", "MISS");
        headers.set("X-Content-Type-Options", "nosniff");
        return new Response(bytes, { headers });
      } catch (error) {
        console.error("Anime Night image proxy error:", error);
        return new Response("Image provider unavailable", { status: 502 });
      }
    }

    if (url.pathname.startsWith("/media/")) {
      if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: corsHeaders });
      try {
        if (!env.DB || (!env.MEDIA && !storageConfigured(env))) return new Response("Media storage unavailable", { status: 503 });
        await setup(env.DB);
        const key = decodeURIComponent(url.pathname.slice("/media/".length));
        if (!key.startsWith("creations/") || key.includes("..")) return new Response("Not found", { status: 404 });
        const item = await env.DB.prepare("SELECT user_id AS userId, status FROM community_creations WHERE media_key = ?").bind(key).first();
        const viewer = await getAuthUser(request, env.DB);
        if (!item || (item.status !== "approved" && item.userId !== viewer?.id && viewer?.role !== "super_admin")) return new Response("Not found", { status: 404 });
        const object = await mediaGet(env,key);
        if (!object) return new Response("Not found", { status: 404 });
        const headers = new Headers(corsHeaders);
        if(typeof object.writeHttpMetadata==="function")object.writeHttpMetadata(headers);else{headers.set("Content-Type",object.headers.get("content-type")||"application/octet-stream");const etag=object.headers.get("etag");if(etag)headers.set("ETag",etag);}
        headers.set("Access-Control-Allow-Origin", "*");
        headers.set("Cache-Control", item.status === "approved" ? "public, max-age=3600" : "private, no-store");
        headers.set("X-Content-Type-Options", "nosniff");
        return new Response(object.body, { headers });
      } catch (error) {
        console.error("Anime Night media error:", error);
        return new Response("Media error", { status: 500 });
      }
    }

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
