import React, { useCallback, useEffect, useMemo, useState } from "react";
import { MessageCircle, Users, Plus, Lock, Globe, Send, Heart, ArrowLeft, Trash2, UserRound, X } from "lucide-react";
import { communityApi, getCommunityIdentity } from "./communityApi";
import { localize, localeFor } from "./i18n";

const USER_STORE = "anime-night-display-name";
const dateText = (value, lang) => new Date(value).toLocaleString(localeFor(lang));
const errorText = (error, fa) => error?.message || (fa ? "خطا در ارتباط با سرور" : "Could not connect to the server");

export function AnimeComments({ anime, lang, account, onOpenAccount }) {
  const fa = lang === "fa";
  const [name, setName] = useState(() => account?.username || "");
  const [comments, setComments] = useState([]);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const animeId = String(anime?.id || "");

  const load = useCallback(async () => {
    if (!animeId) return;
    try {
      const result = await communityApi.comments(animeId);
      setComments(result.comments || []);
      setError("");
    } catch (e) { setError(errorText(e, fa)); }
  }, [animeId, fa]);

  useEffect(() => { setName(account?.username || ""); }, [account?.id, account?.username]);
  useEffect(() => { load(); }, [load]);

  async function addComment(e) {
    e.preventDefault();
    if (!account) { onOpenAccount?.(); return; }
    if (!draft.trim() || busy) return;
    setBusy(true); setError("");
    try {
      await communityApi.addComment(getCommunityIdentity(name), animeId, draft.trim());
      setDraft("");
      await load();
    } catch (e) { setError(errorText(e, fa)); }
    finally { setBusy(false); }
  }

  async function removeComment(id) {
    try {
      await communityApi.deleteComment(getCommunityIdentity(name), id);
      await load();
    } catch (e) { setError(errorText(e, fa)); }
  }

  return <section className="an-comments">
    <div className="community-section-title"><div><h3>{localize(lang, "نظرات کاربران", "Community comments")}</h3><p>{localize(lang, "دیدگاهت درباره این انیمه را بنویس.", "Share your thoughts about this anime.")}</p></div><span>{comments.length}</span></div>
    <form className="community-compose compact" onSubmit={addComment}>
      {account ? <input value={account.username} readOnly aria-label={localize(lang, "نام کاربری", "Username")}/> : <button type="button" className="account-required-prompt" onClick={onOpenAccount}>{localize(lang, "برای ثبت نظر وارد حساب شو", "Sign in to post a comment")}</button>}
      <textarea value={draft} onChange={e=>setDraft(e.target.value)} placeholder={localize(lang, "نظر خودت را بنویس...", "Write a comment...")} maxLength={1200}/>
      <button className="community-primary" disabled={!account || !draft.trim() || busy}><Send size={15}/>{localize(lang, "ارسال نظر", "Post comment")}</button>
    </form>
    {error && <div className="community-local-note">{error}</div>}
    <div className="community-list">
      {comments.length === 0 && <div className="community-empty">{localize(lang, "هنوز نظری ثبت نشده؛ اولین نفر باش!", "No comments yet. Start the conversation.")}</div>}
      {comments.map(c=><article className="community-post small-post" key={c.id}>
        <div className="community-post-head"><div className="community-avatar">{String(c.author || "?").slice(0,1).toUpperCase()}</div><div><strong>{c.author}</strong><small>{dateText(c.createdAt, lang)}</small></div>{account && <button className="community-icon-btn danger" title={localize(lang, "حذف", "Delete")} onClick={()=>removeComment(c.id)}><Trash2 size={14}/></button>}</div>
        <p>{c.content}</p>
      </article>)}
    </div>
  </section>;
}

