import React, { useEffect, useMemo, useState } from "react";
import { Newspaper, ExternalLink, RefreshCw, PenLine, Send, Trash2 } from "lucide-react";
import { apiRequest } from "./communityApi";
import { translateTexts, getUiLanguage, localize } from "./i18n";

export function NewsCenter({ lang = "en", externalNews = [], busy = false, error = "", onRetry }) {
  const t = getUiLanguage(lang);
  const [tab, setTab] = useState("world");
  const [articles, setArticles] = useState([]);
  const [loading, setLoading] = useState(false);
  const [translated, setTranslated] = useState([]);
  const [translateBusy, setTranslateBusy] = useState(false);
  async function loadStaffNews() {
    setLoading(true);
    try {
      const result = await apiRequest("/staff-news");
      setArticles(result.articles || []);
    } catch { setArticles([]); }
    finally { setLoading(false); }
  }
  useEffect(() => { loadStaffNews(); }, []);
  useEffect(() => {
    let cancelled = false;
    async function run() {
      if (!articles.length || lang === "en") { setTranslated(articles); return; }
      setTranslateBusy(true);
      const values = articles.flatMap(a => [a.title, a.summary || "", a.body || ""]);
      const out = await translateTexts(values, lang);
      if (!cancelled) {
        setTranslated(articles.map((a, i) => ({ ...a, displayTitle: out[i*3] || a.title, displaySummary: out[i*3+1] || a.summary, displayBody: out[i*3+2] || a.body })));
        setTranslateBusy(false);
      }
    }
    run();
    return () => { cancelled = true; };
  }, [articles, lang]);
  const shown = tab === "world" ? externalNews : translated;
  return <section className="listing-page news-center">
    <div className="page-title"><div className="eyebrow"><span className="eyebrow-dot"/>ANIME NIGHT · NEWSROOM</div><h1>{t.news}</h1><p>{t.newsHint}</p></div>
    <div className="news-switcher" role="tablist" aria-label={t.news}>
      <button role="tab" aria-selected={tab==="world"} className={tab==="world"?"active":""} onClick={()=>setTab("world")}><Newspaper size={16}/>{t.animeWorldNews}<span>{externalNews.length}</span></button>
      <button role="tab" aria-selected={tab==="staff"} className={tab==="staff"?"active":""} onClick={()=>setTab("staff")}><PenLine size={16}/>{t.staffNews}<span>{articles.length}</span></button>
    </div>
    {tab==="world" ? <>
      {busy ? <div className="loading-state"><div className="loader"/><p>{t.loading}</p></div> : error ? <div className="error-banner">{error}<button onClick={onRetry}>{t.retry}</button></div> : shown.length ? <div className="news-grid">{shown.map((n,i)=><article className="news-card" key={n.mal_id || i}><div className="news-image">{n.animeImage?<img src={n.animeImage} alt=""/>:<div className="poster-placeholder"><Newspaper/></div>}<span>{n.animeTitle}</span></div><div className="news-copy"><small>{n.date ? new Date(n.date).toLocaleDateString(lang==="fa"?"fa-IR":lang==="ja"?"ja-JP":lang==="de"?"de-DE":lang==="fr"?"fr-FR":lang==="es"?"es-ES":lang==="pt"?"pt-BR":lang==="ko"?"ko-KR":lang==="zh"?"zh-CN":"en-US") : ""}</small><h3>{n.displayTitle || n.title}</h3><p>{n.displayExcerpt || n.excerpt || n.displayTitle || n.title}</p><a href={n.url} target="_blank" rel="noreferrer">{t.readMore} <ExternalLink size={14}/></a></div></article>)}</div> : <div className="empty-state"><Newspaper/><p>{t.noNews}</p><button className="ghost-btn" onClick={onRetry}><RefreshCw size={15}/>{t.retry}</button></div>}
    </> : <>
      {(loading || translateBusy) && !shown.length ? <div className="loading-state"><div className="loader"/><p>{t.loading}</p></div> : shown.length ? <div className="staff-news-list">{shown.map(article=><article className="staff-news-card" key={article.id}>{article.coverImageUrl&&<img src={article.coverImageUrl} alt=""/>}<div className="staff-news-content"><small>{new Date(article.publishedAt || article.createdAt).toLocaleDateString(lang==="fa"?"fa-IR":lang==="ja"?"ja-JP":lang==="de"?"de-DE":lang==="fr"?"fr-FR":lang==="es"?"es-ES":lang==="pt"?"pt-BR":lang==="ko"?"ko-KR":lang==="zh"?"zh-CN":"en-US")} · {t.publishedBy} @{article.author}</small><h2>{article.displayTitle || article.title}</h2><p>{article.displaySummary || article.summary}</p><details><summary>{t.readMore}</summary><div className="staff-news-body">{article.displayBody || article.body}</div></details>{article.sourceUrl&&<a href={article.sourceUrl} target="_blank" rel="noreferrer">{t.source} <ExternalLink size={13}/></a>}</div></div></article>)}</div> : <div className="empty-state"><Newspaper/><p>{t.noStaffNews}</p></div>}
    </>}
  </section>;
}

