const api=(process.env.ANIME_NIGHT_API||"http://anime-night:8787").replace(/\\/$/,"");
const token=process.env.INTERNAL_API_TOKEN||"",interval=Math.max(5000,Number(process.env.EMAIL_POLL_INTERVAL_MS||15000));
let busy=false;
async function dispatch(){
 if(busy||!token)return;busy=true;
 try{
  const r=await fetch(api+"/api/internal/email/dispatch",{method:"POST",headers:{Authorization:"Bearer "+token,"Content-Type":"application/json"},body:"{}",signal:AbortSignal.timeout(20000)});
  if(r.ok){const d=await r.json();if(d.processed)console.log("Email queue:",d);}else if(r.status!==503)console.error("Email queue HTTP",r.status);
 }catch(e){console.error("Email dispatcher unavailable:",e.message);}finally{busy=false;}
}
console.log("Anime Night email dispatcher started");await dispatch();setInterval(dispatch,interval);
