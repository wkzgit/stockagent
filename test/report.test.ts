import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createHtmlReport, createPdfReport, findChanges } from "../src/report.ts";
import { getTriggeredChanges, isUSMarketHours, updateAlertedChanges } from "../src/index.ts";
import { fetchDynamicMarketSymbols, fetchYahooQuote } from "../src/market.ts";
import { formatMarketDate, formatMarketDateTime } from "../src/time.ts";
import { logActivity } from "../src/logger.ts";
import type { StockQuote } from "../src/types.ts";

const quote = (symbol: string, price: number, previousClose: number): StockQuote => ({
  symbol,
  name: `${symbol} Corp`,
  securityType: symbol === "SPY" || symbol === "QQQ" ? "ETF" : "STOCK",
  price,
  previousClose,
  changePercent: ((price - previousClose) / previousClose) * 100,
  currency: "USD",
  marketState: "REGULAR",
  timestamp: new Date("2026-01-01T12:00:00Z"),
});

test("findChanges includes moves at or above the threshold", () => {
  const changes = findChanges([
    quote("UP", 130, 100),
    quote("DOWN", 60, 100),
    quote("SMALL", 129, 100),
  ], 30);

  assert.deepEqual(changes.map((item) => item.symbol), ["UP", "DOWN"]);
  assert.equal(changes[0]?.direction, "up");
  assert.equal(changes[1]?.direction, "down");
});

test("createPdfReport generates a PDF document", async () => {
  const pdf = await createPdfReport([
    findChanges([quote("ABC", 140, 100)], 30)[0]!,
  ], 30, new Date("2026-01-01T12:00:00Z"));

  assert.equal(pdf.subarray(0, 4).toString("ascii"), "%PDF");
  assert.ok(pdf.length > 500);
});

test("Yahoo quote retries a 429 response", async () => {
  const previousFetch = globalThis.fetch;
  let attempts = 0;
  globalThis.fetch = (async () => {
    attempts++;
    if (attempts === 1) {
      return new Response("rate limited", { status: 429, headers: { "Retry-After": "0" } });
    }
    return new Response(JSON.stringify({
      chart: {
        result: [{
          meta: {
            regularMarketPrice: 101,
            chartPreviousClose: 100,
            longName: "Retry Test",
            currency: "USD",
            marketState: "REGULAR",
            quoteType: "EQUITY",
          },
          timestamp: [1, 2],
          indicators: { quote: [{ close: [100, 101] }] },
        }],
      },
    }), { status: 200 });
  }) as typeof fetch;
  process.env.YAHOO_QUOTE_RETRY_DELAY_MS = "1";

  try {
    const result = await fetchYahooQuote("RETRYTEST");
    assert.equal(attempts, 2);
    assert.equal(result?.symbol, "RETRYTEST");
  } finally {
    globalThis.fetch = previousFetch;
    delete process.env.YAHOO_QUOTE_RETRY_DELAY_MS;
  }
});

test("HTML report includes summary cards and a table", () => {
  const changes = findChanges([quote("UP", 140, 100), quote("DOWN", 70, 100)], 30);
  const html = createHtmlReport(changes, 30, new Date("2026-01-01T12:00:00Z"));

  assert.match(html, /Summary/);
  assert.match(html, /Qualifying/);
  assert.match(html, /Gainers/);
  assert.match(html, /Decliners/);
  assert.match(html, /Largest move/);
  assert.match(html, />Type</);
  assert.match(html, /STOCK/);
  assert.match(html, /EST/);
  assert.doesNotMatch(html, /GMT|Z<\/p>/);
  assert.match(html, /<table[^>]*>/);
  assert.match(html, /UP Corp/);
  assert.match(html, /DOWN Corp/);
});

test("market time formatting uses America/New_York", () => {
  const date = new Date("2026-07-01T16:30:00Z");

  assert.match(formatMarketDateTime(date), /EDT/);
  assert.equal(formatMarketDate(date), "2026-07-01");
});

