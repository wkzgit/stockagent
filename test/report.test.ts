import test from "node:test";
import assert from "node:assert/strict";
import { createCsv, findChanges } from "../src/report.ts";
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

  assert.deepEqual(changes.map((item) => item.symbol), ["DOWN", "UP"]);
  assert.equal(changes[0]?.direction, "down");
  assert.equal(changes[1]?.direction, "up");
});

test("createCsv escapes names containing quotes", () => {
  const changes = findChanges([{
    ...quote("ABC", 140, 100),
    name: 'Example "Inc"',
  }], 30);
  const csv = createCsv(changes);

  assert.match(csv, /"Example ""Inc"""/);
  assert.match(csv, /"40"/);
});
