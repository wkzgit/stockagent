export type StockQuote = {
  symbol: string;
  name: string;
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
  thresholdPercent: number;
  intervalMinutes: number;
  reportHour: number;
  reportMinute: number;
  timezone: string;
};
