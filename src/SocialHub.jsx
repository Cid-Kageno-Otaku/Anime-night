import React, { useEffect, useMemo, useState } from "react";
import { socialApi } from "./communityApi";
import { localize } from "./i18n";
import { Bell, Users, MessageCircle, Search, Send, UserPlus, UserCheck, CheckCheck, RefreshCw } from "lucide-react";

export default function SocialHub({ account, lang = "en" }) {
  const fa = lang === "fa";
  const [tab,setTab] = useState("people"), [query,setQuery] = useState(""), [users,setUsers] = useState([]);
  const [notifications,setNotifications] = useState([]), [unread,setUnread] = useState(0);
  const [following,setFollowing] = useState([]), [selected,setSelected] = useState(null), [profile,setProfile] = useState(null);
  const [messages,setMessages] = useState([]), [draft,setDraft] = useState("");
  const [busy,setBusy] = useState(false), [error,setError] = useState("");
  const words = {
    en:{title:"Community connections",subtitle:"Discover people, follow them, send direct messages and manage notifications.",people:"People",messages:"Messages",notifications:"Notifications",search:"Search usernames...",follow:"Follow",following:"Following",open:"Message",send:"Send",empty:"Nothing to show yet.",noChat:"Choose a user to start a conversation.",write:"Write a message...",refresh:"Refresh",markAll:"Mark all read",mention:"Mention",message:"Message",followEvent:"Follow",unknown:"User"},
    fa:{title:"ارتباط با کاربران",subtitle:"کاربران را پیدا کن، دنبال کن، پیام بده و اعلان‌ها را ببین.",people:"کاربران",messages:"پیام‌ها",notifications:"اعلان‌ها",search:"جستجوی نام کاربری...",follow:"دنبال کردن",following:"دنبال می‌کنی",open:"پیام دادن",send:"ارسال",empty:"موردی برای نمایش وجود ندارد.",noChat:"یک کاربر را انتخاب کن تا گفت‌وگو شروع شود.",write:"پیامت را بنویس...",refresh:"به‌روزرسانی",markAll:"خواندن همه",mention:"منشن",message:"پیام",followEvent:"دنبال‌کردن",unknown:"کاربر"},
    ja:{title:"コミュニティ",subtitle:"ユーザーを見つけてフォローし、メッセージや通知を確認できます。",people:"ユーザー",messages:"メッセージ",notifications:"通知",search:"ユーザー名を検索…",follow:"フォロー",following:"フォロー中",open:"メッセージ",send:"送信",empty:"表示できる項目はありません。",noChat:"会話するユーザーを選択してください。",write:"メッセージを書く…",refresh:"更新",markAll:"すべて既読",mention:"メンション",message:"メッセージ",followEvent:"フォロー",unknown:"ユーザー"},
    es:{title:"Conexiones de la comunidad",subtitle:"Encuentra personas, síguelas, envía mensajes y consulta notificaciones.",people:"Personas",messages:"Mensajes",notifications:"Notificaciones",search:"Buscar usuarios…",follow:"Seguir",following:"Siguiendo",open:"Mensaje",send:"Enviar",empty:"No hay nada que mostrar.",noChat:"Elige a alguien para iniciar una conversación.",write:"Escribe un mensaje…",refresh:"Actualizar",markAll:"Marcar todo como leído",mention:"Mención",message:"Mensaje",followEvent:"Seguir",unknown:"Usuario"},
    fr:{title:"Liens communautaires",subtitle:"Découvrez des membres, suivez-les, envoyez des messages et consultez les notifications.",people:"Membres",messages:"Messages",notifications:"Notifications",search:"Rechercher des utilisateurs…",follow:"Suivre",following:"Abonné",open:"Message",send:"Envoyer",empty:"Rien à afficher.",noChat:"Choisissez un membre pour commencer une conversation.",write:"Écrire un message…",refresh:"Actualiser",markAll:"Tout marquer comme lu",mention:"Mention",message:"Message",followEvent:"Suivre",unknown:"Utilisateur"},
    de:{title:"Community-Verbindungen",subtitle:"Finde Mitglieder, folge ihnen, sende Nachrichten und verwalte Benachrichtigungen.",people:"Mitglieder",messages:"Nachrichten",notifications:"Benachrichtigungen",search:"Benutzer suchen…",follow:"Folgen",following:"Folge ich",open:"Nachricht",send:"Senden",empty:"Noch nichts vorhanden.",noChat:"Wähle jemanden aus, um ein Gespräch zu beginnen.",write:"Nachricht schreiben…",refresh:"Aktualisieren",markAll:"Alle als gelesen markieren",mention:"Erwähnung",message:"Nachricht",followEvent:"Folgen",unknown:"Benutzer"},
    pt:{title:"Conexões da comunidade",subtitle:"Encontre pessoas, siga usuários, envie mensagens e veja notificações.",people:"Pessoas",messages:"Mensagens",notifications:"Notificações",search:"Buscar usuários…",follow:"Seguir",following:"Seguindo",open:"Mensagem",send:"Enviar",empty:"Nada para mostrar.",noChat:"Escolha alguém para iniciar uma conversa.",write:"Escreva uma mensagem…",refresh:"Atualizar",markAll:"Marcar tudo como lido",mention:"Menção",message:"Mensagem",followEvent:"Seguir",unknown:"Usuário"},
    ko:{title:"커뮤니티 연결",subtitle:"사용자를 찾고 팔로우하며 메시지와 알림을 확인하세요.",people:"사용자",messages:"메시지",notifications:"알림",search:"사용자 검색…",follow:"팔로우",following:"팔로잉",open:"메시지",send:"보내기",empty:"표시할 내용이 없습니다.",noChat:"대화를 시작할 사용자를 선택하세요.",write:"메시지 작성…",refresh:"새로고침",markAll:"모두 읽음 처리",mention:"멘션",message:"메시지",followEvent:"팔로우",unknown:"사용자"},
    zh:{title:"社区互动",subtitle:"发现用户、关注他们、发送私信并查看通知。",people:"用户",messages:"私信",notifications:"通知",search:"搜索用户名…",follow:"关注",following:"已关注",open:"发消息",send:"发送",empty:"暂无内容。",noChat:"选择一位用户开始对话。",write:"输入消息…",refresh:"刷新",markAll:"全部标为已读",mention:"提及",message:"消息",followEvent:"关注",unknown:"用户"}
  };
  const t = words[lang] || words.en;
  async function loadUsers(){setBusy(true);setError("");try{const [u,f]=await Promise.all([socialApi.users(query),socialApi.following()]);setUsers(u.users||[]);setFollowing(f.users||[]);}catch(e){setError(e.message);}finally{setBusy(false);}}
  async function loadNotifications(){setBusy(true);setError("");try{const r=await socialApi.notifications();setNotifications(r.notifications||[]);setUnread(r.unread||0);}catch(e){setError(e.message);}finally{setBusy(false);}}
  async function loadMessages(user){if(!user)return;setSelected(user);setTab("messages");try{const r=await socialApi.messages(user.id);setMessages(r.messages||[]);}catch(e){setError(e.message);}}
  async function viewProfile(user){try{const r=await socialApi.profile(user.username);setProfile(r);}catch(e){setError(e.message);}}
  useEffect(()=>{loadUsers();loadNotifications();},[]);
  useEffect(()=>{if(tab==="people")loadUsers();if(tab==="notifications")loadNotifications();},[tab]);
  async function toggleFollow(user){try{const isFollowing=following.some(x=>x.id===user.id);if(isFollowing){await socialApi.unfollow(user.id);setFollowing(old=>old.filter(x=>x.id!==user.id));}else{await socialApi.follow(user.id);setFollowing(old=>[user,...old]);}}catch(e){setError(e.message);}}
  async function send(){if(!selected||!draft.trim())return;try{await socialApi.sendMessage(selected.id,draft.trim());setDraft("");await loadMessages(selected);}catch(e){setError(e.message);}}
  async function markRead(n){try{await socialApi.markRead(n.id);setNotifications(old=>old.map(x=>x.id===n.id?{...x,isRead:1}:x));setUnread(x=>Math.max(0,x-1));}catch(e){setError(e.message);}}
  async function markAll(){try{await socialApi.markAllRead();setNotifications(old=>old.map(x=>({...x,isRead:1})));setUnread(0);}catch(e){setError(e.message);}}
  return <section className="social-hub">
    <header className="social-heading"><div><span className="control-kicker">ANIME NIGHT · SOCIAL</span><h1>{t.title}</h1><p>{t.subtitle}</p></div><button className="community-secondary" onClick={()=>{loadUsers();loadNotifications();}}><RefreshCw size={15}/>{t.refresh}</button></header>
    <div className="social-tabs">
      <button className={tab==="people"?"active":""} onClick={()=>setTab("people")}><Users size={16}/>{t.people}</button>
      <button className={tab==="messages"?"active":""} onClick={()=>setTab("messages")}><MessageCircle size={16}/>{t.messages}</button>
      <button className={tab==="notifications"?"active":""} onClick={()=>setTab("notifications")}><Bell size={16}/>{t.notifications}{unread>0&&<b>{unread}</b>}</button>
    </div>
    {tab==="people"&&<div className="social-layout">
      <div className="social-card"><label className="social-search"><Search size={16}/><input value={query} onChange={e=>setQuery(e.target.value)} onKeyDown={e=>e.key==="Enter"&&loadUsers()} placeholder={t.search}/><button onClick={loadUsers}>{t.refresh}</button></label>
        <div className="social-user-list">{users.filter(u=>u.id!==account?.id).map(user=>{const isFollowing=following.some(x=>x.id===user.id);return <article className="social-user" key={user.id}>
          <div className="social-avatar">{user.avatarUrl?<img src={user.avatarUrl} alt=""/>:(user.displayName||user.username).slice(0,1).toUpperCase()}</div>
          <div className="social-user-copy"><button className="social-profile-link" onClick={()=>viewProfile(user)}><strong>{user.displayName||user.username}</strong></button><span>@{user.username}</span>{user.bio&&<small>{user.bio}</small>}</div>
          <button className="social-follow" onClick={()=>toggleFollow(user)}>{isFollowing?<><UserCheck size={14}/>{t.following}</>:<><UserPlus size={14}/>{t.follow}</>}</button>
          <button className="social-message" onClick={()=>loadMessages(user)}><MessageCircle size={15}/>{t.open}</button>
        </article>;})}{!users.length&&<p className="control-muted">{t.empty}</p>}</div>
      </div>
      <aside className="social-card"><h3>{t.following}</h3>{following.length?following.map(u=><button className="social-following-row" key={u.id} onClick={()=>loadMessages(u)}><span className="social-avatar small">{u.avatarUrl?<img src={u.avatarUrl} alt=""/>:(u.displayName||u.username).slice(0,1).toUpperCase()}</span><span>@{u.username}</span><MessageCircle size={14}/></button>):<p className="control-muted">{t.empty}</p>}</aside>
    </div>}
    {profile&&<div className="social-card social-public-profile"><button className="control-action" onClick={()=>setProfile(null)}>{localize(lang, "بستن", "Close")}</button><div className="social-chat-head"><div className="social-avatar">{profile.user.avatarUrl?<img src={profile.user.avatarUrl} alt=""/>:(profile.user.displayName||profile.user.username).slice(0,1).toUpperCase()}</div><div><strong>{profile.user.displayName||profile.user.username}</strong><small>@{profile.user.username}</small></div></div><p>{profile.user.bio||t.empty}</p><div className="control-tags"><span>{localize(lang, "دنبال‌کننده", "Followers")}: {profile.stats.followers}</span><span>{localize(lang, "دنبال‌شونده", "Following")}: {profile.stats.following}</span><span>{localize(lang, "موضوع‌ها", "Topics")}: {profile.stats.topics}</span></div><div className="social-profile-actions"><button className="social-follow" onClick={()=>toggleFollow(profile.user)}>{profile.isFollowing?t.following:t.follow}</button><button className="social-message" onClick={()=>{setProfile(null);loadMessages(profile.user);}}>{t.open}</button></div></div>}
    {tab==="messages"&&<div className="social-chat social-card">
      {selected?<><div className="social-chat-head"><div className="social-avatar">{(selected.displayName||selected.username).slice(0,1).toUpperCase()}</div><div><strong>{selected.displayName||selected.username}</strong><small>@{selected.username}</small></div></div>
        <div className="social-chat-messages">{messages.map(m=><div key={m.id} className={m.senderId===account?.id?"mine":"theirs"}><p>{m.content}</p><small>{new Date(m.createdAt).toLocaleString(localize(lang, "fa-IR", "en-US"))}</small></div>)}</div>
        <form className="social-compose" onSubmit={e=>{e.preventDefault();send();}}><input value={draft} onChange={e=>setDraft(e.target.value)} maxLength={2000} placeholder={t.write}/><button disabled={!draft.trim()}><Send size={16}/>{t.send}</button></form>
      </>:<p className="control-muted">{t.noChat}</p>}
    </div>}
    {tab==="notifications"&&<div className="social-card"><div className="social-notice-head"><h3>{t.notifications}</h3><button className="control-action" onClick={markAll}><CheckCheck size={14}/>{t.markAll}</button></div>
      {notifications.length?notifications.map(n=><article className={n.isRead?"social-notice read":"social-notice"} key={n.id}><span className="social-notice-icon">{n.kind==="mention"?"@":n.kind==="message"?<MessageCircle size={16}/>:<UserPlus size={16}/>}</span><div><p>{n.message}</p><small>{n.actorUsername?"@"+n.actorUsername+" · ":""}{new Date(n.createdAt).toLocaleString(localize(lang, "fa-IR", "en-US"))}</small></div>{!n.isRead&&<button onClick={()=>markRead(n)}>{localize(lang, "خواندم", "Mark read")}</button>}</article>):<p className="control-muted">{t.empty}</p>}
    </div>}
    {error&&<p className="account-error">{error}</p>}
  </section>;
}
