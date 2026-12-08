import React, { useEffect, useState } from "react";
import { mediaApi, getAuthToken } from "./communityApi";
import { localize } from "./i18n";
import { Youtube, RefreshCw, UploadCloud, Image as ImageIcon, Clock3, CheckCircle2, XCircle, Trash2, Plus, ExternalLink, ShieldCheck } from "lucide-react";

const words = {
  en:{feed:"Anime video feed",feedSub:"Fresh anime videos, automatically sorted into Shorts and Online Feed.",shorts:"YouTube Shorts",online:"Online Feed",refresh:"Refresh",noSources:"No YouTube channels have been added yet. An Admin can add channel IDs in the Admin Panel.",noVideos:"No recent videos found for the configured channels.",creators:"Community creations",creatorsSub:"Fan art, drawings, edits and original videos shared by the community.",gallery:"Community gallery",mine:"My submissions",submit:"Submit your work",title:"Title",description:"Description",category:"Category",file:"Image or video file",send:"Send for review",login:"Sign in to submit your work.",pending:"Pending Super Admin approval",approved:"Published",rejected:"Not approved",emptyMine:"You have not submitted any work yet.",emptyGallery:"No approved creations have been published yet.",uploadNote:"Files up to 50 MB. JPG, PNG, WebP, GIF, MP4, WebM and MOV. Nothing is published until the Super Admin approves it.",edit:"Anime edit",fanart:"Fan art",drawing:"Drawing",video:"Original video",other:"Other",success:"Your work was submitted and is waiting for Super Admin approval.",adminQueue:"Pending creator submissions",sources:"YouTube feed sources",channelId:"YouTube channel ID or /channel/ URL (UC…)",channelTitle:"Channel name",addSource:"Add channel",noPending:"No submissions waiting for review.",approve:"Approve & publish",reject:"Reject",delete:"Delete",author:"By",reason:"Optional rejection note",error:"Could not load data."},
  fa:{feed:"فید ویدئوهای انیمه",feedSub:"ویدئوهای تازه انیمه در دو بخش شورتز و فید آنلاین.",shorts:"یوتیوب شورتز",online:"فید آنلاین",refresh:"به‌روزرسانی",noSources:"هنوز کانال یوتیوبی اضافه نشده است.",noVideos:"ویدئوی تازه‌ای پیدا نشد.",creators:"آثار کاربران",creatorsSub:"فن‌آرت، نقاشی، ادیت و ویدئوهای ساخته‌شده توسط اعضا.",gallery:"گالری انجمن",mine:"ارسالی‌های من",submit:"ارسال اثر",title:"عنوان",description:"توضیحات",category:"دسته‌بندی",file:"فایل تصویر یا ویدئو",send:"ارسال برای بررسی",login:"برای ارسال اثر ابتدا وارد حساب شو.",pending:"در انتظار تأیید مدیر ارشد",approved:"منتشرشده",rejected:"تأییدنشده",emptyMine:"هنوز اثری ارسال نکرده‌ای.",emptyGallery:"هنوز اثری تأیید نشده است.",uploadNote:"حداکثر ۵۰ مگابایت؛ JPG، PNG، WebP، GIF، MP4، WebM و MOV. انتشار پس از تأیید مدیر ارشد.",edit:"ادیت انیمه",fanart:"فن‌آرت",drawing:"نقاشی",video:"ویدئوی اصلی",other:"سایر",success:"اثر ارسال شد و در صف تأیید قرار گرفت.",adminQueue:"ارسالی‌های در انتظار بررسی",sources:"منابع فید یوتیوب",channelId:"شناسه کانال یا نشانی /channel/ (UC…)",channelTitle:"نام کانال",addSource:"افزودن کانال",noPending:"ارسالی در انتظار بررسی وجود ندارد.",approve:"تأیید و انتشار",reject:"رد کردن",delete:"حذف",author:"ارسال‌کننده",reason:"دلیل رد (اختیاری)",error:"دریافت اطلاعات ناموفق بود."},
  ja:{feed:"アニメ動画フィード",feedSub:"新着アニメ動画をShortsと通常動画に分類します。",shorts:"YouTube Shorts",online:"オンラインフィード",refresh:"更新",noSources:"YouTubeチャンネルはまだ登録されていません。",noVideos:"登録チャンネルに新しい動画はありません。",creators:"コミュニティ作品",creatorsSub:"ファンアート、イラスト、編集動画、オリジナル動画。",gallery:"作品ギャラリー",mine:"自分の投稿",submit:"作品を投稿",title:"タイトル",description:"説明",category:"カテゴリー",file:"画像または動画ファイル",send:"審査に送信",login:"投稿するにはログインしてください。",pending:"管理者の承認待ち",approved:"公開済み",rejected:"未承認",emptyMine:"投稿した作品はありません。",emptyGallery:"公開された作品はまだありません。",uploadNote:"最大50MB。承認されるまで公開されません。",edit:"アニメ編集",fanart:"ファンアート",drawing:"イラスト",video:"オリジナル動画",other:"その他",success:"作品を審査に送信しました。",adminQueue:"審査待ちの投稿",sources:"YouTubeフィードのチャンネル",channelId:"YouTubeチャンネルIDまたはURL",channelTitle:"チャンネル名",addSource:"チャンネルを追加",noPending:"審査待ちの投稿はありません。",approve:"承認して公開",reject:"却下",delete:"削除",author:"投稿者",reason:"却下理由（任意）",error:"データを読み込めませんでした。"},
  es:{feed:"Vídeos de anime",feedSub:"Vídeos recientes organizados en Shorts y contenido normal.",shorts:"YouTube Shorts",online:"Feed online",refresh:"Actualizar",noSources:"Aún no se han añadido canales de YouTube.",noVideos:"No hay vídeos recientes.",creators:"Creaciones de la comunidad",creatorsSub:"Fan art, dibujos, edits y vídeos originales.",gallery:"Galería",mine:"Mis envíos",submit:"Enviar una creación",title:"Título",description:"Descripción",category:"Categoría",file:"Imagen o vídeo",send:"Enviar para revisión",login:"Inicia sesión para enviar tu trabajo.",pending:"Pendiente de aprobación",approved:"Publicado",rejected:"No aprobado",emptyMine:"Todavía no has enviado nada.",emptyGallery:"Aún no hay creaciones aprobadas.",uploadNote:"Máximo 50 MB. Nada se publica sin aprobación.",edit:"Edit de anime",fanart:"Fan art",drawing:"Dibujo",video:"Vídeo original",other:"Otro",success:"Tu creación se ha enviado para revisión.",adminQueue:"Envíos pendientes",sources:"Canales del feed",channelId:"ID o URL del canal de YouTube",channelTitle:"Nombre del canal",addSource:"Añadir canal",noPending:"No hay envíos pendientes.",approve:"Aprobar y publicar",reject:"Rechazar",delete:"Eliminar",author:"Por",reason:"Motivo opcional",error:"No se pudieron cargar los datos."},
  fr:{feed:"Flux vidéo anime",feedSub:"Vidéos récentes classées entre Shorts et vidéos classiques.",shorts:"YouTube Shorts",online:"Flux en ligne",refresh:"Actualiser",noSources:"Aucune chaîne YouTube n’a encore été ajoutée.",noVideos:"Aucune vidéo récente.",creators:"Créations de la communauté",creatorsSub:"Fan arts, dessins, montages et vidéos originales.",gallery:"Galerie",mine:"Mes publications",submit:"Envoyer une création",title:"Titre",description:"Description",category:"Catégorie",file:"Image ou vidéo",send:"Envoyer pour examen",login:"Connectez-vous pour publier.",pending:"En attente d’approbation",approved:"Publié",rejected:"Non approuvé",emptyMine:"Vous n’avez encore rien envoyé.",emptyGallery:"Aucune création approuvée pour le moment.",uploadNote:"50 Mo maximum. Rien n’est publié avant validation.",edit:"Montage anime",fanart:"Fan art",drawing:"Dessin",video:"Vidéo originale",other:"Autre",success:"Votre création a été envoyée pour examen.",adminQueue:"Publications en attente",sources:"Sources YouTube",channelId:"ID ou URL de chaîne YouTube",channelTitle:"Nom de la chaîne",addSource:"Ajouter la chaîne",noPending:"Aucune publication à examiner.",approve:"Approuver et publier",reject:"Refuser",delete:"Supprimer",author:"Par",reason:"Motif facultatif",error:"Impossible de charger les données."},
  de:{feed:"Anime-Video-Feed",feedSub:"Neue Anime-Videos, sortiert in Shorts und reguläre Videos.",shorts:"YouTube Shorts",online:"Online-Feed",refresh:"Aktualisieren",noSources:"Es wurden noch keine YouTube-Kanäle hinzugefügt.",noVideos:"Keine neuen Videos gefunden.",creators:"Community-Kreationen",creatorsSub:"Fanarts, Zeichnungen, Edits und eigene Videos.",gallery:"Galerie",mine:"Meine Einsendungen",submit:"Werk einreichen",title:"Titel",description:"Beschreibung",category:"Kategorie",file:"Bild- oder Videodatei",send:"Zur Prüfung senden",login:"Bitte anmelden, um etwas einzureichen.",pending:"Wartet auf Freigabe",approved:"Veröffentlicht",rejected:"Nicht freigegeben",emptyMine:"Du hast noch nichts eingereicht.",emptyGallery:"Noch keine freigegebenen Werke.",uploadNote:"Maximal 50 MB. Veröffentlichung erst nach Freigabe.",edit:"Anime-Edit",fanart:"Fanart",drawing:"Zeichnung",video:"Eigenes Video",other:"Sonstiges",success:"Dein Werk wurde zur Prüfung eingereicht.",adminQueue:"Offene Einreichungen",sources:"YouTube-Quellen",channelId:"YouTube-Kanal-ID oder URL",channelTitle:"Kanalname",addSource:"Kanal hinzufügen",noPending:"Keine offenen Einreichungen.",approve:"Freigeben und veröffentlichen",reject:"Ablehnen",delete:"Löschen",author:"Von",reason:"Optionaler Ablehnungsgrund",error:"Daten konnten nicht geladen werden."},
  pt:{feed:"Feed de vídeos de anime",feedSub:"Vídeos recentes separados entre Shorts e vídeos normais.",shorts:"YouTube Shorts",online:"Feed online",refresh:"Atualizar",noSources:"Nenhum canal do YouTube foi adicionado.",noVideos:"Nenhum vídeo recente encontrado.",creators:"Criações da comunidade",creatorsSub:"Fan arts, desenhos, edits e vídeos originais.",gallery:"Galeria",mine:"Meus envios",submit:"Enviar criação",title:"Título",description:"Descrição",category:"Categoria",file:"Imagem ou vídeo",send:"Enviar para análise",login:"Entre na conta para enviar seu trabalho.",pending:"Aguardando aprovação",approved:"Publicado",rejected:"Não aprovado",emptyMine:"Você ainda não enviou trabalhos.",emptyGallery:"Ainda não há criações aprovadas.",uploadNote:"Até 50 MB. A publicação depende de aprovação.",edit:"Edit de anime",fanart:"Fan art",drawing:"Desenho",video:"Vídeo original",other:"Outro",success:"Sua criação foi enviada para análise.",adminQueue:"Envios pendentes",sources:"Canais do feed",channelId:"ID ou URL do canal do YouTube",channelTitle:"Nome do canal",addSource:"Adicionar canal",noPending:"Não há envios pendentes.",approve:"Aprovar e publicar",reject:"Rejeitar",delete:"Excluir",author:"Por",reason:"Motivo opcional",error:"Não foi possível carregar os dados."},
  ko:{feed:"애니메이션 동영상 피드",feedSub:"새 애니 영상을 쇼츠와 일반 영상으로 나눠 보여줍니다.",shorts:"YouTube 쇼츠",online:"온라인 피드",refresh:"새로고침",noSources:"아직 등록된 YouTube 채널이 없습니다.",noVideos:"최근 영상이 없습니다.",creators:"커뮤니티 창작물",creatorsSub:"팬아트, 그림, 편집 영상과 오리지널 영상.",gallery:"갤러리",mine:"내 제출물",submit:"작품 제출",title:"제목",description:"설명",category:"분류",file:"이미지 또는 동영상",send:"검토 요청",login:"작품을 제출하려면 로그인하세요.",pending:"관리자 승인 대기 중",approved:"게시됨",rejected:"승인되지 않음",emptyMine:"아직 제출한 작품이 없습니다.",emptyGallery:"승인된 작품이 아직 없습니다.",uploadNote:"최대 50MB이며 승인 후 공개됩니다.",edit:"애니 편집",fanart:"팬아트",drawing:"그림",video:"오리지널 영상",other:"기타",success:"작품이 검토 대기열에 등록되었습니다.",adminQueue:"검토 대기 중인 작품",sources:"YouTube 채널 소스",channelId:"YouTube 채널 ID 또는 URL",channelTitle:"채널 이름",addSource:"채널 추가",noPending:"검토할 작품이 없습니다.",approve:"승인 및 게시",reject:"거절",delete:"삭제",author:"작성자",reason:"선택적 거절 사유",error:"데이터를 불러오지 못했습니다."},
  zh:{feed:"动漫视频动态",feedSub:"将最新动漫视频分为 Shorts 和普通视频。",shorts:"YouTube Shorts",online:"在线动态",refresh:"刷新",noSources:"尚未添加 YouTube 频道。",noVideos:"没有找到近期视频。",creators:"社区创作",creatorsSub:"同人图、绘画、剪辑和原创视频。",gallery:"作品画廊",mine:"我的投稿",submit:"提交作品",title:"标题",description:"描述",category:"分类",file:"图片或视频文件",send:"提交审核",login:"请登录后提交作品。",pending:"等待管理员审核",approved:"已发布",rejected:"未通过",emptyMine:"你还没有提交作品。",emptyGallery:"暂时没有已批准的作品。",uploadNote:"最大50MB，审核通过后才会公开。",edit:"动漫剪辑",fanart:"同人图",drawing:"绘画",video:"原创视频",other:"其他",success:"作品已提交，等待审核。",adminQueue:"待审核投稿",sources:"YouTube频道来源",channelId:"YouTube频道ID或URL",channelTitle:"频道名称",addSource:"添加频道",noPending:"没有待审核作品。",approve:"批准并发布",reject:"拒绝",delete:"删除",author:"作者",reason:"可选拒绝原因",error:"无法加载数据。"}
};
const formatSize = bytes => bytes < 1024 * 1024 ? Math.max(1, Math.round(bytes / 1024)) + " KB" : (bytes / (1024 * 1024)).toFixed(1) + " MB";

