import React, { useEffect, useState } from "react";
import { accountApi } from "./communityApi";
import { MediaAdminPanel } from "./MediaHub";
import { StaffNewsManager } from "./NewsCenter";
import { ShieldCheck, UserRound, Users, MessageSquare, MessagesSquare, UsersRound, Bookmark, RefreshCw, Save, Trash2, Shield, Ban, CheckCircle2, Activity } from "lucide-react";

const roleNames = {
  user: { en: "User", fa: "کاربر" },
  moderator: { en: "Moderator", fa: "ناظر" },
  admin: { en: "Admin", fa: "مدیر" },
  super_admin: { en: "Super Admin", fa: "مدیر ارشد" }
};
const labels = {
  en: { account:"Account dashboard", welcome:"Your Anime Night account at a glance.", display:"Display name", save:"Save profile", joined:"Joined", role:"Role", status:"Status", active:"Active", suspended:"Suspended", stats:"Your activity", topics:"Topics", replies:"Replies", comments:"Anime comments", groups:"Groups", watchlist:"Watchlist", loading:"Loading account data…", saved:"Profile updated.", admin:"Administration", overview:"Site overview", users:"Users", content:"Community moderation", audit:"Audit log", kind:"Content type", delete:"Delete", suspend:"Suspend", activate:"Reactivate", user:"User", moderator:"Moderator", adminRole:"Admin", superAdmin:"Super Admin", refresh:"Refresh", noItems:"No records found.", confirm:"Delete this item permanently?", roleSaved:"Account updated.", error:"Could not load data." },
  fa: { account:"پنل کاربری", welcome:"نمای کلی حساب و فعالیت‌های تو در Anime Night.", display:"نام نمایشی", save:"ذخیره پروفایل", joined:"تاریخ عضویت", role:"نقش", status:"وضعیت", active:"فعال", suspended:"تعلیق‌شده", stats:"فعالیت‌های تو", topics:"موضوع‌ها", replies:"پاسخ‌ها", comments:"دیدگاه‌های انیمه", groups:"گروه‌ها", watchlist:"فهرست تماشا", loading:"در حال دریافت اطلاعات حساب…", saved:"پروفایل به‌روزرسانی شد.", admin:"پنل مدیریت", overview:"آمار کلی سایت", users:"کاربران", content:"مدیریت محتوای انجمن", audit:"گزارش فعالیت مدیران", kind:"نوع محتوا", delete:"حذف", suspend:"تعلیق", activate:"فعال‌سازی مجدد", user:"کاربر", moderator:"ناظر", adminRole:"مدیر", superAdmin:"مدیر ارشد", refresh:"به‌روزرسانی", noItems:"موردی پیدا نشد.", confirm:"این مورد برای همیشه حذف شود؟", roleSaved:"حساب به‌روزرسانی شد.", error:"دریافت اطلاعات ناموفق بود." }
};

