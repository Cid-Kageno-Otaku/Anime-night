import {readFile} from "node:fs/promises";
import {DatabaseSync} from "node:sqlite";

const sqlPath="/migration/anime-night-d1.sql";
const dbPath=process.env.DB_PATH||"/data/anime-night.sqlite";
const sql=await readFile(sqlPath,"utf8");
const db=new DatabaseSync(dbPath);
try {
  db.exec("PRAGMA foreign_keys=OFF;");
  db.exec(sql);
  db.exec("PRAGMA foreign_keys=ON;");
  console.log("Imported Cloudflare D1 SQLite export into standalone SQLite:",dbPath);
} finally {
  db.close();
}
