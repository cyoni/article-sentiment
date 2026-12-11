import { errorMessage } from "../lib/errors.ts";
import { main as runSearch } from "./news-search.ts";
import { main as runVerify } from "./verification/news-verify.ts";
import { main as runSentiment } from "./sentiment/news-sentiment.ts";
import { main as runAlerts } from "./news-alerts.ts";

async function runStep(name: string, job: () => Promise<unknown>) {
  const startedAt = Date.now();
  console.log(`[pipeline] ${new Date().toISOString()} START ${name}`);
  try {
    await job();
    console.log(
      `[pipeline] ${new Date().toISOString()} DONE ${name} (${Date.now() - startedAt} ms)`,
    );
  } catch (error) {
    console.error(
      `[pipeline] ${new Date().toISOString()} FAILED ${name} (${Date.now() - startedAt} ms): ${errorMessage(error)}`,
    );
    throw error;
  }
}

export async function main() {
  const startedAt = Date.now();
  console.log(
    `[pipeline] ${new Date().toISOString()} START full news pipeline`,
  );
  await runStep("news search", runSearch);
  await runStep("news verification", runVerify);
  await runStep("sentiment classification", runSentiment);
  await runStep("daily alerts", runAlerts);
  console.log(
    `[pipeline] ${new Date().toISOString()} DONE full news pipeline (${Date.now() - startedAt} ms)`,
  );
}

main().catch((error) => {
  console.error(`News pipeline stopped: ${errorMessage(error)}`);
  process.exitCode = 1;
});
