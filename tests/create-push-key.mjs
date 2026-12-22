import { generateKeyPairSync } from "node:crypto";
import { writeFileSync, mkdirSync } from "node:fs";
mkdirSync(".private", { recursive: true });
const { privateKey } = generateKeyPairSync("ec", { namedCurve: "prime256v1" });
writeFileSync(
  ".private/vapid.json",
  JSON.stringify(privateKey.export({ format: "jwk" })),
  { flag: "wx", mode: 0o600 },
);
console.log(
  "Created .private/vapid.json. Keep the file private and reuse the same key for existing subscriptions.",
);
