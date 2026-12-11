import type { StockQuote } from "./types.ts";
import { logActivity } from "./logger.ts";

const FALLBACK_SYMBOLS = [
  "AAPL", "MSFT", "NVDA", "GOOGL", "AMZN", "META", "TSLA", "SPY", "QQQ",
  "IWM", "DIA", "VTI", "VOO", "IVV", "XLK", "XLF", "XLE", "XLV", "GLD",
];

type ScreenerRow = {
  symbol?: unknown;
  volume?: unknown;
  marketCap?: unknown;
  lastSalePrice?: unknown;
  lastSale?: unknown;
};

function normalizeSymbol(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const symbol = value.trim().toUpperCase().replaceAll(".", "-");
  return /^[A-Z0-9][A-Z0-9.-]*$/.test(symbol) ? symbol : null;
}

function parseNumeric(value: unknown): number {
  if (typeof value === "number") return value;
  if (typeof value !== "string") return 0;
  const parsed = Number(value.replaceAll(/[$,%,\s]/g, ""));
  return Number.isFinite(parsed) ? parsed : 0;
}

function positiveEnvironmentInteger(name: string, fallback: number): number {
  const raw = process.env[name]?.trim();
  if (!raw) return fallback;
  const value = Number(raw);
  return Number.isInteger(value) && value > 0 ? value : fallback;
}

function positiveEnvironmentNumber(name: string, fallback: number): number {
  const raw = process.env[name]?.trim();
  if (!raw) return fallback;
  const value = Number(raw);
  return Number.isFinite(value) && value >= 0 ? value : fallback;
}

