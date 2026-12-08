import http from "node:http";
import { timingSafeEqual } from "node:crypto";
import nodemailer from "nodemailer";
const port=Number(process.env.MAILER_PORT||3000),token=process.env.MAILER_TOKEN||"";
const host=process.env.SMTP_HOST||"",smtpPort=Number(process.env.SMTP_PORT||587);
const secure=String(process.env.SMTP_SECURE||"false").toLowerCase()==="true";
const from=process.env.MAIL_FROM||process.env.SMTP_USER||"";
const transport=nodemailer.createTransport({host,port:smtpPort,secure,auth:process.env.SMTP_USER?{user:process.env.SMTP_USER,pass:process.env.SMTP_PASSWORD||""}:undefined,connectionTimeout:10000,greetingTimeout:10000,socketTimeout:20000,tls:{minVersion:"TLSv1.2"}});
function authorized(v){const a=Buffer.from(String(v||"")),b=Buffer.from(token);return Boolean(token&&a.length===b.length&&timingSafeEqual(a,b));}
const server=http.createServer(async(req,res)=>{
 res.setHeader("Content-Type","application/json; charset=utf-8");
 if(req.method==="GET"&&req.url==="/health"){res.writeHead(200);res.end(JSON.stringify({ok:true,smtpConfigured:Boolean(host&&from)}));return;}
 if(req.method!=="POST"||req.url!=="/send"){res.writeHead(404);res.end(JSON.stringify({error:"Not found"}));return;}
 if(!authorized(String(req.headers.authorization||"").replace(/^Bearer\\s+/i,""))){res.writeHead(403);res.end(JSON.stringify({error:"Forbidden"}));return;}
 let raw="";for await(const c of req){raw+=c;if(raw.length>65536){res.writeHead(413);res.end(JSON.stringify({error:"Payload too large"}));return;}}
 try{
  const m=JSON.parse(raw||"{}");
  if(!host||!from)throw Error("SMTP_HOST and MAIL_FROM must be configured");
  if(!/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(String(m.to||"")))throw Error("Invalid recipient");
  if(!String(m.subject||"").trim()||String(m.subject).length>180)throw Error("Invalid subject");
  if(typeof m.text!=="string"||!m.text.trim()||m.text.length>20000)throw Error("Invalid body");
  const result=await transport.sendMail({from,to:m.to,subject:m.subject,text:m.text});
  res.writeHead(200);res.end(JSON.stringify({success:true,messageId:result.messageId}));
 }catch(e){console.error("Email delivery failed:",e.message);res.writeHead(502);res.end(JSON.stringify({error:"Email delivery failed"}));}
});
server.listen(port,"0.0.0.0",()=>console.log("Anime Night mailer listening on "+port));