export function VideoFeed({ lang = "en" }) {
  const fa = lang === "fa", t = words[lang] || words.en;
  const [videos, setVideos] = useState([]), [shorts, setShorts] = useState([]);
  const [sourceCount, setSourceCount] = useState(0), [tab, setTab] = useState("shorts");
  const [busy, setBusy] = useState(false), [error, setError] = useState("");
  async function load() {
    setBusy(true); setError("");
    try {
      const result = await mediaApi.videoFeed();
      setVideos(result.videos || []); setShorts(result.shorts || []);
      setSourceCount(result.sourceCount || 0);
    } catch (e) { setError(e.message || t.error); }
    finally { setBusy(false); }
  }
  useEffect(() => { load(); }, []);
  const visible = tab === "shorts" ? shorts : videos;
  return <section className="media-hub">
    <div className="media-heading"><div><span className="media-kicker">ANIME NIGHT · YOUTUBE</span><h1>{t.feed}</h1><p>{t.feedSub}</p></div><button className="community-secondary" onClick={load} disabled={busy}><RefreshCw size={15}/>{t.refresh}</button></div>
    <div className="media-tabs">
      <button className={tab==="shorts"?"active":""} onClick={()=>setTab("shorts")}><Youtube size={15}/>{t.shorts}<span className="media-tab-count">{shorts.length}</span></button>
      <button className={tab==="online"?"active":""} onClick={()=>setTab("online")}><Youtube size={15}/>{t.online}<span className="media-tab-count">{videos.length}</span></button>
    </div>
    {busy && !videos.length && !shorts.length ? <div className="community-empty">{localize(lang, "در حال دریافت ویدئوها…", "Loading videos…")}</div> : visible.length ? <div className={"youtube-feed-grid " + (tab==="shorts"?"shorts-feed":"online-feed")}>{visible.map(video=><article className="youtube-feed-card" key={video.id}>
      <div className="youtube-embed-wrap"><iframe src={video.embedUrl + "?modestbranding=1&rel=0"} title={video.title || "Anime video"} loading="lazy" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" referrerPolicy="strict-origin-when-cross-origin" allowFullScreen/></div>
      <div className="youtube-feed-copy"><strong>{video.title}</strong><span>{video.channel} · {video.publishedAt ? new Date(video.publishedAt).toLocaleDateString(localize(lang, "fa-IR", "en-US")) : ""}</span><a href={video.watchUrl} target="_blank" rel="noreferrer">{localize(lang, "تماشا در یوتیوب", "Watch on YouTube")} <ExternalLink size={12}/></a></div>
    </article>)}</div> : <div className="community-empty wide"><Youtube size={30}/><p>{sourceCount ? (tab==="shorts" ? (localize(lang, "هنوز شورت قابل تشخیصی پیدا نشد.", "No Shorts could be identified yet.")) : t.noVideos) : t.noSources}</p></div>}
    {error && <p className="account-error">{error}</p>}
  </section>;
}

