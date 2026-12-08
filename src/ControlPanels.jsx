import React, { useEffect, useState } from "react";
import { accountApi } from "./communityApi";
import { MediaAdminPanel } from "./MediaHub";
import { StaffNewsManager } from "./NewsCenter";
import { localize } from "./i18n";
import { ShieldCheck, UserRound, Users, MessageSquare, MessagesSquare, UsersRound, Bookmark, RefreshCw, Save, Trash2, Shield, Ban, CheckCircle2, Activity } from "lucide-react";

const roleNames = {
  user: { en: "User", fa: "کاربر" },
  moderator: { en: "Moderator", fa: "ناظر" },
  admin: { en: "Admin", fa: "مدیر" },
  super_admin: { en: "Super Admin", fa: "مدیر ارشد" }
};
const labels = {
  en:{account:"Account dashboard",welcome:"Your Anime Night account at a glance.",display:"Display name",save:"Save profile",joined:"Joined",role:"Role",status:"Status",active:"Active",suspended:"Suspended",stats:"Your activity",topics:"Topics",replies:"Replies",comments:"Anime comments",groups:"Groups",watchlist:"Watchlist",loading:"Loading account data…",saved:"Profile updated.",admin:"Administration",overview:"Site overview",users:"Users",content:"Community moderation",audit:"Audit log",kind:"Content type",delete:"Delete",suspend:"Suspend",activate:"Reactivate",user:"User",moderator:"Moderator",adminRole:"Admin",superAdmin:"Super Admin",refresh:"Refresh",noItems:"No records found.",confirm:"Delete this item permanently?",roleSaved:"Account updated.",error:"Could not load data."},
  fa:{account:"پنل کاربری",welcome:"نمای کلی حساب و فعالیت‌های تو در Anime Night.",display:"نام نمایشی",save:"ذخیره پروفایل",joined:"تاریخ عضویت",role:"نقش",status:"وضعیت",active:"فعال",suspended:"تعلیق‌شده",stats:"فعالیت‌های تو",topics:"موضوع‌ها",replies:"پاسخ‌ها",comments:"دیدگاه‌های انیمه",groups:"گروه‌ها",watchlist:"فهرست تماشا",loading:"در حال دریافت اطلاعات حساب…",saved:"پروفایل به‌روزرسانی شد.",admin:"پنل مدیریت",overview:"آمار کلی سایت",users:"کاربران",content:"مدیریت محتوای انجمن",audit:"گزارش فعالیت مدیران",kind:"نوع محتوا",delete:"حذف",suspend:"تعلیق",activate:"فعال‌سازی مجدد",user:"کاربر",moderator:"ناظر",adminRole:"مدیر",superAdmin:"مدیر ارشد",refresh:"به‌روزرسانی",noItems:"موردی پیدا نشد.",confirm:"این مورد برای همیشه حذف شود؟",roleSaved:"حساب به‌روزرسانی شد.",error:"دریافت اطلاعات ناموفق بود."},
  ja:{account:"アカウント",welcome:"Anime Nightアカウントの概要です。",display:"表示名",save:"プロフィールを保存",joined:"登録日",role:"権限",status:"状態",active:"有効",suspended:"停止中",stats:"アクティビティ",topics:"トピック",replies:"返信",comments:"アニメコメント",groups:"グループ",watchlist:"ウォッチリスト",loading:"アカウント情報を読み込み中…",saved:"プロフィールを更新しました。",admin:"管理",overview:"サイト概要",users:"ユーザー",content:"コミュニティ管理",audit:"監査ログ",kind:"コンテンツ種別",delete:"削除",suspend:"停止",activate:"再有効化",user:"ユーザー",moderator:"モデレーター",adminRole:"管理者",superAdmin:"スーパー管理者",refresh:"更新",noItems:"データがありません。",confirm:"この項目を完全に削除しますか？",roleSaved:"アカウントを更新しました。",error:"データを読み込めませんでした。"},
  es:{account:"Panel de cuenta",welcome:"Resumen de tu cuenta de Anime Night.",display:"Nombre visible",save:"Guardar perfil",joined:"Fecha de registro",role:"Rol",status:"Estado",active:"Activo",suspended:"Suspendido",stats:"Tu actividad",topics:"Temas",replies:"Respuestas",comments:"Comentarios de anime",groups:"Grupos",watchlist:"Lista",loading:"Cargando datos de la cuenta…",saved:"Perfil actualizado.",admin:"Administración",overview:"Resumen del sitio",users:"Usuarios",content:"Moderación de la comunidad",audit:"Registro de auditoría",kind:"Tipo de contenido",delete:"Eliminar",suspend:"Suspender",activate:"Reactivar",user:"Usuario",moderator:"Moderador",adminRole:"Administrador",superAdmin:"Superadministrador",refresh:"Actualizar",noItems:"No se encontraron registros.",confirm:"¿Eliminar este elemento permanentemente?",roleSaved:"Cuenta actualizada.",error:"No se pudieron cargar los datos."},
  fr:{account:"Tableau de compte",welcome:"Aperçu de votre compte Anime Night.",display:"Nom affiché",save:"Enregistrer le profil",joined:"Inscription",role:"Rôle",status:"Statut",active:"Actif",suspended:"Suspendu",stats:"Votre activité",topics:"Sujets",replies:"Réponses",comments:"Commentaires anime",groups:"Groupes",watchlist:"Liste de suivi",loading:"Chargement du compte…",saved:"Profil mis à jour.",admin:"Administration",overview:"Vue du site",users:"Utilisateurs",content:"Modération communautaire",audit:"Journal d’audit",kind:"Type de contenu",delete:"Supprimer",suspend:"Suspendre",activate:"Réactiver",user:"Utilisateur",moderator:"Modérateur",adminRole:"Administrateur",superAdmin:"Super administrateur",refresh:"Actualiser",noItems:"Aucun résultat.",confirm:"Supprimer définitivement cet élément ?",roleSaved:"Compte mis à jour.",error:"Impossible de charger les données."},
  de:{account:"Kontoübersicht",welcome:"Dein Anime Night-Konto im Überblick.",display:"Anzeigename",save:"Profil speichern",joined:"Beigetreten",role:"Rolle",status:"Status",active:"Aktiv",suspended:"Gesperrt",stats:"Deine Aktivität",topics:"Themen",replies:"Antworten",comments:"Anime-Kommentare",groups:"Gruppen",watchlist:"Merkliste",loading:"Kontodaten werden geladen…",saved:"Profil aktualisiert.",admin:"Verwaltung",overview:"Seitenübersicht",users:"Benutzer",content:"Community-Moderation",audit:"Prüfprotokoll",kind:"Inhaltstyp",delete:"Löschen",suspend:"Sperren",activate:"Reaktivieren",user:"Benutzer",moderator:"Moderator",adminRole:"Administrator",superAdmin:"Super-Administrator",refresh:"Aktualisieren",noItems:"Keine Einträge gefunden.",confirm:"Diesen Eintrag endgültig löschen?",roleSaved:"Konto aktualisiert.",error:"Daten konnten nicht geladen werden."},
  pt:{account:"Painel da conta",welcome:"Visão geral da sua conta Anime Night.",display:"Nome de exibição",save:"Salvar perfil",joined:"Cadastro",role:"Função",status:"Status",active:"Ativo",suspended:"Suspenso",stats:"Sua atividade",topics:"Tópicos",replies:"Respostas",comments:"Comentários de anime",groups:"Grupos",watchlist:"Lista",loading:"Carregando dados da conta…",saved:"Perfil atualizado.",admin:"Administração",overview:"Visão geral do site",users:"Usuários",content:"Moderação da comunidade",audit:"Registro de auditoria",kind:"Tipo de conteúdo",delete:"Excluir",suspend:"Suspender",activate:"Reativar",user:"Usuário",moderator:"Moderador",adminRole:"Administrador",superAdmin:"Superadministrador",refresh:"Atualizar",noItems:"Nenhum registro encontrado.",confirm:"Excluir este item permanentemente?",roleSaved:"Conta atualizada.",error:"Não foi possível carregar os dados."},
  ko:{account:"계정 대시보드",welcome:"Anime Night 계정 요약입니다.",display:"표시 이름",save:"프로필 저장",joined:"가입일",role:"역할",status:"상태",active:"활성",suspended:"정지됨",stats:"내 활동",topics:"주제",replies:"답글",comments:"애니 댓글",groups:"그룹",watchlist:"관심 목록",loading:"계정 정보를 불러오는 중…",saved:"프로필이 업데이트되었습니다.",admin:"관리",overview:"사이트 개요",users:"사용자",content:"커뮤니티 관리",audit:"감사 로그",kind:"콘텐츠 유형",delete:"삭제",suspend:"정지",activate:"재활성화",user:"사용자",moderator:"중재자",adminRole:"관리자",superAdmin:"최고 관리자",refresh:"새로고침",noItems:"기록이 없습니다.",confirm:"이 항목을 영구 삭제할까요?",roleSaved:"계정이 업데이트되었습니다.",error:"데이터를 불러오지 못했습니다."},
  zh:{account:"账户面板",welcome:"查看你的 Anime Night 账户概况。",display:"显示名称",save:"保存资料",joined:"加入时间",role:"角色",status:"状态",active:"正常",suspended:"已停用",stats:"你的活动",topics:"主题",replies:"回复",comments:"动漫评论",groups:"群组",watchlist:"收藏列表",loading:"正在加载账户数据…",saved:"资料已更新。",admin:"管理",overview:"网站概览",users:"用户",content:"社区内容管理",audit:"审计日志",kind:"内容类型",delete:"删除",suspend:"停用",activate:"重新启用",user:"用户",moderator:"版主",adminRole:"管理员",superAdmin:"超级管理员",refresh:"刷新",noItems:"没有找到记录。",confirm:"确定永久删除此项目吗？",roleSaved:"账户已更新。",error:"无法加载数据。"}
};

