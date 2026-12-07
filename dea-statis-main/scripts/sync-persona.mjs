/* Menulis ulang prompt/system-prompt.txt dari worker/persona.js (satu sumber persona). Jalankan: node scripts/sync-persona.mjs */
import { writeFileSync } from "node:fs";
import { NGOBROL_PERSONA } from "../worker/persona.js";
writeFileSync(new URL("../prompt/system-prompt.txt", import.meta.url), NGOBROL_PERSONA + "\n");
console.log("prompt/system-prompt.txt diperbarui (" + NGOBROL_PERSONA.length + " huruf)");