export function CreationsGallery({ account, lang = "en", onOpenAccount }) {
  const fa = lang === "fa", t = words[lang] || words.en;
  const [tab,setTab] = useState("gallery"), [items,setItems] = useState([]), [mine,setMine] = useState([]);
  const [title,setTitle] = useState(""), [description,setDescription] = useState(""), [category,setCategory] = useState("edit"), [file,setFile] = useState(null);
  const [busy,setBusy] = useState(false), [error,setError] = useState(""), [notice,setNotice] = useState("");
  async function load() {
    setBusy(true); setError("");
    try {
      const [publicResult, ownResult] = await Promise.all([mediaApi.creations(false), account ? mediaApi.creations(true) : Promise.resolve({items:[]})]);
      setItems(publicResult.items || []); setMine(ownResult.items || []);
    } catch(e) { setError(e.message || t.error); }
    finally { setBusy(false); }
  }
  useEffect(() => { load(); }, [account?.id]);
  async function submit(event) {
    event.preventDefault(); if (!account) { onOpenAccount?.(); return; }
    if (!file) { setError(localize(lang, "ابتدا یک فایل انتخاب کن.", "Choose a file first.")); return; }
    setBusy(true); setError(""); setNotice("");
    try {
      await mediaApi.submitCreation({ title, description, category, file });
      setTitle(""); setDescription(""); setFile(null);
      const picker = document.getElementById("creation-file-picker"); if (picker) picker.value = "";
      setNotice(t.success); setTab("mine"); await load();
    } catch(e) { setError(e.message || t.error); }
    finally { setBusy(false); }
  }
  const visible = tab === "mine" ? mine : items;
  return <section className="media-hub">
    <div className="media-heading"><div><span className="media-kicker">ANIME NIGHT · COMMUNITY</span><h1>{t.creators}</h1><p>{t.creatorsSub}</p></div></div>
    <div className="media-tabs"><button className={tab==="gallery"?"active":""} onClick={()=>setTab("gallery")}><ImageIcon size={15}/>{t.gallery}</button><button className={tab==="mine"?"active":""} onClick={()=>{if(!account){onOpenAccount?.();return;}setTab("mine");}}><Clock3 size={15}/>{t.mine}</button><button className={tab==="submit"?"active":""} onClick={()=>setTab("submit")}><UploadCloud size={15}/>{t.submit}</button></div>
    {tab==="submit" ? <form className="creation-form" onSubmit={submit}>
      {!account ? <div className="community-empty"><p>{t.login}</p><button type="button" className="community-primary" onClick={onOpenAccount}>{localize(lang, "ورود / ثبت‌نام", "Sign in / Register")}</button></div> : <>
        <label>{t.title}<input value={title} onChange={e=>setTitle(e.target.value)} maxLength={90} required/></label>
        <label>{t.description}<textarea value={description} onChange={e=>setDescription(e.target.value)} maxLength={500} rows={3}/></label>
        <label>{t.category}<select value={category} onChange={e=>setCategory(e.target.value)}><option value="edit">{t.edit}</option><option value="fanart">{t.fanart}</option><option value="drawing">{t.drawing}</option><option value="video">{t.video}</option><option value="other">{t.other}</option></select></label>
        <label>{t.file}<input id="creation-file-picker" type="file" accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm,video/quicktime" onChange={e=>setFile(e.target.files?.[0] || null)} required/></label>
        {file && <div className="creation-selected-file"><span>{file.name}</span><small>{formatSize(file.size)}</small></div>}
        <p className="creation-upload-note"><ShieldCheck size={15}/>{t.uploadNote}</p>
        <button className="community-primary" type="submit" disabled={busy || !title.trim() || !file}><UploadCloud size={16}/>{busy ? (localize(lang, "در حال ارسال…", "Uploading…")) : t.send}</button>
      </>}
    </form> : <div className="creation-gallery">
      {busy && !visible.length ? <div className="community-empty">{localize(lang, "در حال بارگذاری…", "Loading…")}</div> : visible.length ? <div className="creation-grid">{visible.map(item=><article className="creation-card" key={item.id}>
        {item.status==="approved" ? item.mediaType?.startsWith("video/") ? <video src={item.mediaUrl} controls preload="metadata"/> : <img src={item.mediaUrl} alt={item.title} loading="lazy"/> : <div className="creation-private-preview"><Clock3 size={25}/><span>{item.status==="pending"?t.pending:t.rejected}</span></div>}
        <div className="creation-card-copy"><div><strong>{item.title}</strong><span>{item.author ? t.author + ": " + item.author : item.category}</span></div><span className={"creation-status " + item.status}>{item.status==="approved"?t.approved:item.status==="rejected"?t.rejected:t.pending}</span>{item.description && <p>{item.description}</p>}</div>
      </article>)}</div> : <div className="community-empty wide"><ImageIcon size={28}/><p>{tab==="mine"?t.emptyMine:t.emptyGallery}</p></div>}
    </div>}
    {notice && <p className="control-success">{notice}</p>}{error && <p className="account-error">{error}</p>}
  </section>;
}

