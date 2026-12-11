import nodemailer from "nodemailer";
import type { StockChange } from "./types.ts";
import { createHtmlReport, createPdfReport } from "./report.ts";
import { formatMarketDate } from "./time.ts";

type EmailConfig = {
  host: string;
  port: number;
  secure: boolean;
  user: string;
  pass: string;
  from: string;
  to: string;
};

export function getEmailConfig(): EmailConfig {
  const host = process.env.SMTP_HOST?.trim();
  const user = process.env.SMTP_USER?.trim();
  const pass = process.env.SMTP_PASS?.trim();
  const to = process.env.EMAIL_TO?.trim();
  if (!host) throw new Error("Missing required environment variable SMTP_HOST");
  if (!user) throw new Error("Missing required environment variable SMTP_USER");
  if (!pass) throw new Error("Missing required environment variable SMTP_PASS");
  if (!to) throw new Error("Missing required environment variable EMAIL_TO");

  return {
    host,
    port: Number.parseInt(process.env.SMTP_PORT ?? "587", 10),
    secure: (process.env.SMTP_SECURE ?? "false").toLowerCase() === "true",
    user,
    pass,
    from: process.env.SMTP_FROM?.trim() || user,
    to,
  };
}

export async function sendReport(
  changes: StockChange[],
  thresholdPercent: number,
  generatedAt = new Date(),
): Promise<void> {
  const config = getEmailConfig();
  const transporter = nodemailer.createTransport({
    host: config.host,
    port: config.port,
    secure: config.secure,
    auth: { user: config.user, pass: config.pass },
  });

  const date = formatMarketDate(generatedAt);
  const pdf = await createPdfReport(changes, thresholdPercent, generatedAt);
  await transporter.sendMail({
    from: config.from,
    to: config.to,
    subject: `Stock Market Alert: ${changes.length} stock(s)/ETF(s) above ${thresholdPercent}%`,
    html: createHtmlReport(changes, thresholdPercent, generatedAt),
    attachments: [{
      filename: `stock-alert-${date}.pdf`,
      content: pdf,
      contentType: "application/pdf",
    }],
  });
}