test("activity logger writes API events to a daily log file", () => {
  const directory = mkdtempSync(join(tmpdir(), "stockagent-log-"));
  process.env.ACTIVITY_LOG_DIR = directory;

  try {
    logActivity("INFO", "YAHOO", "API response: symbol=TEST status=200 duration=10ms");
    const files = readdirSync(directory);
    assert.equal(files.length, 1);
    const content = readFileSync(join(directory, files[0]!), "utf8");
    assert.match(content, /\[YAHOO\].*symbol=TEST.*status=200/);
  } finally {
    delete process.env.ACTIVITY_LOG_DIR;
    rmSync(directory, { recursive: true, force: true });
  }
});

test("activity logger rotates when the size limit is reached", () => {
  const directory = mkdtempSync(join(tmpdir(), "stockagent-rotate-"));
  process.env.ACTIVITY_LOG_DIR = directory;
  process.env.ACTIVITY_LOG_MAX_BYTES = "100";

  try {
    logActivity("INFO", "YAHOO", "A".repeat(80));
    logActivity("INFO", "YAHOO", "B".repeat(80));

    const files = readdirSync(directory);
    assert.ok(files.some((file) => file.endsWith(".log")));
    assert.ok(files.some((file) => file.endsWith(".log.1")));
  } finally {
    delete process.env.ACTIVITY_LOG_DIR;
    delete process.env.ACTIVITY_LOG_MAX_BYTES;
    rmSync(directory, { recursive: true, force: true });
  }
});

test("isUSMarketHours excludes weekends and off-hours", () => {
  assert.equal(isUSMarketHours(new Date("2026-01-05T14:30:00Z")), true);
  assert.equal(isUSMarketHours(new Date("2026-01-05T20:59:00Z")), true);
  assert.equal(isUSMarketHours(new Date("2026-01-05T21:00:00Z")), false);
  assert.equal(isUSMarketHours(new Date("2026-01-05T13:00:00Z")), false);
  assert.equal(isUSMarketHours(new Date("2026-01-03T14:30:00Z")), false);
});

test("triggered changes exclude stocks already qualifying", () => {
  const previouslyAlerted = new Map();
  const initial = findChanges([quote("ABC", 140, 100)], 10);
  updateAlertedChanges(previouslyAlerted, initial);

  assert.deepEqual(getTriggeredChanges(initial, previouslyAlerted), []);
  assert.deepEqual(
    getTriggeredChanges(findChanges([
      quote("ABC", 140, 100),
      quote("XYZ", 70, 100),
    ], 10), previouslyAlerted).map((change) => change.symbol),
    ["XYZ"],
  );
});

test("default symbols are loaded from dynamic stock and ETF screeners", async () => {
  const previous = process.env.STOCK_SYMBOLS;
  const previousFetch = globalThis.fetch;
  delete process.env.STOCK_SYMBOLS;
  process.env.STOCK_SYMBOL_LIMIT = "10";
  process.env.ETF_SYMBOL_LIMIT = "10";
  process.env.MINIMUM_STOCK_VOLUME = "100";

  globalThis.fetch = (async (input: string | URL | Request) => {
    const url = String(input);
    if (url.includes("/stocks?")) {
      return new Response(JSON.stringify({
        data: {
          rows: [
            { symbol: "AAPL", volume: "200000" },
            { symbol: "MSFT", volume: "150000" },
            { symbol: "LOWVOLUME", volume: "50" },
          ],
        },
      }));
    }
    if (url.includes("/etf?")) {
      return new Response(JSON.stringify({
        data: { data: { rows: [
          { symbol: "SPY", lastSalePrice: "$600.00" },
          { symbol: "QQQ", lastSalePrice: "$500.00" },
        ] } },
      }));
    }
    throw new Error(`Unexpected URL: ${url}`);
  }) as typeof fetch;

  try {
    const symbols = await fetchDynamicMarketSymbols();
    assert.deepEqual(symbols, ["AAPL", "MSFT", "QQQ", "SPY"]);
    assert.ok(symbols.includes("AAPL"));
    assert.ok(symbols.includes("SPY"));
  } finally {
    globalThis.fetch = previousFetch;
    if (previous === undefined) delete process.env.STOCK_SYMBOLS;
    else process.env.STOCK_SYMBOLS = previous;
    delete process.env.STOCK_SYMBOL_LIMIT;
    delete process.env.ETF_SYMBOL_LIMIT;
    delete process.env.MINIMUM_STOCK_VOLUME;
  }
});
