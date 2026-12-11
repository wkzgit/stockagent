import {
  appendFileSync,
  existsSync,
  mkdirSync,
  renameSync,
  statSync,
  unlinkSync,
} from "node:fs";
import { join } from "node:path";
import { formatMarketDate, formatMarketDateTime } from "./time.ts";

export type ActivityLevel = "INFO" | "WARN" | "ERROR";

function getLogDirectory(): string {
  return process.env.ACTIVITY_LOG_DIR?.trim() || "logs";
}

function getMaxLogBytes(): number {
  const configured = process.env.ACTIVITY_LOG_MAX_BYTES?.trim();
  if (configured) {
    const value = Number(configured);
    if (Number.isInteger(value) && value > 0) return value;
  }
  return 10 * 1024 * 1024;
}

function getMaxArchivedLogs(): number {
  const configured = process.env.ACTIVITY_LOG_MAX_ARCHIVES?.trim();
  if (configured) {
    const value = Number(configured);
    if (Number.isInteger(value) && value >= 0) return value;
  }
  return 5;
}

function rotateLogFile(filePath: string): void {
  if (!existsSync(filePath)) return;

  const maxArchives = getMaxArchivedLogs();
  if (maxArchives === 0) {
    unlinkSync(filePath);
    return;
  }

  for (let index = maxArchives - 1; index >= 1; index--) {
    const source = `${filePath}.${index}`;
    if (existsSync(source)) {
      renameSync(source, `${filePath}.${index + 1}`);
    }
  }
  renameSync(filePath, `${filePath}.1`);
}

function prepareLogFile(filePath: string, lineLength: number): void {
  if (!existsSync(filePath)) return;

  const size = statSync(filePath).size;
  if (size >= getMaxLogBytes() || size + lineLength > getMaxLogBytes()) {
    rotateLogFile(filePath);
  }
}

export function logActivity(
  level: ActivityLevel,
  provider: "NASDAQ" | "YAHOO",
  message: string,
): void {
  const timestamp = formatMarketDateTime(new Date());
  const line = `[${timestamp}] [${level}] [${provider}] ${message}`;

  if (level === "ERROR") console.error(line);
  else console.log(line);

  try {
    const directory = getLogDirectory();
    mkdirSync(directory, { recursive: true });
    const filename = `stock-market-${formatMarketDate(new Date())}.log`;
    const filePath = join(directory, filename);
    prepareLogFile(filePath, Buffer.byteLength(`${line}\n`, "utf8"));
    appendFileSync(filePath, `${line}\n`, "utf8");
  } catch (error) {
    console.error(
      `[${timestamp}] [ERROR] [LOGGER] Could not write activity log: ${
        error instanceof Error ? error.message : String(error)
      }`,
    );
  }
}
