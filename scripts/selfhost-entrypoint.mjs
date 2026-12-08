import {writeFile} from "node:fs/promises";
const values={STORAGE_ENDPOINT:process.env.STORAGE_ENDPOINT||"http://minio:9000",STORAGE_ACCESS_KEY:process.env.MINIO_ROOT_USER||"",STORAGE_SECRET_KEY:process.env.MINIO_ROOT_PASSWORD||"",STORAGE_BUCKET:process.env.STORAGE_BUCKET||"anime-night-media",STORAGE_REGION:process.env.STORAGE_REGION||"us-east-1",MAILER_URL:process.env.MAILER_URL||"http://mailer:3000",MAILER_TOKEN:process.env.MAILER_TOKEN||"",INTERNAL_API_TOKEN:process.env.INTERNAL_API_TOKEN||"",GOOGLE_TRANSLATE_API_KEY:process.env.GOOGLE_TRANSLATE_API_KEY||"",DEEPL_API_KEY:process.env.DEEPL_API_KEY||"",DEEPL_API_URL:process.env.DEEPL_API_URL||"https://api-free.deepl.com/v2/translate"};
await writeFile("/app/.dev.vars",Object.entries(values).map(([k,v])=>k+"="+JSON.stringify(v)).join("\n")+"\n",{mode:0o600});
const {spawn}=await import("node:child_process");
const child=spawn("npm",["run","selfhost"],{stdio:"inherit",env:process.env});
child.on("exit",code=>process.exit(code??1));
