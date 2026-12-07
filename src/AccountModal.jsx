import React, { useState } from "react";
import { X, UserRound, Mail, LockKeyhole, LogIn, UserPlus, LogOut } from "lucide-react";
import { loginAccount, logoutAccount, migrateLegacyCommunity, registerAccount } from "./communityApi";

export default function AccountModal({ lang = "en", account, onClose, onAuthChange }) {
  const fa = lang === "fa";
  const [mode, setMode] = useState("login");
  const [email, setEmail] = useState("");
  const [username, setUsername] = useState("");
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    if (mode === "register" && password !== confirmPassword) {
      setError(fa ? "تکرار رمز عبور مطابقت ندارد." : "Passwords do not match.");
      return;
    }
    setBusy(true); setError(""); setNotice("");
    try {
      const user = mode === "register"
        ? await registerAccount({ email, username, password })
        : await loginAccount({ identifier, password });
      onAuthChange(user);
      try {
        const favorites = JSON.parse(localStorage.getItem("av-favorites") || "[]");
        await migrateLegacyCommunity(user.username, favorites);
      } catch (migrationError) {
        console.warn("Legacy data migration will need another attempt.", migrationError);
      }
      setNotice(fa ? "ورود به حساب با موفقیت انجام شد." : "You are signed in.");
      setTimeout(() => onClose(), 350);
    } catch (e) {
      setError(e.message || (fa ? "عملیات ناموفق بود." : "Something went wrong."));
    } finally { setBusy(false); }
  }

  async function signOut() {
    setBusy(true); setError("");
    try {
      await logoutAccount();
      onAuthChange(null);
      onClose();
    } catch (e) {
      setError(e.message || "Could not sign out.");
    } finally { setBusy(false); }
  }

  return <div className="account-backdrop" onMouseDown={e => { if (e.target === e.currentTarget) onClose(); }}>
    <section className="account-modal" role="dialog" aria-modal="true" aria-labelledby="account-title">
      <button className="account-close" onClick={onClose} aria-label={fa ? "بستن" : "Close"}><X size={19}/></button>
      {account ? <>
        <div className="account-emblem"><UserRound size={27}/></div>
        <div className="account-heading"><span>ANIME NIGHT</span><h2 id="account-title">{fa ? "حساب کاربری" : "Your account"}</h2><p>{fa ? "به انجمن Anime Night خوش آمدی." : "Your Anime Night identity and community account."}</p></div>
        <div className="account-profile">
          <div className="account-profile-avatar">{account.username?.slice(0,1)?.toUpperCase() || "A"}</div>
          <div><strong>{account.username}</strong><span>{account.email}</span></div>
        </div>
        <button className="account-submit account-logout" onClick={signOut} disabled={busy}><LogOut size={17}/>{busy ? (fa ? "لطفاً صبر کن..." : "Please wait…") : (fa ? "خروج از حساب" : "Sign out")}</button>
      </> : <>
        <div className="account-emblem"><UserRound size={27}/></div>
        <div className="account-heading"><span>ANIME NIGHT</span><h2 id="account-title">{mode === "register" ? (fa ? "ساخت حساب کاربری" : "Create your account") : (fa ? "ورود به حساب" : "Welcome back")}</h2><p>{mode === "register" ? (fa ? "حساب بساز و اطلاعاتت را بین دستگاه‌ها نگه دار." : "Create an account to keep your profile and activity across devices.") : (fa ? "برای ادامه وارد حساب خودت شو." : "Sign in to continue to your Anime Night account.")}</p></div>
        <div className="account-tabs">
          <button type="button" className={mode === "login" ? "active" : ""} onClick={() => {setMode("login");setError("");}}><LogIn size={15}/>{fa ? "ورود" : "Sign in"}</button>
          <button type="button" className={mode === "register" ? "active" : ""} onClick={() => {setMode("register");setError("");}}><UserPlus size={15}/>{fa ? "ثبت‌نام" : "Register"}</button>
        </div>
        <form className="account-form" onSubmit={submit}>
          {mode === "register" ? <>
            <label><span><Mail size={15}/>{fa ? "ایمیل" : "Email"}</span><input type="email" autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@example.com" maxLength={254} required/></label>
            <label><span><UserRound size={15}/>{fa ? "نام کاربری" : "Username"}</span><input value={username} onChange={e=>setUsername(e.target.value)} autoComplete="username" placeholder={fa ? "۳ تا ۲۴ حرف انگلیسی، عدد یا _" : "3–24 letters, numbers or _"} minLength={3} maxLength={24} pattern="[A-Za-z0-9_]+" required/></label>
          </> : <label><span><Mail size={15}/>{fa ? "ایمیل یا نام کاربری" : "Email or username"}</span><input value={identifier} onChange={e=>setIdentifier(e.target.value)} autoComplete="username" required/></label>}
          <label><span><LockKeyhole size={15}/>{fa ? "رمز عبور" : "Password"}</span><input type="password" value={password} onChange={e=>setPassword(e.target.value)} autoComplete={mode === "register" ? "new-password" : "current-password"} minLength={mode === "register" ? 10 : 1} maxLength={128} required/></label>
          {mode === "register" && <label><span><LockKeyhole size={15}/>{fa ? "تکرار رمز عبور" : "Confirm password"}</span><input type="password" value={confirmPassword} onChange={e=>setConfirmPassword(e.target.value)} autoComplete="new-password" minLength={10} maxLength={128} required/></label>}
          {error && <div className="account-error" role="alert">{error}</div>}
          {notice && <div className="account-notice">{notice}</div>}
          <button className="account-submit" type="submit" disabled={busy}>{busy ? (fa ? "در حال انجام..." : "Please wait…") : mode === "register" ? (fa ? "ساخت حساب" : "Create account") : (fa ? "ورود" : "Sign in")} <LogIn size={16}/></button>
        </form>
        <p className="account-footnote">{fa ? "رمز عبور به‌صورت هش‌شده ذخیره می‌شود. ایمیل فعلاً برای تأیید مالکیت بررسی نمی‌شود." : "Passwords are stored as secure hashes. Email ownership verification is not enabled yet."}</p>
      </>}
      {error && account && <div className="account-error" role="alert">{error}</div>}
    </section>
  </div>;
}
