import http from "node:http";
import {DatabaseSync} from "node:sqlite";
import {mkdir,readFile,stat,chown} from "node:fs/promises";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {Readable} from "node:stream";
import worker from "../worker.js";

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),"..");
const dist=path.join(root,"dist");
const dbPath=process.env.DB_PATH||"/data/anime-night.sqlite";
await mkdir(path.dirname(dbPath),{recursive:true});
// Keep upgrades compatible with older root-owned Docker volumes, then run the app as the unprivileged node user.
if (process.getuid?.() === 0) {
  for (const target of [path.dirname(dbPath), dbPath, dbPath+"-wal", dbPath+"-shm"]) {
    try { await chown(target, 1000, 1000); } catch (error) { if (error.code !== "ENOENT") throw error; }
  }
  process.setgid(1000);
  process.setuid(1000);
}
const sqlite=new DatabaseSync(dbPath);
sqlite.exec("PRAGMA journal_mode=WAL; PRAGMA synchronous=NORMAL; PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000;");

class D1Statement {
  constructor(statement,values=[]){this.statement=statement;this.values=values;}
  bind(...values){return new D1Statement(this.statement,values);}
  async first(column){const row=this.statement.get(...this.values)||null;return column&&row?row[column]:row;}
  async all(){return {success:true,results:this.statement.all(...this.values),meta:{}};}
  async run(){const result=this.statement.run(...this.values);return {success:true,meta:{changes:Number(result.changes||0),last_row_id:Number(result.lastInsertRowid||0)}};}
}
const DB={prepare(sql){return new D1Statement(sqlite.prepare(sql));}};

const mime={
  ".html":"text/html; charset=utf-8",".js":"text/javascript; charset=utf-8",".mjs":"text/javascript; charset=utf-8",
  ".css":"text/css; charset=utf-8",".json":"application/json; charset=utf-8",".svg":"image/svg+xml",
  ".png":"image/png",".jpg":"image/jpeg",".jpeg":"image/jpeg",".webp":"image/webp",".gif":"image/gif",
  ".ico":"image/x-icon",".woff":"font/woff",".woff2":"font/woff2",".ttf":"font/ttf",".txt":"text/plain; charset=utf-8"
};
async function serveAssets(request){
  if(!["GET","HEAD"].includes(request.method))return new Response("Not found",{status:404});
  let pathname;
  try{pathname=decodeURIComponent(new URL(request.url).pathname);}catch{return new Response("Bad path",{status:400});}
  const candidate=path.resolve(dist,"."+pathname);
  if(candidate!==dist&&!candidate.startsWith(dist+path.sep))return new Response("Not found",{status:404});
  let file=candidate;
  try{const info=await stat(file);if(info.isDirectory())file=path.join(file,"index.html");}
  catch{
    if(path.extname(pathname))return new Response("Not found",{status:404});
    file=path.join(dist,"index.html");
  }
  let bytes;
  try{bytes=await readFile(file);}catch{return new Response("Not found",{status:404});}
  const headers=new Headers({
    "Content-Type":mime[path.extname(file).toLowerCase()]||"application/octet-stream",
    "X-Content-Type-Options":"nosniff",
    "Referrer-Policy":"strict-origin-when-cross-origin"
  });
  headers.set("Cache-Control",path.basename(file)==="index.html"?"no-cache":"public, max-age=31536000, immutable");
  return new Response(request.method==="HEAD"?null:bytes,{status:200,headers});
}

const env={
  DB,
  STORAGE_ENDPOINT:process.env.STORAGE_ENDPOINT||"http://minio:9000",
  STORAGE_ACCESS_KEY:process.env.STORAGE_ACCESS_KEY||process.env.MINIO_ROOT_USER||"",
  STORAGE_SECRET_KEY:process.env.STORAGE_SECRET_KEY||process.env.MINIO_ROOT_PASSWORD||"",
  STORAGE_BUCKET:process.env.STORAGE_BUCKET||"anime-night-media",
  STORAGE_REGION:process.env.STORAGE_REGION||"us-east-1",
  MAILER_URL:process.env.MAILER_URL||"http://mailer:3000",
  MAILER_TOKEN:process.env.MAILER_TOKEN||"",
  INTERNAL_API_TOKEN:process.env.INTERNAL_API_TOKEN||"",
  GOOGLE_TRANSLATE_API_KEY:process.env.GOOGLE_TRANSLATE_API_KEY||"",
  DEEPL_API_KEY:process.env.DEEPL_API_KEY||"",
  DEEPL_API_URL:process.env.DEEPL_API_URL||"https://api-free.deepl.com/v2/translate",
  ASSETS:{fetch:serveAssets}
};

function requestHeaders(input){
  const headers=new Headers();
  for(const [key,value] of Object.entries(input||{})){
    if(Array.isArray(value))headers.set(key,value.join(", "));
    else if(value!==undefined)headers.set(key,String(value));
  }
  return headers;
}
const server=http.createServer(async(req,res)=>{
  try{
    const headers=requestHeaders(req.headers);
    const proto=headers.get("x-forwarded-proto")?.split(",")[0]||"http";
    const host=headers.get("x-forwarded-host")||headers.get("host")||"localhost";
    const url=new URL(req.url||"/",proto+"://"+host);
    const init={method:req.method||"GET",headers};
    if(!["GET","HEAD"].includes(init.method)){init.body=req;init.duplex="half";}
    const request=new Request(url,init);
    const response=await worker.fetch(request,env);
    res.writeHead(response.status,Object.fromEntries(response.headers.entries()));
    if(!response.body||init.method==="HEAD"){res.end();return;}
    Readable.fromWeb(response.body).pipe(res);
  }catch(error){
    console.error("Anime Night server error:",error);
    if(!res.headersSent){res.writeHead(500,{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store"});res.end(JSON.stringify({success:false,error:"Internal server error"}));}
    else res.destroy(error);
  }
});
const port=Number(process.env.PORT||8787);
server.listen(port,"0.0.0.0",()=>console.log("Anime Night standalone Node server listening on "+port));
function shutdown(){server.close(()=>{try{sqlite.close();}finally{process.exit(0);}});}
process.on("SIGTERM",shutdown);
process.on("SIGINT",shutdown);
