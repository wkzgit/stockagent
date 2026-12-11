import { fetchQuotes, getConfiguredSymbols } from "./market.ts";
import { sendReport, getEmailConfig } from "./email.ts";
import { findChanges } from "./report.ts";
import type { MonitorConfig, StockChange } from "./types.ts";
import { formatMarketDateTime } from "./time.ts";

function positiveNumber(name: string, fallback: number): number {
  const value = process.env[name];
  if (!value) return fallback;
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    throw new Error(`${name} must be a positive number`);
  }
  return parsed;
}

export async function getMonitorConfig(): Promise<MonitorConfig> {
  return {
    symbols: await getConfiguredSymbols(),
    marketHoursThresholdPercent: positiveNumber("MARKET_HOURS_THRESHOLD_PERCENT", 10),
    intervalMinutes: positiveNumber("MONITOR_INTERVAL_MINUTES", 15),
  };
}

let latestChanges: StockChange[] = [];

export function isUSMarketHours(date: Date): boolean {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/New_York",
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(date);
  const values = new Map(parts.map((part) => [part.type, part.value]));
  const weekday = values.get("weekday");
  if (weekday === "Sat" || weekday === "Sun") return false;

  const hourValue = values.get("hour") === "24" ? "0" : values.get("hour") ?? "0";
  const hour = Number.parseInt(hourValue, 10);
  const minute = Number.parseInt(values.get("minute") ?? "0", 10);
  const minutesSinceMidnight = hour * 60 + minute;
  return minutesSinceMidnight >= 9 * 60 + 30 && minutesSinceMidnight < 16 * 60;
}

export async function runMonitor(config: MonitorConfig): Promise<StockChange[]> {
  if (!isUSMarketHours(new Date())) {
    return latestChanges;
  }
  const { quotes, errors } = await fetchQuotes(config.symbols);
  const thresholdPercent = config.marketHoursThresholdPercent;
  latestChanges = findChanges(quotes, thresholdPercent);

  if (latestChanges.length > 0) {
    console.log(`[${formatMarketDateTime(new Date())}] Alert: ${latestChanges.map((stock) =>
      `${stock.symbol} ${stock.changePercent >= 0 ? "+" : ""}${stock.changePercent.toFixed(2)}%`
    ).join(", ")}`);
  } else {
    console.log(`[${formatMarketDateTime(new Date())}] No stocks exceeded ${thresholdPercent}%`);
  }

  if (errors.length > 0) {
    console.error(`Quote errors: ${errors.join("; ")}`);
  }
  return latestChanges;
}

export function getTriggeredChanges(
  changes: StockChange[],
  previouslyAlerted: Map<string, StockChange>,
): StockChange[] {
  return changes.filter((change) => {
    const previous = previouslyAlerted.get(change.symbol);
    return !previous || previous.direction !== change.direction;
  });
}

export function updateAlertedChanges(
  previouslyAlerted: Map<string, StockChange>,
  changes: StockChange[],
): void {
  previouslyAlerted.clear();
  for (const change of changes) {
    previouslyAlerted.set(change.symbol, change);
  }
}

export function start(config: MonitorConfig): void {
  getEmailConfig();
  let monitorRunning = false;
  const previouslyAlerted = new Map<string, StockChange>();

  const monitor = async () => {
    if (monitorRunning) return;
    monitorRunning = true;
    try {
      if (!isUSMarketHours(new Date())) {
        previouslyAlerted.clear();
        latestChanges = [];
        return;
      }
      const changes = await runMonitor(config);
      const triggered = getTriggeredChanges(changes, previouslyAlerted);
      updateAlertedChanges(previouslyAlerted, changes);

      if (triggered.length > 0) {
        await sendReport(triggered, config.marketHoursThresholdPercent);
        console.log(
          `[${formatMarketDateTime(new Date())}] Alert report sent: `
          + triggered.map((stock) => `${stock.symbol} ${stock.changePercent >= 0 ? "+" : ""}${stock.changePercent.toFixed(2)}%`).join(", "),
        );
      }
    } catch (error) {
      console.error("Monitor poll failed:", error);
    } finally {
      monitorRunning = false;
    }
  };
  void monitor();
  setInterval(monitor, config.intervalMinutes * 60_000);

  console.log(
    `Monitoring ${config.symbols.length} stocks/ETFs every ${config.intervalMinutes} minute(s); `
    + `${config.marketHoursThresholdPercent}% during US market hours; `
    + "sending PDF alerts only when qualifying changes occur",
  );
}

const isEntryPoint = process.argv[1]?.endsWith("/src/index.ts")
  || process.argv[1]?.endsWith("\\src\\index.ts");

if (isEntryPoint) {
  void (async () => {
    try {
      start(await getMonitorConfig());
    } catch (error) {
      console.error(error instanceof Error ? error.message : error);
      process.exitCode = 1;
    }
  })();
}