export function UserPanel({ account, lang = "en", onAccountChange }) {
  const fa = lang === "fa", t = labels[lang] || labels.en;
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
      <div className="control-profile"><div className="control-avatar">{(data.user.displayName || data.user.username).slice(0,1).toUpperCase()}</div><div className="control-profile-main"><h2>{data.user.displayName || data.user.username}</h2><p>@{data.user.username} · {data.user.email}</p><div className="control-tags"><span><Shield size={13}/>{t[data.user.role === "super_admin" ? "superAdmin" : data.user.role === "moderator" ? "moderator" : data.user.role === "admin" ? "adminRole" : "user"] || data.user.role}</span><span className={data.user.status === "active" ? "is-active" : "is-suspended"}>{data.user.status === "active" ? t.active : t.suspended}</span></div></div></div>
      <div className="control-card"><h3>{t.display}</h3><div className="control-edit"><input value={displayName} maxLength={40} onChange={e=>setDisplayName(e.target.value)} placeholder={localize(lang, "نام نمایشی", "Display name")}/></div><label className="profile-field">{localize(lang, "نشانی تصویر پروفایل (HTTPS)", "Profile image URL (HTTPS)")}<input value={avatarUrl} maxLength={500} onChange={e=>setAvatarUrl(e.target.value)} placeholder="https://..."/></label><label className="profile-field">{localize(lang, "درباره من", "About me")}<textarea value={bio} maxLength={280} onChange={e=>setBio(e.target.value)} placeholder={localize(lang, "حداکثر ۲۸۰ نویسه", "Up to 280 characters")}/></label><button className="community-primary" onClick={save} disabled={busy || !displayName.trim()}><Save size={15}/>{t.save}</button><p className="control-muted">{t.joined}: {new Date(data.user.createdAt).toLocaleDateString(localize(lang, "fa-IR", "en-US"))}</p></div><div className="control-card"><h3>{localize(lang, "تنظیمات اعلان ایمیلی", "Email notification preferences")}</h3><label className="profile-toggle"><input type="checkbox" checked={emailNotifications} onChange={async e=>{const value=e.target.checked;setEmailNotifications(value);try{await accountApi.updatePreferences({emailNotifications:value});}catch(err){setEmailNotifications(!value);setError(err.message);}}}/>{localize(lang, "ثبت اعلان‌ها برای ارسال ایمیل در آینده", "Queue email notifications when email delivery is enabled")}</label><p className="control-muted">{localize(lang, "ارسال واقعی ایمیل هنوز فعال نیست؛ این تنظیم برای راه‌اندازی آینده ذخیره می‌شود.", "Actual email delivery is not enabled yet; this preference is stored for future activation.")}</p></div>
      <h3 className="control-section-title">{t.stats}</h3><div className="control-stat-grid">{statItems.map(([Icon,label,value])=><div className="control-stat" key={label}><Icon size={18}/><span>{label}</span><strong>{value}</strong></div>)}</div>
    </>}
    {notice && <p className="control-success">{notice}</p>}{error && <p className="account-error">{error}</p>}
  </section>;
}

