export type StockQuote = {
  symbol: string;
  name: string;
  securityType: "STOCK" | "ETF";
  price: number;
  previousClose: number;
  changePercent: number;
  currency: string;
  marketState: string;
  timestamp: Date;
};

export type StockChange = StockQuote & {
  direction: "up" | "down";
};

export type MonitorConfig = {
  symbols: string[];
  marketHoursThresholdPercent: number;
  intervalMinutes: number;
};
