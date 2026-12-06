
import React, { useEffect, useMemo, useState } from "react";
import { MessageCircle, Users, Plus, Lock, Globe, Send, Heart, ArrowLeft, Trash2, Pencil, UserRound, X } from "lucide-react";

const STORE = "anime-night-community-v1";
const USER_STORE = "anime-night-display-name";
const initial = { topics: [], groups: [], animeComments: {} };
const readStore = () => {
  try { return { ...initial, ...JSON.parse(localStorage.getItem(STORE) || "{}") }; }
  catch { return initial; }
};
const makeId = () => `${Date.now()}-${Math.random().toString(36).slice(2,8)}`;

export function AnimeComments({ anime, lang }) {
  const fa = lang === "fa";
  const [data, setData] = useState(readStore);
  const [name, setName] = useState(() => localStorage.getItem(USER_STORE) || "");
  const [draft, setDraft] = useState("");
  useEffect(() => localStorage.setItem(STORE, JSON.stringify(data)), [data]);
  const key = String(anime?.id || "");
  const comments = data.animeComments[key] || [];
  const saveName = () => { const n=name.trim(); if(n) localStorage.setItem(USER_STORE,n); };
  function addComment(e) {
    e.preventDefault(); if (!draft.trim() || !name.trim()) return;
    saveName();
    const item = { id:makeId(), name:name.trim(), text:draft.trim(), createdAt:Date.now(), replies:[] };
    setData(old => ({ ...old, animeComments:{ ...old.animeComments, [key]:[...(old.animeComments[key] || []),item] } }));
    setDraft("");
  }
  function removeComment(id) {
    setData(old => ({ ...old, animeComments:{ ...old.animeComments, [key]:(old.animeComments[key] || []).filter(x=>x.id!==id) } }));
  }
  return <section className="an-comments">
    <div className="community-section-title"><div><h3>{fa ? "نظرات کاربران" : "Community comments"}</h3><p>{fa ? "دیدگاهت درباره این انیمه را بنویس." : "Share your thoughts about this anime."}</p></div><span>{comments.length}</span></div>
    <form className="community-compose compact" onSubmit={addComment}>
      <input value={name} onChange={e=>setName(e.target.value)} onBlur={saveName} placeholder={fa ? "نام نمایشی" : "Display name"} maxLength={32}/>
      <textarea value={draft} onChange={e=>setDraft(e.target.value)} placeholder={fa ? "نظر خودت را بنویس..." : "Write a comment..."} maxLength={1200}/>
      <button className="community-primary" disabled={!draft.trim() || !name.trim()}><Send size={15}/>{fa ? "ارسال نظر" : "Post comment"}</button>
    </form>
    <div className="community-list">
      {comments.length === 0 && <div className="community-empty">{fa ? "هنوز نظری ثبت نشده؛ اولین نفر باش!" : "No comments yet. Start the conversation."}</div>}
      {comments.slice().reverse().map(c=><article className="community-post small-post" key={c.id}>
        <div className="community-post-head"><div className="community-avatar">{c.name.slice(0,1).toUpperCase()}</div><div><strong>{c.name}</strong><small>{new Date(c.createdAt).toLocaleString(fa ? "fa-IR" : "en-US")}</small></div><button className="community-icon-btn danger" title={fa ? "حذف" : "Delete"} onClick={()=>removeComment(c.id)}><Trash2 size={14}/></button></div>
        <p>{c.text}</p>
      </article>)}
    </div>
  </section>;
}

