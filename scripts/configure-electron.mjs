import { writeFile } from "node:fs/promises";

const value = (process.env.PUBLIC_APP_URL || "").trim().replace(/\/$/, "");

if (!/^https:\/\/[\w.-]+(?::\d+)?(?:\/[^\s]*)?$/.test(value)) {
  console.error(
    "Error: define PUBLIC_APP_URL con la dirección HTTPS real de la web desplegada antes de empaquetar Electron.",
  );
  process.exit(1);
}

await writeFile(
  new URL("../electron/config.json", import.meta.url),
  JSON.stringify({ appUrl: value }, null, 2) + "\n",
);

console.log(`Electron abrirá: ${value}`);
