import test from "node:test";
import assert from "node:assert/strict";
import { createPdfReport, findChanges } from "../src/report.ts";
import { getTriggeredChanges, isUSMarketHours, updateAlertedChanges } from "../src/index.ts";
import { getConfiguredSymbols } from "../src/market.ts";
import type { StockQuote } from "../src/types.ts";

const quote = (symbol: string, price: number, previousClose: number): StockQuote => ({
  symbol,
  name: `${symbol} Corp`,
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

test("default symbols include the S&P 500 constituents and ETFs", () => {
  const previous = process.env.STOCK_SYMBOLS;
  delete process.env.STOCK_SYMBOLS;

  try {
    const symbols = getConfiguredSymbols();
    assert.ok(symbols.length >= 500);
    assert.ok(symbols.includes("AAPL"));
    assert.ok(symbols.includes("SPY"));
    assert.ok(symbols.includes("XLRE"));
    assert.ok(symbols.includes("SOXL"));
  } finally {
    if (previous === undefined) delete process.env.STOCK_SYMBOLS;
    else process.env.STOCK_SYMBOLS = previous;
  }
});
