import { fetchQuotes, getConfiguredSymbols } from "./market.ts";
import { getEmailConfig, sendReport } from "./email.ts";
import { findChanges } from "./report.ts";
import { getMonitorConfig } from "./index.ts";

async function sendCurrentReport(): Promise<void> {
  const config = await getMonitorConfig();
  getEmailConfig();
  const thresholdPercent = config.marketHoursThresholdPercent;
  const { quotes, errors } = await fetchQuotes(await getConfiguredSymbols());
  if (errors.length > 0) {
    console.error(`Quote errors: ${errors.join("; ")}`);
  }

  const changes = findChanges(quotes, thresholdPercent);
  if (changes.length === 0) {
    console.log("No qualifying changes; report was not sent.");
    return;
  }
  await sendReport(changes, thresholdPercent);
  console.log(`Report sent with ${changes.length} stock(s)/ETF(s).`);
}

await sendCurrentReport();