export default function Community({ lang }) {
  const fa = lang === "fa";
  const [data, setData] = useState(readStore);
  const [name, setName] = useState(() => localStorage.getItem(USER_STORE) || "");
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
  const [editing, setEditing] = useState(null);
  useEffect(() => localStorage.setItem(STORE, JSON.stringify(data)), [data]);
  const displayName = name.trim();
  const saveName = () => { if(displayName) localStorage.setItem(USER_STORE, displayName); };
  const visibleGroups = useMemo(() => data.groups.filter(g => g.visibility === "public" || g.owner === displayName), [data.groups, displayName]);
  const topics = useMemo(() => {
    if (tab === "groups" && activeGroup) return data.topics.filter(t=>t.groupId===activeGroup.id);
    if (tab === "groups") return [];
    return data.topics.filter(t=>!t.groupId);
  }, [data.topics, tab, activeGroup]);
  function createTopic(e) {
    e.preventDefault(); if(!displayName || !title.trim() || !body.trim()) return;
    saveName();
    const topic = { id:makeId(), title:title.trim(), body:body.trim(), author:displayName, createdAt:Date.now(), groupId:tab==="groups" ? activeGroup?.id || null : null, replies:[], likes:[] };
    setData(old=>({...old, topics:[topic,...old.topics]}));
    setTitle(""); setBody(""); setShowTopic(false);
  }
  function createGroup(e) {
    e.preventDefault(); if(!displayName || !groupName.trim()) return;
    saveName();
    const group = { id:makeId(), name:groupName.trim(), about:groupAbout.trim(), visibility, owner:displayName, createdAt:Date.now() };
    setData(old=>({...old,groups:[group,...old.groups]}));
    setGroupName(""); setGroupAbout(""); setVisibility("public"); setShowGroup(false);
    setTab("groups"); setActiveGroup(group);
  }
  function addReply(topicId) {
    const text=(replyDrafts[topicId] || "").trim();
    if(!text || !displayName) return;
    saveName();
    setData(old=>({...old,topics:old.topics.map(t=>t.id===topicId?{...t,replies:[...t.replies,{id:makeId(),author:displayName,text,createdAt:Date.now()}]}:t)}));
    setReplyDrafts(old=>({...old,[topicId]:""}));
  }
  function toggleLike(id) {
    if(!displayName) return;
    setData(old=>({...old,topics:old.topics.map(t=>t.id===id?{...t,likes:t.likes.includes(displayName)?t.likes.filter(n=>n!==displayName):[...t.likes,displayName]}:t)}));
  }
  function deleteTopic(id) { setData(old=>({...old,topics:old.topics.filter(t=>t.id!==id)})); }
  function deleteGroup(g) {
    if(!window.confirm(fa ? "گروه و تمام موضوعاتش حذف شود؟" : "Delete this group and all its topics?")) return;
    setData(old=>({...old,groups:old.groups.filter(x=>x.id!==g.id),topics:old.topics.filter(t=>t.groupId!==g.id)}));
    setActiveGroup(null);
  }
  const date = ts => new Date(ts).toLocaleString(fa ? "fa-IR" : "en-US");
  return <section className="community-page">
    <div className="community-hero">
      <div><div className="eyebrow"><span className="eyebrow-dot"/>{fa ? "جامعه طرفداران انیمه" : "ANIME FAN COMMUNITY"}</div>
        <h1>{fa ? "تالار گفت‌وگوی" : "The Anime"} <em>{fa ? "Anime Night" : "Community"}</em></h1>
        <p>{fa ? "از بحث آزاد شروع کن، موضوع بساز یا جامعه اختصاصی خودت را تشکیل بده." : "Start with free discussion, create a topic, or build your own community."}</p>
      </div>
      <div className="community-hero-icon"><MessageCircle size={42}/><Users size={27}/></div>
    </div>
    <div className="community-toolbar">
      <div className="community-tabs">
        <button className={tab==="free"?"active":""} onClick={()=>{setTab("free");setActiveGroup(null);}}><MessageCircle size={16}/>{fa?"گفت‌وگوی آزاد":"Free Discussion"}</button>
        <button className={tab==="groups"?"active":""} onClick={()=>{setTab("groups");setActiveGroup(null);}}><Users size={16}/>{fa?"گروه‌ها":"Groups"}</button>
      </div>
      <div className="community-actions">
        <input value={name} onChange={e=>setName(e.target.value)} onBlur={saveName} placeholder={fa?"نام نمایشی شما":"Your display name"} maxLength={32}/>
        {tab==="groups" && <button className="community-secondary" onClick={()=>setShowGroup(true)}><Plus size={16}/>{fa?"ساخت گروه":"Create group"}</button>}
        {(tab==="free" || activeGroup) && <button className="community-primary" onClick={()=>setShowTopic(true)}><Plus size={16}/>{fa?"موضوع جدید":"New topic"}</button>}
      </div>
    </div>
    {tab==="groups" && !activeGroup && <div className="community-groups">
      {visibleGroups.length===0 && <div className="community-empty wide">{fa?"هنوز گروه عمومی‌ای ساخته نشده. اولین گروه را ایجاد کن!":"No groups yet. Create the first community!"}</div>}
      {visibleGroups.map(g=><button className="community-group-card" key={g.id} onClick={()=>setActiveGroup(g)}>
        <div className="group-card-icon"><Users size={22}/></div><div className="group-card-copy"><h3>{g.name}</h3><p>{g.about || (fa?"بدون توضیحات":"No description")}</p><small>{g.visibility==="public"?<><Globe size={12}/>{fa?"عمومی":"Public"}</>:<><Lock size={12}/>{fa?"خصوصی · فقط سازنده در این نسخه":"Private · creator only in this version"}</>}</small></div><span className="group-topic-count">{data.topics.filter(t=>t.groupId===g.id).length} {fa?"موضوع":"topics"}</span></button>)}
    </div>}
    {tab==="groups" && activeGroup && <div className="active-group-head"><button className="community-back" onClick={()=>setActiveGroup(null)}><ArrowLeft size={16}/>{fa?"همه گروه‌ها":"All groups"}</button><div><h2>{activeGroup.name}</h2><p>{activeGroup.about}</p><small>{activeGroup.visibility==="public"?(fa?"گروه عمومی":"Public group"):(fa?"گروه خصوصی":"Private group")}</small></div>{activeGroup.owner===displayName && <button className="community-icon-btn danger" onClick={()=>deleteGroup(activeGroup)}><Trash2 size={16}/></button>}</div>}
    {(tab==="free" || activeGroup) && <div className="community-topic-list">
      {topics.length===0 && <div className="community-empty wide"><MessageCircle size={28}/><strong>{fa?"هنوز موضوعی وجود ندارد":"No discussions yet"}</strong><span>{fa?"اولین موضوع را ایجاد کن و گفتگو را شروع کن.":"Create the first topic and get the conversation started."}</span></div>}
      {topics.map(t=><article className="community-topic" key={t.id}>
        <div className="topic-main"><div className="community-avatar">{t.author.slice(0,1).toUpperCase()}</div><div className="topic-content"><div className="topic-meta"><strong>{t.author}</strong><span>{date(t.createdAt)}</span></div><h3>{t.title}</h3><p>{t.body}</p><div className="topic-controls"><button onClick={()=>toggleLike(t.id)} className={t.likes.includes(displayName)?"liked":""}><Heart size={15}/>{t.likes.length}</button><span><MessageCircle size={15}/>{t.replies.length} {fa?"پاسخ":"replies"}</span>{t.author===displayName && <button className="topic-delete" onClick={()=>deleteTopic(t.id)}><Trash2 size={14}/>{fa?"حذف":"Delete"}</button>}</div>
        <div className="topic-replies">{t.replies.map(r=><div className="topic-reply" </div> key={r.id}><div className="reply-avatar">{r.author.slice(0,1).toUpperCase()}</div><div><div className="topic-meta"><strong>{r.author}</strong><span>{date(r.createdAt)}</span></div><p>{r.text}</p></div></div>)}</div>
        <form className="reply-form" onSubmit={e=>{e.preventDefault();addReply(t.id);}}><input value={replyDrafts[t.id]||""} onChange={e=>setReplyDrafts(old=>({...old,[t.id]:e.target.value}))} placeholder={fa?"پاسخ خود را بنویس...":"Write a reply..."} maxLength={1200}/><button disabled={!(replyDrafts[t.id]||"").trim() || !displayName}><Send size={15}/></button></form>
        </div></div>
      </article>)}
    </div>}
    {showTopic && <div className="community-modal-backdrop" onClick={()=>setShowTopic(false)}><form className="community-modal" onClick={e=>e.stopPropagation()} onSubmit={createTopic}><button type="button" className="community-modal-close" onClick={()=>setShowTopic(false)}><X/></button><h2>{fa?"ایجاد موضوع جدید":"Create a discussion"}</h2><label>{fa?"عنوان":"Title"}<input value={title} onChange={e=>setTitle(e.target.value)} required maxLength={120}/></label><label>{fa?"متن موضوع":"Post"}<textarea value={body} onChange={e=>setBody(e.target.value)} required maxLength={5000}/></label><button className="community-primary" disabled={!displayName}><Plus size={16}/>{fa?"انتشار موضوع":"Publish topic"}</button>{!displayName&&<small>{fa?"ابتدا نام نمایشی خود را وارد کن.":"Enter a display name first."}</small>}</form></div>}
    {showGroup && <div className="community-modal-backdrop" onClick={()=>setShowGroup(false)}><form className="community-modal" onClick={e=>e.stopPropagation()} onSubmit={createGroup}><button type="button" className="community-modal-close" onClick={()=>setShowGroup(false)}><X/></button><h2>{fa?"ساخت گروه جدید":"Create a group"}</h2><label>{fa?"نام گروه":"Group name"}<input value={groupName} onChange={e=>setGroupName(e.target.value)} required maxLength={60}/></label><label>{fa?"توضیحات":"Description"}<textarea value={groupAbout} onChange={e=>setGroupAbout(e.target.value)} maxLength={500}/></label><fieldset className="visibility-choice"><legend>{fa?"نوع دسترسی":"Visibility"}</legend><label><input type="radio" checked={visibility==="public"} onChange={()=>setVisibility("public")}/><Globe size={16}/><span><b>{fa?"عمومی":"Public"}</b><small>{fa?"همه می‌توانند گروه را ببینند.":"Everyone can discover the group."}</small></span></label><label><input type="radio" checked={visibility==="private"} onChange={()=>setVisibility("private")}/><Lock size={16}/><span><b>{fa?"خصوصی":"Private"}</b><small>{fa?"در این نسخه فقط سازنده می‌تواند آن را ببیند.":"Only its creator can see it in this local version."}</small></span></label></fieldset><button className="community-primary" disabled={!displayName}><Plus size={16}/>{fa?"ساخت گروه":"Create group"}</button>{!displayName&&<small>{fa?"ابتدا نام نمایشی خود را وارد کن.":"Enter a display name first."}</small>}</form></div>}
    <div className="community-local-note">{fa?"نسخه آزمایشی محلی: داده‌ها در همین مرورگر ذخیره می‌شوند و هنوز بین کاربران به اشتراک گذاشته نمی‌شوند.":"Local prototype: data is stored in this browser and is not shared between users yet."}</div>
  </section>;
}
