import type { StockQuote } from "./types.ts";

const DEFAULT_SYMBOLS = [
  "AAPL", "MSFT", "NVDA", "GOOGL", "GOOG", "AMZN", "META", "TSLA", "BRK-B",
  "AVGO", "LLY", "JPM", "WMT", "XOM", "UNH", "ORCL", "COST", "MA", "PG",
  "HD", "NFLX", "BAC", "CRM", "KO", "AMD", "PEP", "TMO", "ADBE", "CSCO",
  "QCOM", "INTU", "TXN", "IBM", "CAT", "GE", "MCD", "V", "DIS", "NKE",
  "SPY", "QQQ", "IWM", "DIA", "VTI", "VOO", "IVV", "SCHB", "QQQM", "RSP",
  "VT", "VEA", "IEFA", "IEMG", "VWO", "EFA", "EWZ", "EEM", "XLK", "XLF",
  "XLE", "XLV", "XLI", "XLB", "XLY", "XLP", "XLC", "XLU", "XOP", "SMH",
  "SOXX", "ARKK", "XBI", "TAN", "LIT", "URA", "GLD", "SLV", "USO", "UNG",
  "HYG", "LQD", "TLT", "IEF", "SHY", "BND", "AGG",
];

export function getConfiguredSymbols(): string[] {
  const raw = process.env.STOCK_SYMBOLS?.trim();
  if (!raw) return DEFAULT_SYMBOLS;

  return [...new Set(raw
    .split(",")
    .map((symbol) => symbol.trim().toUpperCase())
    .filter(Boolean))];
}

function getFiniteNumber(value: unknown): number | undefined {
  return typeof value === "number" && Number.isFinite(value) ? value : undefined;
}

export async function fetchYahooQuote(symbol: string): Promise<StockQuote | null> {
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?interval=1d&range=5d`;
  const response = await fetch(url, {
    headers: { "User-Agent": "StockMarketMonitor/1.0" },
  });

  if (!response.ok) {
    throw new Error(`Yahoo Finance returned ${response.status} for ${symbol}`);
  }

  const payload = await response.json() as {
    chart?: {
      result?: Array<{
        meta?: Record<string, unknown>;
        timestamp?: number[];
        indicators?: { quote?: Array<{ close?: Array<number | null> }> };
      }>;
      error?: unknown;
    };
  };
  const result = payload.chart?.result?.[0];
  const meta = result?.meta;
  if (!result || !meta) return null;

  const price = getFiniteNumber(meta.regularMarketPrice);
  const previousClose = getFiniteNumber(meta.chartPreviousClose)
    ?? getFiniteNumber(meta.previousClose);

  if (price === undefined || previousClose === undefined || previousClose === 0) return null;

  return {
    symbol,
    name: typeof meta.longName === "string"
      ? meta.longName
      : typeof meta.shortName === "string"
        ? meta.shortName
        : symbol,
    price,
    previousClose,
    changePercent: ((price - previousClose) / previousClose) * 100,
    currency: typeof meta.currency === "string" ? meta.currency : "USD",
    marketState: typeof meta.marketState === "string" ? meta.marketState : "UNKNOWN",
    timestamp: new Date(),
  };
}

export async function fetchQuotes(
  symbols: string[],
  concurrency = 5,
): Promise<{ quotes: StockQuote[]; errors: string[] }> {
  const quotes: StockQuote[] = [];
  const errors: string[] = [];
  const pending = [...symbols];

  async function worker(): Promise<void> {
    while (pending.length > 0) {
      const symbol = pending.shift();
      if (!symbol) return;
      try {
        const quote = await fetchYahooQuote(symbol);
        if (quote) quotes.push(quote);
        else errors.push(`No quote data returned for ${symbol}`);
      } catch (error) {
        errors.push(`${symbol}: ${error instanceof Error ? error.message : String(error)}`);
      }
    }
  }

  await Promise.all(Array.from(
    { length: Math.min(concurrency, symbols.length) },
    () => worker(),
  ));

  return {
    quotes: quotes.sort((a, b) => a.symbol.localeCompare(b.symbol)),
    errors,
  };
}