export function UserPanel({ account, lang = "en", onAccountChange }) {
  const fa = lang === "fa", t = labels[fa ? "fa" : "en"];
  const [data, setData] = useState(null), [displayName, setDisplayName] = useState(account?.displayName || account?.username || ""), [bio,setBio] = useState(""), [avatarUrl,setAvatarUrl] = useState(""), [emailNotifications,setEmailNotifications] = useState(true);
  const [busy, setBusy] = useState(false), [notice, setNotice] = useState(""), [error, setError] = useState("");
  async function load() {
    setBusy(true); setError("");
    try { const [result,prefs] = await Promise.all([accountApi.summary(),accountApi.preferences()]); setData(result); setDisplayName(result.user.displayName || result.user.username); setBio(result.user.bio || ""); setAvatarUrl(result.user.avatarUrl || ""); setEmailNotifications(Boolean(prefs.preferences?.emailNotifications)); onAccountChange?.(result.user); }
    catch (e) { setError(e.message || t.error); } finally { setBusy(false); }
  }
  useEffect(() => { load(); }, []);
  async function save() {
    setBusy(true); setError(""); setNotice("");
    try { await accountApi.updateProfile({displayName,bio,avatarUrl}); setNotice(t.saved); await load(); }
    catch (e) { setError(e.message || t.error); } finally { setBusy(false); }
  }
  const statItems = data ? [[MessageSquare,t.topics,data.stats.topics],[MessagesSquare,t.replies,data.stats.replies],[MessageSquare,t.comments,data.stats.comments],[UsersRound,t.groups,data.stats.groups],[Bookmark,t.watchlist,data.stats.watchlist]] : [];
  return <section className="control-panel">
    <div className="control-heading"><div><span className="control-kicker">ANIME NIGHT · ACCOUNT</span><h1>{t.account}</h1><p>{t.welcome}</p></div><button className="community-secondary" onClick={load} disabled={busy}><RefreshCw size={15}/>{t.refresh}</button></div>
    {busy && !data ? <div className="community-empty">{t.loading}</div> : data && <>
      <div className="control-profile"><div className="control-avatar">{(data.user.displayName || data.user.username).slice(0,1).toUpperCase()}</div><div className="control-profile-main"><h2>{data.user.displayName || data.user.username}</h2><p>@{data.user.username} · {data.user.email}</p><div className="control-tags"><span><Shield size={13}/>{roleNames[data.user.role]?.[fa?"fa":"en"] || data.user.role}</span><span className={data.user.status === "active" ? "is-active" : "is-suspended"}>{data.user.status === "active" ? t.active : t.suspended}</span></div></div></div>
      <div className="control-card"><h3>{t.display}</h3><div className="control-edit"><input value={displayName} maxLength={40} onChange={e=>setDisplayName(e.target.value)} placeholder={fa?"نام نمایشی":"Display name"}/></div><label className="profile-field">{fa?"نشانی تصویر پروفایل (HTTPS)":"Profile image URL (HTTPS)"}<input value={avatarUrl} maxLength={500} onChange={e=>setAvatarUrl(e.target.value)} placeholder="https://..."/></label><label className="profile-field">{fa?"درباره من":"About me"}<textarea value={bio} maxLength={280} onChange={e=>setBio(e.target.value)} placeholder={fa?"حداکثر ۲۸۰ نویسه":"Up to 280 characters"}/></label><button className="community-primary" onClick={save} disabled={busy || !displayName.trim()}><Save size={15}/>{t.save}</button><p className="control-muted">{t.joined}: {new Date(data.user.createdAt).toLocaleDateString(fa ? "fa-IR" : "en-US")}</p></div><div className="control-card"><h3>{fa?"تنظیمات اعلان ایمیلی":"Email notification preferences"}</h3><label className="profile-toggle"><input type="checkbox" checked={emailNotifications} onChange={async e=>{const value=e.target.checked;setEmailNotifications(value);try{await accountApi.updatePreferences({emailNotifications:value});}catch(err){setEmailNotifications(!value);setError(err.message);}}}/>{fa?"ثبت اعلان‌ها برای ارسال ایمیل در آینده":"Queue email notifications when email delivery is enabled"}</label><p className="control-muted">{fa?"ارسال واقعی ایمیل هنوز فعال نیست؛ این تنظیم برای راه‌اندازی آینده ذخیره می‌شود.":"Actual email delivery is not enabled yet; this preference is stored for future activation."}</p></div>
      <h3 className="control-section-title">{t.stats}</h3><div className="control-stat-grid">{statItems.map(([Icon,label,value])=><div className="control-stat" key={label}><Icon size={18}/><span>{label}</span><strong>{value}</strong></div>)}</div>
    </>}
    {notice && <p className="control-success">{notice}</p>}{error && <p className="account-error">{error}</p>}
  </section>;
}

