import type { StockQuote } from "./types.ts";

const ETF_SYMBOLS = [
  "SPY", "QQQ", "IWM", "DIA", "VTI", "VOO", "IVV", "SCHB", "QQQM", "RSP",
  "VT", "VEA", "IEFA", "IEMG", "VWO", "EFA", "EWZ", "EEM", "XLK", "XLF",
  "XLE", "XLV", "XLI", "XLB", "XLY", "XLP", "XLC", "XLU", "XOP", "SMH",
  "SOXX", "ARKK", "XBI", "TAN", "LIT", "URA", "GLD", "SLV", "USO", "UNG",
  "HYG", "LQD", "TLT", "IEF", "SHY", "BND", "AGG",
  "ONEQ", "SCHX", "ITOT", "VV", "SCHF", "SPEM", "VXUS", "IXUS",
  "VEU", "VIG", "VYM", "SCHD", "DGRO", "HDV", "DVY", "SDY", "NOBL", "SPYD",
  "DIVO", "JEPI", "JEPQ", "QYLD", "XYLD", "RYLD", "SPDW", "SPLB",
  "SPIB", "SPSB", "SPTI", "SPTL", "SPTM", "VGK", "EZU", "IEUR", "EWJ", "EWG",
  "EWU", "EWY", "INDA", "MCHI", "FXI", "EWT", "EWH", "EWQ", "EPOL", "EWS",
  "EWM", "EPI", "VGSH", "VGIT", "VGTL", "VCLT", "VCIT", "VCSH", "JNK", "BKLN",
  "SRLN", "SHV", "MUB", "VTEB", "HYEM", "EMB", "EMLC", "BWX", "TIP", "SCHP",
  "VTIP", "PFF", "XLF", "VFH", "KRE", "KBE", "XBI", "XPH", "XHE", "IHI",
  "IYH", "IBB", "VGT", "SOXL", "QQQM", "TQQQ", "SQQQ", "KWEB", "XLRE", "VNQ",
  "IYR", "REET", "VNQI", "ICLN", "PBW", "FAN", "CNRG", "BOTZ", "ROBO", "AIQ",
  "ARKG", "ARKF", "ARKW", "KOMP", "PAVE", "WOOD", "COPX", "SIL", "SILJ",
  "GDX", "GDXJ", "PPLT", "PALL", "DBA", "DBB", "DBC", "CORN", "WEAT", "SOYB",
  "CANE", "UUP", "FXE", "FXB", "FXY", "EUO", "YCS", "TBT", "TMF",
  "SDS", "SH", "PSQ", "BIL", "SGOV", "GOVT", "MBB", "BLV", "BIV", "BSV",
];

