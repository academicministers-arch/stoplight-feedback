import { bootstrap } from "../src/lib/db/bootstrap";
bootstrap().then(() => { console.log("Database is up to date."); process.exit(0); }).catch((e) => { console.error(e); process.exit(1); });