function PrivateMediaPreview({ item }) {
  const [src,setSrc] = useState("");
  useEffect(() => {
    let objectUrl = "";
    fetch(item.mediaUrl,{headers:{Authorization:"Bearer " + getAuthToken()}}).then(r=>r.ok?r.blob():Promise.reject(new Error("Preview unavailable"))).then(blob=>{objectUrl=URL.createObjectURL(blob);setSrc(objectUrl);}).catch(()=>{});
    return ()=>{if(objectUrl)URL.revokeObjectURL(objectUrl);};
  },[item.id,item.mediaUrl]);
  if(!src) return <div className="creation-private-preview"><Clock3 size={22}/><span>{item.filename}</span></div>;
  return item.mediaType?.startsWith("video/") ? <video className="creation-review-preview" src={src} controls preload="metadata"/> : <img className="creation-review-preview" src={src} alt={item.title}/>;
}

export function MediaAdminPanel({ lang = "en" }) {
  const fa = lang === "fa", t = words[lang] || words.en;
  const [pending,setPending] = useState([]), [sources,setSources] = useState([]);
  const [channelId,setChannelId] = useState(""), [channelTitle,setChannelTitle] = useState("");
  const [busy,setBusy] = useState(false), [error,setError] = useState("");
  async function load() {
    setBusy(true); setError("");
    try { const [p,s] = await Promise.all([mediaApi.pendingCreations(),mediaApi.videoSources()]); setPending(p.items||[]);setSources(s.sources||[]); }
    catch(e) { setError(e.message || t.error); }
    finally { setBusy(false); }
  }
  useEffect(()=>{load();},[]);
  async function review(item,action) {
    setBusy(true);setError("");
    try { await mediaApi.reviewCreation(item.id,action); await load(); }
    catch(e){setError(e.message || t.error);setBusy(false);}
  }
  async function addSource(e) {
    e.preventDefault();setBusy(true);setError("");
    try { await mediaApi.addVideoSource(channelId,channelTitle);setChannelId("");setChannelTitle("");await load(); }
    catch(e){setError(e.message || t.error);setBusy(false);}
  }
  async function deleteSource(id) {
    setBusy(true);setError("");
    try { await mediaApi.deleteVideoSource(id);await load(); }
    catch(e){setError(e.message || t.error);setBusy(false);}
  }
  return <div className="media-admin-tools">
    <section className="control-card"><div className="control-card-heading"><h3>{t.adminQueue}</h3><button className="community-secondary" onClick={load} disabled={busy}><RefreshCw size={14}/>{t.refresh}</button></div>
      {pending.length ? <div className="creation-review-list">{pending.map(item=><article className="creation-review-card" key={item.id}>
        <PrivateMediaPreview item={item}/>
        <div className="creation-review-info"><strong>{item.title}</strong><span>{t.author}: {item.author} · {item.category}</span><small>{item.filename} · {formatSize(item.fileSize)}</small>{item.description && <p>{item.description}</p>}
          <div className="creation-review-actions"><button className="community-primary" disabled={busy} onClick={()=>review(item,"approve")}><CheckCircle2 size={14}/>{t.approve}</button><button className="control-delete" disabled={busy} onClick={()=>review(item,"reject")}><XCircle size={14}/>{t.reject}</button></div>
        </div>
      </article>)}</div> : <p className="control-muted">{busy ? (localize(lang, "در حال بارگذاری…", "Loading…")) : t.noPending}</p>}
    </section>
    <section className="control-card"><h3>{t.sources}</h3>
      <form className="youtube-source-form" onSubmit={addSource}><input placeholder={t.channelId} value={channelId} onChange={e=>setChannelId(e.target.value)} required/><input placeholder={t.channelTitle} value={channelTitle} onChange={e=>setChannelTitle(e.target.value)} maxLength={80} required/><button className="community-primary" disabled={busy}><Plus size={14}/>{t.addSource}</button></form>
      {sources.map(source=><div className="youtube-source-row" key={source.id}><div><strong>{source.title}</strong><small>{source.channelId}</small></div><button className="control-delete" disabled={busy} onClick={()=>deleteSource(source.id)} title={t.delete}><Trash2 size={15}/></button></div>)}
    </section>
    {error && <p className="account-error">{error}</p>}
  </div>;
}
