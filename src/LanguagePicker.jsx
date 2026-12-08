import React, { useEffect, useRef } from "react";
import { Globe2, Check } from "lucide-react";
import { LANGUAGES, getUiLanguage } from "./i18n";

export default function LanguagePicker({ lang, open, onToggle, onClose, onSelect }) {
  const root = useRef(null);
  const t = getUiLanguage(lang);
  useEffect(() => {
    if (!open) return;
    const outside = event => { if (!root.current?.contains(event.target)) onClose?.(); };
    const key = event => { if (event.key === "Escape") onClose?.(); };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", key);
    return () => { document.removeEventListener("pointerdown", outside); document.removeEventListener("keydown", key); };
  }, [open, onClose]);
  return <div className="language-picker-wrap" ref={root}>
    <button className="language-btn" aria-expanded={open} aria-haspopup="dialog" onClick={onToggle}><Globe2 size={16}/><span>{LANGUAGES.find(x=>x.code===lang)?.flag}</span><span>{t.language}</span></button>
    {open && <div className="language-popover" role="dialog" aria-label={t.languagePickerTitle}>
      <div className="language-popover-head"><div><strong>{t.languagePickerTitle}</strong><p>{t.languagePickerHint}</p></div><button className="language-popover-close" onClick={onClose} aria-label="Close">×</button></div>
      <div className="language-grid">{LANGUAGES.map(item=><button key={item.code} className={"language-option "+(lang===item.code?"selected":"")} onClick={()=>{onSelect(item.code);onClose?.();}} aria-pressed={lang===item.code}>
        <span className="language-flag">{item.flag}</span>
        <span className={"language-chibi chibi-"+item.code} aria-hidden="true"><i className="chibi-hair"/><i className="chibi-face"><b/><b/></i><i className="chibi-body"/></span>
        <span className="language-name"><strong>{item.native}</strong><small>{item.name}</small></span>
        {lang===item.code&&<Check className="language-check" size={15}/>}
      </button>)}</div>
      <div className="language-popover-foot">ANIME NIGHT · {LANGUAGES.length} LANGUAGES</div>
    </div>}
  </div>;
}
