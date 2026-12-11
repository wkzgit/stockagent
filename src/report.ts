import type { StockChange, StockQuote } from "./types.ts";
import PDFDocument from "pdfkit";
import { formatMarketDateTime } from "./time.ts";

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function getReportSummary(changes: StockChange[]) {
  const gaining = changes.filter((stock) => stock.direction === "up").length;
  const declining = changes.filter((stock) => stock.direction === "down").length;
  const largest = changes.reduce<StockChange | null>(
    (current, stock) =>
      !current || Math.abs(stock.changePercent) > Math.abs(current.changePercent)
        ? stock
        : current,
    null,
  );
  return { gaining, declining, largest };
}

export function findChanges(quotes: StockQuote[], thresholdPercent: number): StockChange[] {
  return quotes
    .filter((quote) => Math.abs(quote.changePercent) >= thresholdPercent)
    .map((quote) => ({
      ...quote,
      direction: quote.changePercent >= 0 ? "up" as const : "down" as const,
    }))
    .sort((a, b) => b.changePercent - a.changePercent);
}

export function createHtmlReport(
  changes: StockChange[],
  thresholdPercent: number,
  generatedAt: Date,
): string {
  const summary = getReportSummary(changes);
  const rows = changes.length
    ? changes.map((stock) => `
      <tr style="border-bottom:1px solid #e5e7eb;">
        <td style="padding:12px 10px;">
          <strong style="color:#111827;">${escapeHtml(stock.symbol)}</strong><br>
          <span style="color:#6b7280;font-size:12px;">${escapeHtml(stock.name)}</span>
        </td>
        <td style="padding:12px 10px;text-align:center;">
          <span style="display:inline-block;padding:4px 8px;border-radius:999px;font-size:11px;font-weight:700;color:${stock.securityType === "ETF" ? "#6d28d9" : "#1d4ed8"};background:${stock.securityType === "ETF" ? "#f3e8ff" : "#dbeafe"};">
            ${stock.securityType}
          </span>
        </td>
        <td style="padding:12px 10px;text-align:right;">${stock.previousClose.toFixed(2)}</td>
        <td style="padding:12px 10px;text-align:right;">${stock.price.toFixed(2)} ${escapeHtml(stock.currency)}</td>
        <td style="padding:12px 10px;text-align:right;color:${stock.direction === "up" ? "#137a2c" : "#b42318"};font-weight:700;">
          ${stock.changePercent >= 0 ? "+" : ""}${stock.changePercent.toFixed(2)}%
        </td>
        <td style="padding:12px 10px;text-align:center;">
          <span style="display:inline-block;padding:4px 8px;border-radius:999px;font-size:11px;font-weight:700;color:${stock.direction === "up" ? "#137a2c" : "#b42318"};background:${stock.direction === "up" ? "#eaf7ee" : "#fdecec"};">
            ${stock.direction === "up" ? "GAIN" : "LOSS"}
          </span>
        </td>
      </tr>`).join("")
    : `<tr><td colspan="6" style="padding:24px;text-align:center;color:#6b7280;">No stocks or ETFs moved at least ${thresholdPercent}%.</td></tr>`;

  return `
    <div style="background:#f3f4f6;padding:24px;font-family:Arial,sans-serif;color:#1f2937;">
      <div style="max-width:760px;margin:0 auto;background:#ffffff;border-radius:12px;overflow:hidden;box-shadow:0 2px 10px rgba(15,23,42,.08);">
        <div style="background:#172033;padding:24px 28px;color:#ffffff;">
          <h1 style="margin:0;font-size:24px;">Stock Market Alert</h1>
          <p style="margin:8px 0 0;color:#cbd5e1;font-size:13px;">
            Stocks and ETFs above ${thresholdPercent}% from the previous close
          </p>
          <p style="margin:6px 0 0;color:#94a3b8;font-size:12px;">Generated ${escapeHtml(formatMarketDateTime(generatedAt))}</p>
        </div>
        <div style="padding:22px 28px;">
          <h2 style="margin:0 0 12px;font-size:16px;">Summary</h2>
          <table style="width:100%;border-collapse:separate;border-spacing:8px 0;margin:0 -8px 18px;">
            <tr>
              <td style="width:25%;background:#eef2ff;border:1px solid #e0e7ff;border-radius:8px;padding:12px;">
                <div style="color:#64748b;font-size:11px;text-transform:uppercase;">Qualifying</div>
                <div style="font-size:22px;font-weight:700;color:#172033;">${changes.length}</div>
              </td>
              <td style="width:25%;background:#eaf7ee;border:1px solid #d7efdf;border-radius:8px;padding:12px;">
                <div style="color:#64748b;font-size:11px;text-transform:uppercase;">Gainers</div>
                <div style="font-size:22px;font-weight:700;color:#137a2c;">${summary.gaining}</div>
              </td>
              <td style="width:25%;background:#fdecec;border:1px solid #f7d4d4;border-radius:8px;padding:12px;">
                <div style="color:#64748b;font-size:11px;text-transform:uppercase;">Decliners</div>
                <div style="font-size:22px;font-weight:700;color:#b42318;">${summary.declining}</div>
              </td>
              <td style="width:25%;background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:12px;">
                <div style="color:#64748b;font-size:11px;text-transform:uppercase;">Largest move</div>
                <div style="font-size:14px;font-weight:700;color:#172033;">
                  ${summary.largest ? `${escapeHtml(summary.largest.symbol)} ${summary.largest.changePercent >= 0 ? "+" : ""}${summary.largest.changePercent.toFixed(2)}%` : "None"}
                </div>
              </td>
            </tr>
          </table>
          <table style="width:100%;border-collapse:collapse;background:#ffffff;">
            <thead>
              <tr style="background:#f1f5f9;text-align:left;">
                <th style="padding:10px;border-bottom:2px solid #cbd5e1;">Security</th>
                <th style="padding:10px;border-bottom:2px solid #cbd5e1;text-align:center;">Type</th>
                <th style="padding:10px;border-bottom:2px solid #cbd5e1;text-align:right;">Previous</th>
                <th style="padding:10px;border-bottom:2px solid #cbd5e1;text-align:right;">Current</th>
                <th style="padding:10px;border-bottom:2px solid #cbd5e1;text-align:right;">Change</th>
                <th style="padding:10px;border-bottom:2px solid #cbd5e1;text-align:center;">Direction</th>
              </tr>
            </thead>
            <tbody>${rows}</tbody>
          </table>
        </div>
      </div>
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

    const summary = getReportSummary(changes);
    document.rect(0, 0, document.page.width, 112).fill("#172033");
    document.fillColor("#FFFFFF").fontSize(22).text("Stock Market Alert", 50, 34);
    document.fillColor("#CBD5E1").fontSize(10)
      .text(`Stocks and ETFs above ${thresholdPercent}% from the previous close`, 50, 66);
    document.fillColor("#94A3B8").fontSize(8)
      .text(`Generated ${formatMarketDateTime(generatedAt)}`, 50, 82);

    document.fillColor("#172033").fontSize(13).text("Summary", 50, 132);
    const cards: Array<[string, string, string]> = [
      ["Qualifying", String(changes.length), "#EEF2FF"],
      ["Gainers", String(summary.gaining), "#EAF7EE"],
      ["Decliners", String(summary.declining), "#FDECEC"],
      [
        "Largest move",
        summary.largest
          ? `${summary.largest.symbol} ${summary.largest.changePercent >= 0 ? "+" : ""}${summary.largest.changePercent.toFixed(2)}%`
          : "None",
        "#F8FAFC",
      ],
    ];
    const cardWidth = 122;
    cards.forEach(([label, value, fill], index) => {
      const x = 50 + index * (cardWidth + 8);
      document.roundedRect(x, 152, cardWidth, 58, 6).fill(fill);
      document.fillColor("#64748B").fontSize(8).text(label.toUpperCase(), x + 10, 162, {
        width: cardWidth - 20,
      });
      document.fillColor("#172033").fontSize(12).text(value, x + 10, 183, {
        width: cardWidth - 20,
        ellipsis: true,
      });
    });

    const columns = [
      { label: "Security", x: 50, width: 140 },
      { label: "Type", x: 190, width: 60 },
      { label: "Previous", x: 250, width: 70 },
      { label: "Current", x: 320, width: 75 },
      { label: "Change", x: 395, width: 65 },
      { label: "Direction", x: 460, width: 102 },
    ];

    let y = 230;
    const drawTableHeader = () => {
      document.rect(50, y, 512, 28).fill("#E2E8F0");
      document.fillColor("#475569").fontSize(8);
      for (const column of columns) {
        const align = column.label === "Security" ? "left"
          : column.label === "Type" || column.label === "Direction" ? "center"
          : "right";
        document.text(column.label.toUpperCase(), column.x + 6, y + 9, {
          width: column.width - 12,
          align,
        });
      }
      y += 28;
    };

    drawTableHeader();
    if (changes.length === 0) {
      document.rect(50, y, 512, 44).fill("#F8FAFC");
      document.fillColor("#64748B").fontSize(10)
        .text(`No stocks or ETFs moved at least ${thresholdPercent}%.`, 50, y + 16, {
          width: 512,
          align: "center",
        });
    } else {
      for (const [index, stock] of changes.entries()) {
        if (y + 50 > document.page.height - 50) {
          document.addPage();
          y = 50;
          drawTableHeader();
        }
        document.rect(50, y, 512, 42).fill(index % 2 === 0 ? "#FFFFFF" : "#F8FAFC");
        document.fillColor("#111827").fontSize(9)
          .text(stock.symbol, 56, y + 8, { width: 128, continued: false })
          .fillColor("#64748B").fontSize(7)
          .text(stock.name, 56, y + 21, { width: 128, ellipsis: true });
        document.roundedRect(198, y + 9, 44, 20, 10)
          .fill(stock.securityType === "ETF" ? "#F3E8FF" : "#DBEAFE");
        document.fillColor(stock.securityType === "ETF" ? "#6D28D9" : "#1D4ED8").fontSize(7)
          .text(stock.securityType, 198, y + 15, { width: 44, align: "center" });
        document.fillColor("#334155").fontSize(9)
          .text(stock.previousClose.toFixed(2), 256, y + 13, { width: 58, align: "right" })
          .text(`${stock.price.toFixed(2)} ${stock.currency}`, 326, y + 13, { width: 63, align: "right" });
        document.fillColor(stock.direction === "up" ? "#137A2C" : "#B42318").fontSize(9)
          .text(`${stock.changePercent >= 0 ? "+" : ""}${stock.changePercent.toFixed(2)}%`, 401, y + 13, {
            width: 53,
            align: "right",
          });
        document.roundedRect(478, y + 9, 62, 20, 10)
          .fill(stock.direction === "up" ? "#EAF7EE" : "#FDECEC");
        document.fillColor(stock.direction === "up" ? "#137A2C" : "#B42318").fontSize(7)
          .text(stock.direction === "up" ? "GAIN" : "LOSS", 478, y + 15, {
            width: 62,
            align: "center",
          });
        y += 42;
      }
    }

    document.end();
  });
}
