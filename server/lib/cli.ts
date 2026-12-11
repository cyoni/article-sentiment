import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

export function runIfMain(moduleUrl: string, run: () => Promise<void>) {
  if (!process.argv[1] || resolve(process.argv[1]) !== fileURLToPath(moduleUrl)) return;
  run().catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
}