export function AdminPanel({ account, lang = "en" }) {
  const fa = lang === "fa", t = labels[lang] || labels.en;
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
    <div className="control-heading"><div><span className="control-kicker">ANIME NIGHT · STAFF</span><h1>{t.admin}</h1><p>{localize(lang, "مدیریت کاربران، نقش‌ها و محتوای انجمن.", "Manage accounts, roles and community content.")}</p></div><button className="community-secondary" onClick={load} disabled={busy}><RefreshCw size={15}/>{t.refresh}</button></div>
    {admin && overview && <><h3 className="control-section-title">{t.overview}</h3><div className="control-stat-grid">{statItems.map(([Icon,label,value])=><div className="control-stat" key={label}><Icon size={18}/><span>{label}</span><strong>{value}</strong></div>)}</div>
      <div className="control-card"><h3>{t.users}</h3><div className="control-table-wrap"><table className="control-table"><thead><tr><th>{localize(lang, "حساب", "Account")}</th><th>{t.role}</th><th>{t.status}</th><th>{localize(lang, "عملیات", "Actions")}</th></tr></thead><tbody>{users.map(u=><tr key={u.id}><td><strong>{u.username}</strong><small>{u.email}</small></td><td>{superAdmin ? <select value={u.role} disabled={u.id===account.id} onChange={e=>updateUser(u.id,{role:e.target.value})}><option value="user">{t.user}</option><option value="moderator">{localize(lang, "ناظر", "Moderator")}</option><option value="admin">{t.adminRole}</option><option value="super_admin">{t.superAdmin}</option></select> : (t[u.role === "super_admin" ? "superAdmin" : u.role === "moderator" ? "moderator" : u.role === "admin" ? "adminRole" : "user"] || u.role)}</td><td>{u.status==="active"?t.active:t.suspended}</td><td>{u.id===account.id || u.role==="super_admin" ? "—" : <button className="control-action" onClick={()=>updateUser(u.id,{status:u.status==="active"?"suspended":"active"})}>{u.status==="active"?<><Ban size={14}/>{t.suspend}</>:<><CheckCircle2 size={14}/>{t.activate}</>}</button>}</td></tr>)}</tbody></table></div></div>
    </>}
    <div className="control-card"><div className="control-card-heading"><h3>{t.content}</h3><select value={kind} onChange={e=>setKind(e.target.value)}><option value="topics">{localize(lang, "موضوع‌ها", "Topics")}</option><option value="replies">{localize(lang, "پاسخ‌ها", "Replies")}</option><option value="comments">{localize(lang, "دیدگاه‌ها", "Anime comments")}</option><option value="groups">{localize(lang, "گروه‌ها", "Groups")}</option></select></div>
      {busy && !items.length ? <p className="control-muted">{t.loading}</p> : items.length ? <div className="control-content-list">{items.map(item=><div className="control-content-item" key={item.id}><div><strong>{item.label}</strong><small>{item.author} · {new Date(item.createdAt).toLocaleString(localize(lang, "fa-IR", "en-US"))}</small></div><button className="control-delete" onClick={()=>removeItem(item)} title={t.delete}><Trash2 size={16}/></button></div>)}</div> : <p className="control-muted">{t.noItems}</p>}
    </div>
    {superAdmin && <div className="control-card"><h3>{t.audit}</h3>{audit.length ? <div className="control-content-list">{audit.map(a=><div className="control-content-item" key={a.id}><div><strong>{a.action}</strong><small>{a.actor} · {a.targetType || "—"} · {a.createdAt}</small></div></div>)}</div> : <p className="control-muted">{t.noItems}</p>}</div>}
    {superAdmin && <div className="control-card"><h3>{localize(lang, "صف ارسال ایمیل (فعلاً غیرفعال)", "Email outbox (delivery disabled)")}</h3><p className="control-muted">{localize(lang, "اعلان‌های ایمیلی در اینجا صف می‌شوند؛ ارسال واقعی بعداً فعال خواهد شد.", "Transactional notifications are queued here. Delivery will be enabled later.")}</p>{emailQueue.length ? <div className="control-content-list">{emailQueue.map(item=><div className="control-content-item" key={item.id}><div><strong>{item.subject}</strong><small>{item.toEmail} · {item.status} · {new Date(item.createdAt).toLocaleString(localize(lang, "fa-IR", "en-US"))}</small></div></div>)}</div> : <p className="control-muted">{t.noItems}</p>}</div>}<StaffNewsManager lang={lang}/>{superAdmin && <MediaAdminPanel lang={lang}/>}
    {error && <p className="account-error">{error}</p>}
  </section>;
}