export function AdminPanel({ account, lang = "en" }) {
  const fa = lang === "fa", t = labels[fa ? "fa" : "en"];
  const [overview,setOverview] = useState(null), [users,setUsers] = useState([]), [kind,setKind] = useState("topics"), [items,setItems] = useState([]), [audit,setAudit] = useState([]), [emailQueue,setEmailQueue] = useState([]);
  const [busy,setBusy] = useState(false), [error,setError] = useState("");
  const superAdmin = account?.role === "super_admin", admin = ["admin","super_admin"].includes(account?.role);
  async function load() {
    setBusy(true); setError("");
    try {
      if (admin) {
        const [o,u] = await Promise.all([accountApi.adminOverview(),accountApi.adminUsers()]);
        setOverview(o.stats); setUsers(u.users || []);
      }
      const c = await accountApi.content(kind); setItems(c.items || []);
      if (superAdmin) { const [a,e] = await Promise.all([accountApi.audit(),accountApi.emailOutbox()]); setAudit(a.entries || []); setEmailQueue(e.items || []); }
    } catch (e) { setError(e.message || t.error); } finally { setBusy(false); }
  }
  useEffect(() => { load(); }, [kind]);
  async function updateUser(id, changes) {
    try { await accountApi.updateUser(id,changes); await load(); }
    catch(e) { setError(e.message || t.error); }
  }
  async function removeItem(item) {
    if (!window.confirm(t.confirm)) return;
    try { await accountApi.deleteContent(kind,item.id); setItems(old=>old.filter(x=>x.id!==item.id)); }
    catch(e) { setError(e.message || t.error); }
  }
  const statItems = overview ? [[Users,t.users,overview.users],[Activity,t.active,overview.activeUsers],[MessageSquare,t.topics,overview.topics],[MessagesSquare,t.replies,overview.replies],[MessageSquare,t.comments,overview.comments],[UsersRound,t.groups,overview.groups]] : [];
  return <section className="control-panel">
    <div className="control-heading"><div><span className="control-kicker">ANIME NIGHT · STAFF</span><h1>{t.admin}</h1><p>{fa ? "مدیریت کاربران، نقش‌ها و محتوای انجمن." : "Manage accounts, roles and community content."}</p></div><button className="community-secondary" onClick={load} disabled={busy}><RefreshCw size={15}/>{t.refresh}</button></div>
    {admin && overview && <><h3 className="control-section-title">{t.overview}</h3><div className="control-stat-grid">{statItems.map(([Icon,label,value])=><div className="control-stat" key={label}><Icon size={18}/><span>{label}</span><strong>{value}</strong></div>)}</div>
      <div className="control-card"><h3>{t.users}</h3><div className="control-table-wrap"><table className="control-table"><thead><tr><th>{fa?"حساب":"Account"}</th><th>{t.role}</th><th>{t.status}</th><th>{fa?"عملیات":"Actions"}</th></tr></thead><tbody>{users.map(u=><tr key={u.id}><td><strong>{u.username}</strong><small>{u.email}</small></td><td>{superAdmin ? <select value={u.role} disabled={u.id===account.id} onChange={e=>updateUser(u.id,{role:e.target.value})}><option value="user">{t.user}</option><option value="moderator">{fa?"ناظر":"Moderator"}</option><option value="admin">{t.adminRole}</option><option value="super_admin">{t.superAdmin}</option></select> : (roleNames[u.role]?.[fa?"fa":"en"] || u.role)}</td><td>{u.status==="active"?t.active:t.suspended}</td><td>{u.id===account.id || u.role==="super_admin" ? "—" : <button className="control-action" onClick={()=>updateUser(u.id,{status:u.status==="active"?"suspended":"active"})}>{u.status==="active"?<><Ban size={14}/>{t.suspend}</>:<><CheckCircle2 size={14}/>{t.activate}</>}</button>}</td></tr>)}</tbody></table></div></div>
    </>}
    <div className="control-card"><div className="control-card-heading"><h3>{t.content}</h3><select value={kind} onChange={e=>setKind(e.target.value)}><option value="topics">{fa?"موضوع‌ها":"Topics"}</option><option value="replies">{fa?"پاسخ‌ها":"Replies"}</option><option value="comments">{fa?"دیدگاه‌ها":"Anime comments"}</option><option value="groups">{fa?"گروه‌ها":"Groups"}</option></select></div>
      {busy && !items.length ? <p className="control-muted">{t.loading}</p> : items.length ? <div className="control-content-list">{items.map(item=><div className="control-content-item" key={item.id}><div><strong>{item.label}</strong><small>{item.author} · {new Date(item.createdAt).toLocaleString(fa?"fa-IR":"en-US")}</small></div><button className="control-delete" onClick={()=>removeItem(item)} title={t.delete}><Trash2 size={16}/></button></div>)}</div> : <p className="control-muted">{t.noItems}</p>}
    </div>
    {superAdmin && <div className="control-card"><h3>{t.audit}</h3>{audit.length ? <div className="control-content-list">{audit.map(a=><div className="control-content-item" key={a.id}><div><strong>{a.action}</strong><small>{a.actor} · {a.targetType || "—"} · {a.createdAt}</small></div></div>)}</div> : <p className="control-muted">{t.noItems}</p>}</div>}
    {superAdmin && <div className="control-card"><h3>{fa?"صف ارسال ایمیل (فعلاً غیرفعال)":"Email outbox (delivery disabled)"}</h3><p className="control-muted">{fa?"اعلان‌های ایمیلی در اینجا صف می‌شوند؛ ارسال واقعی بعداً فعال خواهد شد.":"Transactional notifications are queued here. Delivery will be enabled later."}</p>{emailQueue.length ? <div className="control-content-list">{emailQueue.map(item=><div className="control-content-item" key={item.id}><div><strong>{item.subject}</strong><small>{item.toEmail} · {item.status} · {new Date(item.createdAt).toLocaleString(fa?"fa-IR":"en-US")}</small></div></div>)}</div> : <p className="control-muted">{t.noItems}</p>}</div>}<StaffNewsManager/>{superAdmin && <MediaAdminPanel lang={lang}/>}
    {error && <p className="account-error">{error}</p>}
  </section>;
}
