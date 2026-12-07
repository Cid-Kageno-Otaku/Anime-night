import React, { useEffect, useState } from "react";
import { mediaApi, getAuthToken } from "./communityApi";
import { Youtube, RefreshCw, UploadCloud, Image as ImageIcon, Clock3, CheckCircle2, XCircle, Trash2, Plus, ExternalLink, ShieldCheck } from "lucide-react";

const words = {
  en: {
    feed:"Anime video feed", feedSub:"Fresh anime videos, automatically sorted into Shorts and Online Feed.", shorts:"YouTube Shorts", online:"Online Feed", refresh:"Refresh", noSources:"No YouTube channels have been added yet. An Admin can add channel IDs in the Admin Panel.", noVideos:"No recent videos found for the configured channels.", creators:"Community creations", creatorsSub:"Fan art, drawings, edits and original videos shared by the community.", gallery:"Community gallery", mine:"My submissions", submit:"Submit your work", title:"Title", description:"Description", category:"Category", file:"Image or video file", send:"Send for review", login:"Sign in to submit your work.", pending:"Pending Super Admin approval", approved:"Published", rejected:"Not approved", emptyMine:"You have not submitted any work yet.", emptyGallery:"No approved creations have been published yet.", uploadNote:"Files up to 50 MB. JPG, PNG, WebP, GIF, MP4, WebM and MOV. Nothing is published until the Super Admin approves it.", edit:"Anime edit", fanart:"Fan art", drawing:"Drawing", video:"Original video", other:"Other", success:"Your work was submitted and is waiting for Super Admin approval.", adminQueue:"Pending creator submissions", sources:"YouTube feed sources", channelId:"YouTube channel ID or /channel/ URL (UC…)", channelTitle:"Channel name", addSource:"Add channel", noPending:"No submissions waiting for review.", approve:"Approve & publish", reject:"Reject", delete:"Delete", author:"By", reason:"Optional rejection note", error:"Could not load data."
  },
  fa: {
    feed:"فید ویدئوهای انیمه", feedSub:"ویدئوهای تازه انیمه که به‌صورت خودکار به شورتز و فید آنلاین دسته‌بندی می‌شوند.", shorts:"یوتیوب شورتز", online:"فید آنلاین", refresh:"به‌روزرسانی", noSources:"هنوز کانال یوتیوبی اضافه نشده است. مدیر می‌تواند شناسه کانال‌ها را از پنل مدیریت اضافه کند.", noVideos:"ویدئوی تازه‌ای از کانال‌های ثبت‌شده پیدا نشد.", creators:"آثار کاربران", creatorsSub:"فن‌آرت، نقاشی، ادیت و ویدئوهای ساخته‌شده توسط اعضای انجمن.", gallery:"گالری انجمن", mine:"ارسالی‌های من", submit:"ارسال اثر", title:"عنوان", description:"توضیحات", category:"دسته‌بندی", file:"فایل تصویر یا ویدئو", send:"ارسال برای بررسی", login:"برای ارسال اثر ابتدا وارد حساب شو.", pending:"در انتظار تأیید مدیر ارشد", approved:"منتشرشده", rejected:"تأییدنشده", emptyMine:"هنوز اثری ارسال نکرده‌ای.", emptyGallery:"هنوز اثری برای نمایش عمومی تأیید نشده است.", uploadNote:"حداکثر حجم ۵۰ مگابایت. فرمت‌های JPG، PNG، WebP، GIF، MP4، WebM و MOV. تا زمان تأیید مدیر ارشد هیچ اثری منتشر نمی‌شود.", edit:"ادیت انیمه", fanart:"فن‌آرت", drawing:"نقاشی", video:"ویدئوی ساخته‌شده", other:"سایر", success:"اثر ارسال شد و در صف تأیید مدیر ارشد قرار گرفت.", adminQueue:"ارسالی‌های در انتظار بررسی", sources:"منابع فید یوتیوب", channelId:"شناسه یا لینک کانال یوتیوب (UC…)", channelTitle:"نام کانال", addSource:"افزودن کانال", noPending:"ارسالی در انتظار بررسی وجود ندارد.", approve:"تأیید و انتشار", reject:"رد کردن", delete:"حذف", author:"ارسال‌کننده", reason:"دلیل رد (اختیاری)", error:"دریافت اطلاعات ناموفق بود."
  }
};
const formatSize = bytes => bytes < 1024 * 1024 ? Math.max(1, Math.round(bytes / 1024)) + " KB" : (bytes / (1024 * 1024)).toFixed(1) + " MB";

