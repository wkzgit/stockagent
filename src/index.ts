import { fetchQuotes, getConfiguredSymbols } from "./market.ts";
import { sendReport, getEmailConfig } from "./email.ts";
import { findChanges } from "./report.ts";
import type { MonitorConfig, StockChange } from "./types.ts";

function positiveNumber(name: string, fallback: number): number {
  const value = process.env[name];
  if (!value) return fallback;
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    throw new Error(`${name} must be a positive number`);
  }
  return parsed;
}

function integerInRange(name: string, fallback: number, min: number, max: number): number {
  const value = process.env[name];
  if (!value) return fallback;
  const parsed = Number.parseInt(value, 10);
  if (!Number.isInteger(parsed) || parsed < min || parsed > max) {
    throw new Error(`${name} must be an integer from ${min} to ${max}`);
  }
  return parsed;
}

export function getMonitorConfig(): MonitorConfig {
  return {
    symbols: getConfiguredSymbols(),
    thresholdPercent: positiveNumber("PRICE_CHANGE_THRESHOLD_PERCENT", 30),
    intervalMinutes: positiveNumber("MONITOR_INTERVAL_MINUTES", 5),
    reportHour: integerInRange("REPORT_HOUR", 9, 0, 23),
    reportMinute: integerInRange("REPORT_MINUTE", 0, 0, 59),
    timezone: process.env.REPORT_TIMEZONE?.trim() || "America/Los_Angeles",
  };
}

let latestChanges: StockChange[] = [];

export async function runMonitor(config: MonitorConfig): Promise<StockChange[]> {
  const { quotes, errors } = await fetchQuotes(config.symbols);
  latestChanges = findChanges(quotes, config.thresholdPercent);

  if (latestChanges.length > 0) {
    console.log(`[${new Date().toISOString()}] Alert: ${latestChanges.map((stock) =>
      `${stock.symbol} ${stock.changePercent >= 0 ? "+" : ""}${stock.changePercent.toFixed(2)}%`
    ).join(", ")}`);
  } else {
    console.log(`[${new Date().toISOString()}] No stocks exceeded ${config.thresholdPercent}%`);
  }

  if (errors.length > 0) {
    console.error(`Quote errors: ${errors.join("; ")}`);
  }
  return latestChanges;
}

function getZonedParts(date: Date, timezone: string): { hour: number; minute: number; date: string } {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(date);
  const values = new Map(parts.map((part) => [part.type, part.value]));
  const hourValue = values.get("hour") === "24" ? "0" : values.get("hour") ?? "0";
  return {
    hour: Number.parseInt(hourValue, 10),
    minute: Number.parseInt(values.get("minute") ?? "0", 10),
    date: `${values.get("year")}-${values.get("month")}-${values.get("day")}`,
  };
}

export function start(config: MonitorConfig): void {
  getEmailConfig();
  let lastReportDate: string | undefined;
  let monitorRunning = false;
  let reportRunning = false;

  const monitor = async () => {
    if (monitorRunning) return;
    monitorRunning = true;
    try {
      await runMonitor(config);
    } catch (error) {
      console.error("Monitor poll failed:", error);
    } finally {
      monitorRunning = false;
    }
  };

  const scheduler = async () => {
    if (reportRunning) return;
    const now = new Date();
    const parts = getZonedParts(now, config.timezone);
    if (
      parts.hour === config.reportHour
      && parts.minute === config.reportMinute
      && lastReportDate !== parts.date
    ) {
      reportRunning = true;
      lastReportDate = parts.date;
      try {
        await sendReport(latestChanges, config.thresholdPercent, now);
        console.log(`[${now.toISOString()}] Daily report sent`);
      } catch (error) {
        console.error("Daily report failed:", error);
      } finally {
        reportRunning = false;
      }
    }
  };

  void monitor();
  setInterval(monitor, config.intervalMinutes * 60_000);
  setInterval(scheduler, 30_000);

  console.log(
    `Monitoring ${config.symbols.length} stocks every ${config.intervalMinutes} minute(s); `
    + `daily report at ${config.reportHour}:${String(config.reportMinute).padStart(2, "0")} `
    + `(${config.timezone})`,
  );
}

const isEntryPoint = process.argv[1]?.endsWith("/src/index.ts")
  || process.argv[1]?.endsWith("\\src\\index.ts");

if (isEntryPoint) {
  try {
    start(getMonitorConfig());
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  }
}