function sleep(milliseconds: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

const quoteCache = new Map<string, { quote: StockQuote | null; expiresAt: number }>();

async function fetchScreenerRows(kind: "stocks" | "etf"): Promise<ScreenerRow[]> {
  const url = `https://api.nasdaq.com/api/screener/${kind}?tableonly=true&limit=10000&offset=0&download=true`;
  const startedAt = Date.now();
  logActivity("INFO", "NASDAQ", `API request started: screener=${kind}`);
  const response = await fetch(url, {
      headers: {
        "User-Agent": "Mozilla/5.0 StockMarketMonitor/1.0",
        "Accept": "application/json, text/plain, */*",
        "Referer": "https://www.nasdaq.com/",
      },
  });
  const duration = Date.now() - startedAt;
  logActivity(
    response.ok ? "INFO" : "ERROR",
    "NASDAQ",
    `API response: screener=${kind} status=${response.status} duration=${duration}ms`,
  );
  if (!response.ok) {
    throw new Error(`Nasdaq ${kind} screener returned ${response.status}`);
  }

  const payload = await response.json() as {
    data?: {
      rows?: ScreenerRow[];
      data?: { rows?: ScreenerRow[] };
    };
  };
  return kind === "stocks"
    ? payload.data?.rows ?? []
    : payload.data?.data?.rows ?? [];
}

export async function fetchDynamicMarketSymbols(): Promise<string[]> {
  const [stockRows, etfRows] = await Promise.all([
    fetchScreenerRows("stocks"),
    fetchScreenerRows("etf"),
  ]);

  const stockLimit = positiveEnvironmentInteger("STOCK_SYMBOL_LIMIT", 3000);
  const etfLimit = positiveEnvironmentInteger("ETF_SYMBOL_LIMIT", 1000);
  const minimumVolume = positiveEnvironmentInteger("MINIMUM_STOCK_VOLUME", 100_000);

  const stocks = stockRows
    .filter((row) => parseNumeric(row.volume) >= minimumVolume)
    .map((row) => ({
      symbol: normalizeSymbol(row.symbol),
      volume: parseNumeric(row.volume),
    }))
    .filter((row): row is { symbol: string; volume: number } => row.symbol !== null)
    .sort((a, b) => b.volume - a.volume)
    .slice(0, stockLimit)
    .map((row) => row.symbol);

  const etfs = etfRows
    .map((row) => ({
      symbol: normalizeSymbol(row.symbol),
      lastSale: parseNumeric(row.lastSalePrice ?? row.lastSale),
    }))
    .filter((row): row is { symbol: string; lastSale: number } =>
      row.symbol !== null && row.lastSale > 0
    )
    .sort((a, b) => a.symbol.localeCompare(b.symbol))
    .slice(0, etfLimit)
    .map((row) => row.symbol);

  const symbols = [...new Set([...stocks, ...etfs])];
  if (symbols.length === 0) throw new Error("Nasdaq screeners returned no usable symbols");
  return symbols;
}

export async function getConfiguredSymbols(): Promise<string[]> {
  const raw = process.env.STOCK_SYMBOLS?.trim();
  if (raw) {
    return [...new Set(raw
      .split(",")
      .map((symbol) => symbol.trim().toUpperCase())
      .filter(Boolean))];
  }

  try {
    return await fetchDynamicMarketSymbols();
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    logActivity("ERROR", "NASDAQ", `Dynamic symbol loading failed: ${message}; using fallback`);
    return FALLBACK_SYMBOLS;
  }
}

function getFiniteNumber(value: unknown): number | undefined {
  return typeof value === "number" && Number.isFinite(value) ? value : undefined;
}

export async function fetchYahooQuote(symbol: string): Promise<StockQuote | null> {
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?interval=1d&range=5d`;
  const normalizedSymbol = symbol.trim().toUpperCase();
  const cache = quoteCache.get(normalizedSymbol);
  if (cache && cache.expiresAt > Date.now()) {
    logActivity("INFO", "YAHOO", `API cache hit: symbol=${normalizedSymbol}`);
    return cache.quote;
  }

  const maxRetries = positiveEnvironmentInteger("YAHOO_QUOTE_MAX_RETRIES", 3);
  const baseRetryDelay = positiveEnvironmentNumber("YAHOO_QUOTE_RETRY_DELAY_MS", 1_500);
  let response: Response | undefined;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    const startedAt = Date.now();
    logActivity(
      "INFO",
      "YAHOO",
      `API request started: symbol=${normalizedSymbol} attempt=${attempt + 1}/${maxRetries + 1}`,
    );
    response = await fetch(url, {
      headers: {
        "User-Agent": "Mozilla/5.0 StockMarketMonitor/1.0",
        "Accept": "application/json,text/plain,*/*",
      },
    });
    const duration = Date.now() - startedAt;
    logActivity(
      response.ok ? "INFO" : "WARN",
      "YAHOO",
      `API response: symbol=${normalizedSymbol} status=${response.status} duration=${duration}ms`,
    );

    if (response.ok) break;

    if (response.status !== 429 && response.status < 500) {
      throw new Error(`Yahoo Finance returned ${response.status} for ${symbol}`);
    }
    if (attempt === maxRetries) {
      logActivity(
        "ERROR",
        "YAHOO",
        `API request failed: symbol=${normalizedSymbol} status=${response.status} attempts=${maxRetries + 1}`,
      );
      throw new Error(`Yahoo Finance returned ${response.status} for ${symbol} after ${maxRetries + 1} attempts`);
    }

    const retryAfter = response.headers.get("Retry-After");
    const retryAfterSeconds = retryAfter ? Number(retryAfter) : 0;
    const delay = Number.isFinite(retryAfterSeconds) && retryAfterSeconds > 0
      ? retryAfterSeconds * 1_000
      : baseRetryDelay * (2 ** attempt);
    logActivity(
      "WARN",
      "YAHOO",
      `API retry scheduled: symbol=${normalizedSymbol} status=${response.status} delay=${delay}ms`,
    );
    await sleep(delay);
  }

  if (!response?.ok) {
    throw new Error(`Yahoo Finance returned no successful response for ${symbol}`);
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

  if (price === undefined || previousClose === undefined || previousClose === 0) {
    quoteCache.set(normalizedSymbol, { quote: null, expiresAt: Date.now() + 60_000 });
    return null;
  }

  const quoteType = typeof meta.quoteType === "string" ? meta.quoteType.toUpperCase() : "";
  const instrumentType = typeof meta.instrumentType === "string" ? meta.instrumentType.toUpperCase() : "";
  const securityType = quoteType === "ETF" || instrumentType === "ETF" ? "ETF" : "STOCK";

  const quote: StockQuote = {
    symbol,
    name: typeof meta.longName === "string"
      ? meta.longName
      : typeof meta.shortName === "string"
        ? meta.shortName
        : symbol,
    securityType,
    price,
    previousClose,
    changePercent: ((price - previousClose) / previousClose) * 100,
    currency: typeof meta.currency === "string" ? meta.currency : "USD",
    marketState: typeof meta.marketState === "string" ? meta.marketState : "UNKNOWN",
    timestamp: new Date(),
  };
  quoteCache.set(normalizedSymbol, { quote, expiresAt: Date.now() + 60_000 });
  return quote;
}

export async function fetchQuotes(
  symbols: string[],
  concurrency = positiveEnvironmentInteger("YAHOO_QUOTE_CONCURRENCY", 3),
): Promise<{ quotes: StockQuote[]; errors: string[] }> {
  const quotes: StockQuote[] = [];
  const errors: string[] = [];
  const pending = [...symbols];
  const requestDelay = positiveEnvironmentNumber("YAHOO_QUOTE_REQUEST_DELAY_MS", 150);

  async function worker(): Promise<void> {
    while (pending.length > 0) {
      const symbol = pending.shift();
      if (!symbol) return;
      try {
        const quote = await fetchYahooQuote(symbol);
        if (quote) quotes.push(quote);
        else errors.push(`No quote data returned for ${symbol}`);
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        logActivity("ERROR", "YAHOO", `API request failed: symbol=${symbol} error=${message}`);
        errors.push(`${symbol}: ${message}`);
      }
      if (requestDelay > 0) await sleep(requestDelay);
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