export function VideoFeed({ lang = "en" }) {
  const fa = lang === "fa", t = words[fa ? "fa" : "en"];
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
    {busy && !videos.length && !shorts.length ? <div className="community-empty">{fa ? "در حال دریافت ویدئوها…" : "Loading videos…"}</div> : visible.length ? <div className={"youtube-feed-grid " + (tab==="shorts"?"shorts-feed":"online-feed")}>{visible.map(video=><article className="youtube-feed-card" key={video.id}>
      <div className="youtube-embed-wrap"><iframe src={video.embedUrl + "?modestbranding=1&rel=0"} title={video.title || "Anime video"} loading="lazy" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" referrerPolicy="strict-origin-when-cross-origin" allowFullScreen/></div>
      <div className="youtube-feed-copy"><strong>{video.title}</strong><span>{video.channel} · {video.publishedAt ? new Date(video.publishedAt).toLocaleDateString(fa ? "fa-IR" : "en-US") : ""}</span><a href={video.watchUrl} target="_blank" rel="noreferrer">{fa ? "تماشا در یوتیوب" : "Watch on YouTube"} <ExternalLink size={12}/></a></div>
    </article>)}</div> : <div className="community-empty wide"><Youtube size={30}/><p>{sourceCount ? (tab==="shorts" ? (fa ? "هنوز شورت قابل تشخیصی پیدا نشد." : "No Shorts could be identified yet.") : t.noVideos) : t.noSources}</p></div>}
    {error && <p className="account-error">{error}</p>}
  </section>;
}

export function CreationsGallery({ account, lang = "en", onOpenAccount }) {
  const fa = lang === "fa", t = words[fa ? "fa" : "en"];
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
    if (!file) { setError(fa ? "ابتدا یک فایل انتخاب کن." : "Choose a file first."); return; }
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
      {!account ? <div className="community-empty"><p>{t.login}</p><button type="button" className="community-primary" onClick={onOpenAccount}>{fa?"ورود / ثبت‌نام":"Sign in / Register"}</button></div> : <>
        <label>{t.title}<input value={title} onChange={e=>setTitle(e.target.value)} maxLength={90} required/></label>
        <label>{t.description}<textarea value={description} onChange={e=>setDescription(e.target.value)} maxLength={500} rows={3}/></label>
        <label>{t.category}<select value={category} onChange={e=>setCategory(e.target.value)}><option value="edit">{t.edit}</option><option value="fanart">{t.fanart}</option><option value="drawing">{t.drawing}</option><option value="video">{t.video}</option><option value="other">{t.other}</option></select></label>
        <label>{t.file}<input id="creation-file-picker" type="file" accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm,video/quicktime" onChange={e=>setFile(e.target.files?.[0] || null)} required/></label>
        {file && <div className="creation-selected-file"><span>{file.name}</span><small>{formatSize(file.size)}</small></div>}
        <p className="creation-upload-note"><ShieldCheck size={15}/>{t.uploadNote}</p>
        <button className="community-primary" type="submit" disabled={busy || !title.trim() || !file}><UploadCloud size={16}/>{busy ? (fa?"در حال ارسال…":"Uploading…") : t.send}</button>
      </>}
    </form> : <div className="creation-gallery">
      {busy && !visible.length ? <div className="community-empty">{fa?"در حال بارگذاری…":"Loading…"}</div> : visible.length ? <div className="creation-grid">{visible.map(item=><article className="creation-card" key={item.id}>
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
  const fa = lang === "fa", t = words[fa ? "fa" : "en"];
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
      </article>)}</div> : <p className="control-muted">{busy ? (fa?"در حال بارگذاری…":"Loading…") : t.noPending}</p>}
    </section>
    <section className="control-card"><h3>{t.sources}</h3>
      <form className="youtube-source-form" onSubmit={addSource}><input placeholder={t.channelId} value={channelId} onChange={e=>setChannelId(e.target.value)} required/><input placeholder={t.channelTitle} value={channelTitle} onChange={e=>setChannelTitle(e.target.value)} maxLength={80} required/><button className="community-primary" disabled={busy}><Plus size={14}/>{t.addSource}</button></form>
      {sources.map(source=><div className="youtube-source-row" key={source.id}><div><strong>{source.title}</strong><small>{source.channelId}</small></div><button className="control-delete" disabled={busy} onClick={()=>deleteSource(source.id)} title={t.delete}><Trash2 size={15}/></button></div>)}
    </section>
    {error && <p className="account-error">{error}</p>}
  </div>;
}