export default function Community({ lang, account, onOpenAccount }) {
  const fa = lang === "fa";
  const [name, setName] = useState(() => account?.username || "");
  const [groups, setGroups] = useState([]);
  const [topics, setTopics] = useState([]);
  const [replies, setReplies] = useState({});
  const [tab, setTab] = useState("free");
  const [activeGroup, setActiveGroup] = useState(null);
  const [showTopic, setShowTopic] = useState(false);
  const [showGroup, setShowGroup] = useState(false);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [groupName, setGroupName] = useState("");
  const [groupAbout, setGroupAbout] = useState("");
  const [visibility, setVisibility] = useState("public");
  const [replyDrafts, setReplyDrafts] = useState({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const identity = getCommunityIdentity(name);
  const displayName = account?.username || "";

  const loadData = useCallback(async (groupId = null) => {
    if (!account) { setGroups([]); setTopics([]); setReplies({}); return; }
    setBusy(true); setError("");
    try {
      const user = getCommunityIdentity(name);
      const [groupResult, topicResult] = await Promise.all([
        communityApi.groups(user),
        communityApi.topics(user, groupId)
      ]);
      setGroups(groupResult.groups || []);
      const loaded = (topicResult.topics || []).filter(t => groupId ? t.groupId === groupId : !t.groupId);
      setTopics(loaded);
      const replyPairs = await Promise.all(loaded.map(async topic => {
        const result = await communityApi.replies(user, topic.id);
        return [topic.id, result.replies || []];
      }));
      setReplies(Object.fromEntries(replyPairs));
    } catch (e) { setError(errorText(e, fa)); }
    finally { setBusy(false); }
  }, [name, fa, account?.id]);

  useEffect(() => {
    setName(account?.username || "");
    if (account) loadData();
    else { setGroups([]); setTopics([]); setReplies({}); }
  }, [account?.id, account?.username, loadData]);

  useEffect(() => {
    if (displayName) localStorage.setItem(USER_STORE, displayName);
  }, [displayName]);

  const visibleGroups = useMemo(() => groups, [groups]);
  const date = ts => dateText(ts, fa);

  async function createTopic(e) {
    e.preventDefault();
    if (!account) { onOpenAccount?.(); return; }
    if (!displayName || !title.trim() || !body.trim()) return;
    setBusy(true); setError("");
    try {
      await communityApi.createTopic(getCommunityIdentity(name), {
        title: title.trim(), content: body.trim(), groupId: tab === "groups" ? activeGroup?.id : null
      });
      setTitle(""); setBody(""); setShowTopic(false);
      await loadData(tab === "groups" ? activeGroup?.id : null);
    } catch (e) { setError(errorText(e, fa)); }
    finally { setBusy(false); }
  }

  async function createGroup(e) {
    e.preventDefault();
    if (!account) { onOpenAccount?.(); return; }
    if (!displayName || !groupName.trim()) return;
    setBusy(true); setError("");
    try {
      const result = await communityApi.createGroup(getCommunityIdentity(name), {
        name: groupName.trim(), description: groupAbout.trim(), visibility
      });
      const created = { id: result.id, clientId: getCommunityIdentity(name).clientId, name: groupName.trim(), description: groupAbout.trim(), visibility, owner: displayName };
      setGroupName(""); setGroupAbout(""); setVisibility("public"); setShowGroup(false);
      setTab("groups"); setActiveGroup(created);
      await loadData(result.id);
    } catch (e) { setError(errorText(e, fa)); }
    finally { setBusy(false); }
  }

  async function addReply(topicId) {
    const content = (replyDrafts[topicId] || "").trim();
    if (!content || !displayName) { if (!account) onOpenAccount?.(); return; }
    try {
      await communityApi.addReply(getCommunityIdentity(name), topicId, content);
      setReplyDrafts(old => ({ ...old, [topicId]: "" }));
      const result = await communityApi.replies(getCommunityIdentity(name), topicId);
      setReplies(old => ({ ...old, [topicId]: result.replies || [] }));
    } catch (e) { setError(errorText(e, fa)); }
  }

  async function toggleLike(id) {
    if (!displayName) { if (!account) onOpenAccount?.(); return; }
    try {
      await communityApi.toggleLike(getCommunityIdentity(name), id);
      await loadData(tab === "groups" ? activeGroup?.id : null);
    } catch (e) { setError(errorText(e, fa)); }
  }

  async function deleteTopic(id) {
    try {
      await communityApi.deleteTopic(getCommunityIdentity(name), id);
      await loadData(tab === "groups" ? activeGroup?.id : null);
    } catch (e) { setError(errorText(e, fa)); }
  }

  async function deleteGroup(group) {
    if (!window.confirm(localize(lang, "گروه و تمام موضوعاتش حذف شود؟", "Delete this group and all its topics?"))) return;
    try {
      await communityApi.deleteGroup(getCommunityIdentity(name), group.id);
      setActiveGroup(null); await loadData();
    } catch (e) { setError(errorText(e, fa)); }
  }

  async function openGroup(group) {
    setActiveGroup(group);
    await loadData(group.id);
  }

  return <section className="community-page">
    <div className="community-hero">
      <div><div className="eyebrow"><span className="eyebrow-dot"/>{localize(lang, "جامعه طرفداران انیمه", "ANIME FAN COMMUNITY")}</div>
        <h1>{localize(lang, "تالار گفت‌وگوی", "The Anime")} <em>{localize(lang, "Anime Night", "Community")}</em></h1>
        <p>{localize(lang, "از بحث آزاد شروع کن، موضوع بساز یا جامعه اختصاصی خودت را تشکیل بده.", "Start with free discussion, create a topic, or build your own community.")}</p>
      </div>
      <div className="community-hero-icon"><MessageCircle size={42}/><Users size={27}/></div>
    </div>
    <div className="community-toolbar">
      <div className="community-tabs">
        <button className={tab==="free"?"active":""} onClick={()=>{setTab("free");setActiveGroup(null);loadData();}}><MessageCircle size={16}/>{localize(lang, "گفت‌وگوی آزاد", "Free Discussion")}</button>
        <button className={tab==="groups"?"active":""} onClick={()=>{setTab("groups");setActiveGroup(null);loadData();}}><Users size={16}/>{localize(lang, "گروه‌ها", "Groups")}</button>
      </div>
      <div className="community-actions">
        {account ? <input value={account.username} readOnly aria-label={localize(lang, "نام کاربری", "Username")}/> : <button className="community-secondary" onClick={onOpenAccount}><UserRound size={16}/>{localize(lang, "ورود یا ساخت حساب", "Sign in / Register")}</button>}
        {tab==="groups" && <button className="community-secondary" onClick={()=>setShowGroup(true)}><Plus size={16}/>{localize(lang, "ساخت گروه", "Create group")}</button>}
        {(tab==="free" || activeGroup) && <button className="community-primary" onClick={()=>setShowTopic(true)}><Plus size={16}/>{localize(lang, "موضوع جدید", "New topic")}</button>}
      </div>
    </div>
    {error && <div className="community-local-note">{error}<button onClick={()=>loadData(tab==="groups"?activeGroup?.id:null)}>{localize(lang, "تلاش دوباره", "Retry")}</button></div>}
    {tab==="groups" && !activeGroup && <div className="community-groups">
      {visibleGroups.length===0 && <div className="community-empty wide">{localize(lang, "هنوز گروه عمومی‌ای ساخته نشده. اولین گروه را ایجاد کن!", "No groups yet. Create the first community!")}</div>}
      {visibleGroups.map(g=><button className="community-group-card" key={g.id} onClick={()=>openGroup(g)}>
        <div className="group-card-icon"><Users size={22}/></div><div className="group-card-copy"><h3>{g.name}</h3><p>{g.description || (localize(lang, "بدون توضیحات", "No description"))}</p><small>{g.visibility==="public"?<><Globe size={12}/>{localize(lang, "عمومی", "Public")}</>:<><Lock size={12}/>{localize(lang, "خصوصی", "Private")}</>}</small></div><span className="group-topic-count">{g.memberCount || 0} {localize(lang, "عضو", "members")}</span></button>)}
    </div>}
    {tab==="groups" && activeGroup && <div className="active-group-head"><button className="community-back" onClick={()=>{setActiveGroup(null);loadData();}}><ArrowLeft size={16}/>{localize(lang, "همه گروه‌ها", "All groups")}</button><div><h2>{activeGroup.name}</h2><p>{activeGroup.description || activeGroup.about}</p><small>{activeGroup.visibility==="public"?(localize(lang, "گروه عمومی", "Public group")):(localize(lang, "گروه خصوصی", "Private group"))}</small></div>{activeGroup.clientId===identity.clientId && <button className="community-icon-btn danger" onClick={()=>deleteGroup(activeGroup)}><Trash2 size={16}/></button>}</div>}
    {(tab==="free" || activeGroup) && <div className="community-topic-list">
      {busy && <div className="community-empty wide">{localize(lang, "در حال دریافت اطلاعات...", "Loading community...")}</div>}
      {!busy && topics.length===0 && <div className="community-empty wide"><MessageCircle size={28}/><strong>{localize(lang, "هنوز موضوعی وجود ندارد", "No discussions yet")}</strong><span>{localize(lang, "اولین موضوع را ایجاد کن و گفتگو را شروع کن.", "Create the first topic and get the conversation started.")}</span></div>}
      {topics.map(t=><article className="community-topic" key={t.id}>
        <div className="topic-main"><div className="community-avatar">{String(t.author || "?").slice(0,1).toUpperCase()}</div><div className="topic-content"><div className="topic-meta"><strong>{t.author}</strong><span>{date(t.createdAt)}</span></div><h3>{t.title}</h3><p>{t.content}</p><div className="topic-controls"><button onClick={()=>toggleLike(t.id)} className={t.liked?"liked":""}><Heart size={15}/>{t.likes}</button><span><MessageCircle size={15}/>{(replies[t.id] || []).length} {localize(lang, "پاسخ", "replies")}</span>{t.clientId===identity.clientId && <button className="topic-delete" onClick={()=>deleteTopic(t.id)}><Trash2 size={14}/>{localize(lang, "حذف", "Delete")}</button>}</div>
          <div className="topic-replies">{(replies[t.id] || []).map(r=><div className="topic-reply" key={r.id}><div className="reply-avatar">{String(r.author || "?").slice(0,1).toUpperCase()}</div><div><div className="topic-meta"><strong>{r.author}</strong><span>{date(r.createdAt)}</span></div><p>{r.content}</p></div></div>)}</div>
          <form className="reply-form" onSubmit={e=>{e.preventDefault();addReply(t.id);}}><input value={replyDrafts[t.id]||""} onChange={e=>setReplyDrafts(old=>({...old,[t.id]:e.target.value}))} placeholder={localize(lang, "پاسخ خود را بنویس...", "Write a reply...")} maxLength={1200}/><button disabled={!(replyDrafts[t.id]||"").trim() || !displayName}><Send size={15}/></button></form>
        </div></div>
      </article>)}
    </div>}
    {showTopic && <div className="community-modal-backdrop" onClick={()=>setShowTopic(false)}><form className="community-modal" onClick={e=>e.stopPropagation()} onSubmit={createTopic}><button type="button" className="community-modal-close" onClick={()=>setShowTopic(false)}><X/></button><h2>{localize(lang, "ایجاد موضوع جدید", "Create a discussion")}</h2><label>{localize(lang, "عنوان", "Title")}<input value={title} onChange={e=>setTitle(e.target.value)} required maxLength={120}/></label><label>{localize(lang, "متن موضوع", "Post")}<textarea value={body} onChange={e=>setBody(e.target.value)} required maxLength={5000}/></label><button className="community-primary" disabled={!displayName || busy}><Plus size={16}/>{localize(lang, "انتشار موضوع", "Publish topic")}</button>{!displayName&&<small>{localize(lang, "ابتدا نام نمایشی خود را وارد کن.", "Enter a display name first.")}</small>}</form></div>}
    {showGroup && <div className="community-modal-backdrop" onClick={()=>setShowGroup(false)}><form className="community-modal" onClick={e=>e.stopPropagation()} onSubmit={createGroup}><button type="button" className="community-modal-close" onClick={()=>setShowGroup(false)}><X/></button><h2>{localize(lang, "ساخت گروه جدید", "Create a group")}</h2><label>{localize(lang, "نام گروه", "Group name")}<input value={groupName} onChange={e=>setGroupName(e.target.value)} required maxLength={60}/></label><label>{localize(lang, "توضیحات", "Description")}<textarea value={groupAbout} onChange={e=>setGroupAbout(e.target.value)} maxLength={500}/></label><fieldset className="visibility-choice"><legend>{localize(lang, "نوع دسترسی", "Visibility")}</legend><label><input type="radio" checked={visibility==="public"} onChange={()=>setVisibility("public")}/><Globe size={16}/><span><b>{localize(lang, "عمومی", "Public")}</b><small>{localize(lang, "همه می‌توانند گروه را ببینند.", "Everyone can discover the group.")}</small></span></label><label><input type="radio" checked={visibility==="private"} onChange={()=>setVisibility("private")}/><Lock size={16}/><span><b>{localize(lang, "خصوصی", "Private")}</b><small>{localize(lang, "گروه خصوصی است؛ ورود کاربران دیگر نیازمند سازوکار تأیید مالک است.", "Private groups are owner-only until an approval workflow is implemented.")}</small></span></label></fieldset><button className="community-primary" disabled={!displayName || busy}><Plus size={16}/>{localize(lang, "ساخت گروه", "Create group")}</button>{!displayName&&<small>{localize(lang, "ابتدا نام نمایشی خود را وارد کن.", "Enter a display name first.")}</small>}</form></div>}
    <div className="community-local-note">{localize(lang, "اطلاعات انجمن از سرور دریافت می‌شود. نام نمایشی هنوز حساب کاربری احراز هویت‌شده نیست.", "Community data is stored on the server. Display names are not authenticated accounts.")}</div>
  </section>;
}