const SP500_SYMBOLS = [
  "MMM", "AOS", "ABT", "ABBV", "ACN", "ADBE", "AMD", "AFL", "A", "APD",
  "ABNB", "AKAM", "ALB", "ARE", "ALGN", "ALLE", "LNT", "ALL", "GOOGL", "GOOG",
  "MO", "AMZN", "AMCR", "AEE", "AEP", "AXP", "AIG", "AMT", "AWK", "AMP",
  "AME", "AMGN", "APH", "ADI", "AON", "APA", "APO", "AAPL", "AMAT", "APP",
  "APTV", "ACGL", "ADM", "ARES", "ANET", "AJG", "AIZ", "T", "ATO", "ADSK",
  "ADP", "AZO", "AVY", "AXON", "BKR", "BALL", "BAC", "BAX", "BDX", "BRK-B",
  "BBY", "BIIB", "BLK", "BX", "XYZ", "BE", "BNY", "BA", "BKNG", "BSX",
  "BMY", "AVGO", "BR", "BRO", "BF-B", "BG", "BXP", "CHRW", "CDNS", "CPT",
  "COF", "CAH", "CCL", "CARR", "CVNA", "CASY", "CAT", "CBOE", "CBRE", "CDW",
  "COR", "CNC", "CNP", "CF", "CRL", "SCHW", "CHTR", "CVX", "CMG", "CB",
  "CHD", "CIEN", "CI", "CINF", "CTAS", "CSCO", "C", "CFG", "CLX", "CME",
  "CMS", "KO", "CTSH", "COHR", "COIN", "CL", "CMCSA", "FIX", "COP", "ED",
  "STZ", "CEG", "COO", "CPRT", "GLW", "CPAY", "CSGP", "COST", "CRH", "CRWD",
  "CCI", "CSX", "CMI", "CVS", "DHR", "DRI", "DDOG", "DVA", "DECK", "DE",
  "DELL", "DAL", "DVN", "DXCM", "FANG", "DLR", "DG", "DLTR", "D", "DPZ",
  "DASH", "DOV", "DOW", "DHI", "DTE", "DUK", "DD", "ETN", "EBAY", "ECHO",
  "ECL", "EIX", "EW", "ELV", "EME", "EMR", "ETR", "EOG", "EQT", "EFX",
  "EQIX", "ERIE", "ESS", "EL", "EG", "EVRG", "P", "ES", "EXC", "EXE",
  "EXPE", "EXPD", "EXR", "XOM", "FFIV", "FDS", "FICO", "FAST", "FRT", "FDX",
  "FDXF", "FERG", "FIS", "FITB", "FSLR", "FE", "FISV", "FLEX", "F", "FTNT",
  "FTV", "FOXA", "FOX", "BEN", "FCX", "GRMN", "IT", "GE", "GEHC", "GEV",
  "GEN", "GNRC", "GD", "GIS", "GM", "GPC", "GILD", "GPN", "GL", "GDDY",
  "GS", "HAL", "HIG", "HAS", "HCA", "DOC", "HSIC", "HSY", "HPE", "HLT",
  "HD", "HONA", "HON", "HRL", "HST", "HWM", "HPQ", "HUBB", "HUM", "HBAN",
  "HII", "IBM", "IEX", "IDXX", "ITW", "ILMN", "INCY", "IR", "PODD", "INTC",
  "IBKR", "ICE", "IFF", "IP", "INTU", "ISRG", "IVZ", "INVH", "IQV", "IRM",
  "JBHT", "JBL", "JKHY", "J", "JNJ", "JCI", "JPM", "KDP", "KEY", "KEYS",
  "KMB", "KIM", "KMI", "KKR", "KLAC", "KHC", "KR", "LHX", "LH", "LRCX",
  "LVS", "LDOS", "LEN", "LII", "LLY", "LIN", "LYV", "LMT", "L", "LOW",
  "LULU", "LITE", "LYB", "MTB", "MPC", "MAR", "MRSH", "MLM", "MRVL", "MAS",
  "MA", "MKC", "MCD", "MCK", "MDT", "MRK", "META", "MET", "MTD", "MGM",
  "MCHP", "MU", "MSFT", "MAA", "MRNA", "MDLZ", "MPWR", "MNST", "MCO", "MS",
  "MOS", "MSI", "MSCI", "NDAQ", "NTAP", "NFLX", "NEM", "NWSA", "NWS", "NEE",
  "NKE", "NI", "NDSN", "NSC", "NTRS", "NOC", "NCLH", "NRG", "NUE", "NVDA",
  "NVR", "NXPI", "ORLY", "OXY", "OKTA", "ODFL", "OMC", "ON", "OKE", "ORCL",
  "OTIS", "PCAR", "PKG", "PLTR", "PANW", "PH", "PAYX", "PYPL", "PNR", "PEP",
  "PFE", "PCG", "PM", "PSX", "PNW", "PNC", "PPG", "PPL", "PFG", "PG",
  "PGR", "PLD", "PRU", "PTC", "PEG", "PSA", "PHM", "Q", "QCOM", "PWR",
  "DGX", "RL", "RJF", "RDDT", "O", "REG", "REGN", "RF", "RSG", "RMD",
  "RVTY", "HOOD", "RKT", "ROK", "ROL", "ROP", "ROST", "RCL", "RTX", "SPGI",
  "CRM", "SNDK", "SBAC", "SLB", "STX", "SRE", "NOW", "SN", "SHW", "SPG",
  "SKYD", "SWKS", "SJM", "SW", "SNA", "SOLV", "SO", "LUV", "SWK", "SBUX",
  "STT", "STLD", "STE", "SYK", "SMCI", "SYF", "SNPS", "SYY", "TMUS", "TROW",
  "TTWO", "TPR", "TRGP", "TGT", "TEL", "TDY", "TER", "TSLA", "TXN", "TPL",
  "TXT", "TMO", "TJX", "TKO", "TSCO", "TT", "TDG", "TRV", "TRMB", "TFC",
  "TWLO", "TYL", "TSN", "USB", "UBER", "UDR", "ULTA", "UNP", "UAL", "UPS",
  "URI", "UNH", "UHS", "VLO", "VEEV", "VTR", "VLTO", "VRSN", "VRSK", "VZ",
  "VRTX", "VRT", "VTRS", "VICI", "V", "VST", "VMRK", "VMC", "VYLR", "WRB",
  "GWW", "WAB", "WMT", "DIS", "WM", "WAT", "WEC", "WFC", "WELL", "WST",
  "WDC", "WY", "WSM", "WMB", "WTW", "WDAY", "WYNN", "XEL", "XYL", "YUM",
  "ZBRA", "ZBH", "ZTS",
];

const DEFAULT_SYMBOLS = [...new Set([...SP500_SYMBOLS, ...ETF_SYMBOLS])];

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