export default NewsCenter;

export function StaffNewsManager({ lang = "en" }) {
  const L = (fa,en) => localize(lang,fa,en);
  const [title,setTitle] = useState("");
  const [summary,setSummary] = useState("");
  const [body,setBody] = useState("");
  const [coverImageUrl,setCoverImageUrl] = useState("");
  const [sourceUrl,setSourceUrl] = useState("");
  const [items,setItems] = useState([]);
  const [busy,setBusy] = useState(false);
  const [message,setMessage] = useState("");
  const [error,setError] = useState("");
  async function load() {
    try { const result = await apiRequest("/staff-news"); setItems(result.articles || []); }
    catch (e) { setError(e.message); }
  }
  useEffect(()=>{load();},[]);
  async function publish(event) {
    event.preventDefault(); setBusy(true); setError(""); setMessage("");
    try {
      await apiRequest("/staff-news",{method:"POST",body:{title,summary,body,coverImageUrl,sourceUrl}});
      setTitle("");setSummary("");setBody("");setCoverImageUrl("");setSourceUrl("");
      setMessage(L("مقاله منتشر شد.","Article published."));await load();
    } catch(e) { setError(e.message || L("انتشار مقاله ناموفق بود.","Could not publish article.")); }
    finally { setBusy(false); }
  }
  async function remove(id) {
    if(!window.confirm(L("این مقاله حذف شود؟","Delete this article?")))return;
    try { await apiRequest("/staff-news/"+encodeURIComponent(id),{method:"DELETE",body:{}});setItems(old=>old.filter(x=>x.id!==id)); }
    catch(e){setError(e.message);}
  }
  return <section className="control-card staff-news-manager">
    <div className="control-card-heading"><h3>{L("اخبار و مقالات تحریریه","Staff & community articles")}</h3><span className="control-muted">{L("انتشار فوری؛ فقط برای اعضای دارای نقش مدیریتی","Published immediately · staff roles only")}</span></div>
    <form className="staff-news-form" onSubmit={publish}>
      <label>{L("عنوان مقاله","Headline")}<input value={title} onChange={e=>setTitle(e.target.value)} maxLength={160} required placeholder={L("عنوان مقاله","Article headline")}/></label>
      <label>{L("خلاصه کوتاه","Short summary")}<textarea value={summary} onChange={e=>setSummary(e.target.value)} maxLength={500} rows={2} placeholder={L("مقدمه کوتاه","A short introduction")}/></label>
      <label>{L("متن مقاله","Article body")}<textarea value={body} onChange={e=>setBody(e.target.value)} maxLength={15000} rows={7} required placeholder={L("متن مقاله را بنویس…","Write the article…")}/></label>
      <label>{L("نشانی تصویر کاور (اختیاری)","Cover image URL (optional)")}<input type="url" value={coverImageUrl} onChange={e=>setCoverImageUrl(e.target.value)} placeholder="https://…"/></label>
      <label>{L("نشانی منبع (اختیاری)","Source URL (optional)")}<input type="url" value={sourceUrl} onChange={e=>setSourceUrl(e.target.value)} placeholder="https://…"/></label>
      <button className="community-primary" disabled={busy || !title.trim() || !body.trim()}><Send size={15}/>{busy?L("در حال انتشار…","Publishing…"):L("انتشار مقاله","Publish article")}</button>
    </form>
    {message&&<p className="control-success">{message}</p>}{error&&<p className="account-error">{error}</p>}
    <div className="control-content-list">{items.map(item=><div className="control-content-item" key={item.id}><div><strong>{item.title}</strong><small>@{item.author} · {new Date(item.publishedAt||item.createdAt).toLocaleString()}</small></div><button className="control-delete" onClick={()=>remove(item.id)} title={L("حذف","Delete")}><Trash2 size={15}/></button></div>)}</div>
  </section>;
}
