# Stock Market Monitor

A Node.js/TypeScript agent that:

- Polls configured US stocks for live prices.
- Reports stocks whose current price moves more than 30% above or below the previous close.
- Sends an HTML report and CSV attachment every day at 9:00 AM in a configurable timezone.

## Setup

1. Install Node.js 22.18 or newer.
2. Run `npm install`.
3. Copy `.env.example` to `.env` and set the SMTP and recipient values.
4. Start with `npm start`.

No API key is required. The agent uses Yahoo Finance's public chart endpoints. This is an unofficial endpoint and may be rate-limited.

## Gmail example

Create a Google App Password, then set:

```dotenv
SMTP_HOST=smtp.gmail.com
SMTP_PORT=465
SMTP_SECURE=true
SMTP_USER=you@gmail.com
SMTP_PASS=your-app-password
SMTP_FROM=Stock Monitor <you@gmail.com>
EMAIL_TO=you@example.com
```

## Configuration

| Variable | Default | Description |
| --- | --- | --- |
| `EMAIL_TO` | required | Destination address |
| `SMTP_HOST` | required | SMTP server |
| `SMTP_PORT` | `587` | SMTP port |
| `SMTP_SECURE` | `false` | Use implicit TLS |
| `SMTP_USER` | required | SMTP login |
| `SMTP_PASS` | required | SMTP password |
| `SMTP_FROM` | `SMTP_USER` | Sender address |
| `PRICE_CHANGE_THRESHOLD_PERCENT` | `30` | Absolute move threshold |
| `MONITOR_INTERVAL_MINUTES` | `5` | Market polling interval |
| `REPORT_HOUR` | `9` | Daily report hour, 24-hour time |
| `REPORT_MINUTE` | `0` | Daily report minute |
| `REPORT_TIMEZONE` | `America/Los_Angeles` | IANA timezone |
| `STOCK_SYMBOLS` | built-in liquid-stock list | Comma-separated symbol list |

## Run checks

```bash
npm run check
npm test
npm run build
npm start
```

## Screen shots

Sample email sent by the agent
![Sample email sent by the agent](https://private-user-images.githubusercontent.com/46513971/737607990-3c755f0a-70d0-4a6e-a7f6-49338325acf8.png?jwt=eyJ0eXAiOiJKV1QiLCJhbGciOiJIUzI1NiJ9.eyJpc3MiOiJnaXRodWIuY29tIiwiYXVkIjoicmF3LmdpdGh1YnVzZXJjb250ZW50LmNvbSIsImtleSI6ImtleTUiLCJleHAiOjE3OTY5MzM2MTIsIm5iZiI6MTc5NjkzMzMxMiwicGF0aCI6Ii80NjUxMzk3MS83Mzc2MDc5OTAtM2M3NTVmMGEtNzBkMC00YTZlLWE3ZjYtNDkzMzgzMjVhY2Y4LnBuZz9YLUFtei1BbGdvcml0aG09QVdTNC1ITUFDLVNIQTI1NiZYLUFtei1DcmVkZW50aWFsPUFLSUFWQ09EWUxTQTUzUFFLNFpBJTJGMjAyNjEyMTAlMkZ1cy1lYXN0LTElMkZzMyUyRmF3czRfcmVxdWVzdCZYLUFtei1EYXRlPTIwMjYxMjEwVDIwMDgzMlomWC1BbXotRXhwaXJlcz0zMDAmWC1BbXotU2lnbmF0dXJlPThmYjBjOGIwZmQwNTRiYTRmODMyYTkwYjMwYTI0MzgyNmEyM2RlMTE5Zjc4MDVkMWU4YTRlMDA3NjI3NDBlOWYmWC1BbXotU2lnbmVkSGVhZGVycz1ob3N0JnJlc3BvbnNlLWNvbnRlbnQtdHlwZT1pbWFnZSUyRnBuZyJ9.eMIRRpnorNIDKratDZumAwJxoPublLDkEbO3XWjhiW4)
