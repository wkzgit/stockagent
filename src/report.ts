import type { StockChange, StockQuote } from "./types.ts";
import PDFDocument from "pdfkit";

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

export function findChanges(quotes: StockQuote[], thresholdPercent: number): StockChange[] {
  return quotes
    .filter((quote) => Math.abs(quote.changePercent) >= thresholdPercent)
    .map((quote) => ({
      ...quote,
      direction: quote.changePercent >= 0 ? "up" as const : "down" as const,
    }))
    .sort((a, b) => Math.abs(b.changePercent) - Math.abs(a.changePercent));
}

export function createHtmlReport(
  changes: StockChange[],
  thresholdPercent: number,
  generatedAt: Date,
): string {
  const rows = changes.length
    ? changes.map((stock) => `
      <tr>
        <td><strong>${escapeHtml(stock.symbol)}</strong><br>${escapeHtml(stock.name)}</td>
        <td>${stock.price.toFixed(2)} ${escapeHtml(stock.currency)}</td>
        <td>${stock.previousClose.toFixed(2)}</td>
        <td style="color:${stock.direction === "up" ? "#137a2c" : "#b42318"};font-weight:bold;">
          ${stock.changePercent >= 0 ? "+" : ""}${stock.changePercent.toFixed(2)}%
        </td>
      </tr>`).join("")
    : `<tr><td colspan="4" style="padding:20px;text-align:center;">No stocks moved at least ${thresholdPercent}%.</td></tr>`;

  return `
    <div style="font-family:Arial,sans-serif;max-width:760px;color:#1f2937;">
      <h1>Stock Market Alert</h1>
      <p>Stocks with a move of at least ${thresholdPercent}% compared with the previous close.</p>
      <p style="color:#6b7280;">Generated ${escapeHtml(generatedAt.toISOString())}</p>
      <table style="width:100%;border-collapse:collapse;">
        <thead>
          <tr style="background:#f3f4f6;text-align:left;">
            <th style="padding:10px;border:1px solid #d1d5db;">Stock</th>
            <th style="padding:10px;border:1px solid #d1d5db;">Current</th>
            <th style="padding:10px;border:1px solid #d1d5db;">Previous close</th>
            <th style="padding:10px;border:1px solid #d1d5db;">Change</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
    </div>`;
}

export async function createPdfReport(
  changes: StockChange[],
  thresholdPercent: number,
  generatedAt = new Date(),
): Promise<Buffer> {
  return await new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    const document = new PDFDocument({ size: "LETTER", margin: 50 });
    document.on("data", (chunk: Buffer) => chunks.push(chunk));
    document.on("end", () => resolve(Buffer.concat(chunks)));
    document.on("error", reject);

    document.fontSize(20).text("Stock Market Alert", { align: "left" });
    document.moveDown(0.35);
    document.fontSize(11)
      .fillColor("#374151")
      .text(`Stocks and ETFs with a move of at least ${thresholdPercent}% compared with the previous close.`);
    document.moveDown(0.15);
    document.fontSize(9)
      .fillColor("#6b7280")
      .text(`Generated ${generatedAt.toISOString()}`);
    document.moveDown();

    if (changes.length === 0) {
      document.fontSize(12)
        .fillColor("#111827")
        .text(`No stocks or ETFs moved at least ${thresholdPercent}%.`);
    } else {
      for (const stock of changes) {
        const changeText = `${stock.changePercent >= 0 ? "+" : ""}${stock.changePercent.toFixed(2)}%`;
        document.fontSize(11)
          .fillColor("#111827")
          .text(`${stock.symbol} - ${stock.name}`, { continued: true })
          .fillColor(stock.direction === "up" ? "#137a2c" : "#b42318")
          .text(`  ${changeText}`, { align: "right" });
        document.fontSize(9)
          .fillColor("#4b5563")
          .text(`Current: ${stock.price.toFixed(2)} ${stock.currency}  |  Previous close: ${stock.previousClose.toFixed(2)}`);
        document.moveDown(0.6);
      }
    }

    document.end();
  });
}
