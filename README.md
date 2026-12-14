# US SEC EDGAR Filings, Financials & Insider Trade Intel (MCP)

[![Run on Apify](https://apify.com/actor-badge?actor=solid_solifuge/us-sec-edgar-filings-insider-intel)](https://apify.com/solid_solifuge/us-sec-edgar-filings-insider-intel)

Official, **100% Zero-Copyright-Risk SEC EDGAR Scraper & Financial API** directly from the **U.S. Securities and Exchange Commission (SEC EDGAR)** — covering **10,000+ U.S. public companies** with zero API keys and zero headless browser overhead.

Built for **AI Agents, MCP servers (Claude Desktop / Cursor / LangChain / CrewAI), quantitative researchers, Form 4 insider trading monitors, and automated equity research workflows**.

---

## Key Features

- **Universal US Ticker & CIK Resolution:** Pass any US stock ticker (`NVDA`, `AAPL`, `TSLA`, `MSFT`, `PLTR`, `SMCI`) or 10-digit SEC CIK number.
- **Official SEC Filings (`8-K`, `10-K`, `10-Q`, `Form 4`, `S-1`, `13F-HR`):** Returns recent filings with exact filing dates, report dates, accession numbers, item codes, and direct clickable `sec.gov` document URLs.
- **Form 4 Insider Trading Tracker:** Automatically counts executive & director Form 4 insider filings over the last 90 days and returns direct links to recent disclosures.
- **Official SEC XBRL Financials (`companyfacts`):** Extracts latest reported **Revenue**, **Net Income**, **Cash & Equivalents**, **Total Assets**, **Total Liabilities**, **Stockholders' Equity**, and **Diluted EPS** directly from official `us-gaap` XBRL filings.
- **AI-Ready Executive Briefing (`aiSummaryEn`):** Every company record includes a concise, factual English briefing ready for LLM/MCP context injection.
- **SEC Fair-Access Compliant:** Built-in descriptive `User-Agent` header and polite request pacing (< 10 req/sec).

---

## Example Input

```json
{
  "tickers": ["NVDA", "AAPL", "PLTR"],
  "formTypes": ["8-K", "10-K", "10-Q", "4"],
  "maxFilingsPerCompany": 15,
  "includeFinancials": true
}
```

## Example Output (JSON)

```json
{
  "ticker": "NVDA",
  "cik": "0001045810",
  "companyName": "NVIDIA CORP",
  "sicDescription": "SEMICONDUCTORS & RELATED DEVICES",
  "insiderForm4Count90d": 24,
  "financials": {
    "revenueUsd": 130497000000,
    "netIncomeUsd": 72880000000,
    "cashAndEquivalentsUsd": 8589000000,
    "totalAssetsUsd": 111601000000,
    "dilutedEpsUsd": 2.94
  },
  "recentFilings": [
    {
      "form": "4",
      "filingDate": "2026-12-10",
      "documentUrl": "https://www.sec.gov/Archives/edgar/data/1045810/..."
    }
  ],
  "aiSummaryEn": "NVIDIA CORP (NVDA, CIK 0001045810): Latest annual revenue $130.50B, net income $72.88B, diluted EPS $2.94. 24 Form 4 insider filings in the last 90 days."
}
```

---

## Connect via Apify MCP (Claude Desktop / Cursor)

```json
{
  "mcpServers": {
    "apify": {
      "url": "https://mcp.apify.com/?actors=solid_solifuge/us-sec-edgar-filings-insider-intel",
      "headers": {
        "Authorization": "Bearer YOUR_APIFY_API_TOKEN"
      }
    }
  }
}
```

Ask your AI agent: *"Pull NVDA and PLTR latest 10-Q financials and Form 4 insider trading filings from SEC EDGAR."*

---

## Use Cases

- **AI Equity Research Agents:** Feed verified SEC XBRL numbers and `8-K` material events directly into Claude/GPT without hallucinations.
- **Insider Trading Alerts:** Monitor `Form 4` executive buys/sells across a watchlist on a daily schedule.
- **Quant & Fundamental Screening:** Extract standardized `us-gaap` financials without expensive Bloomberg/FactSet licenses.

---

## Pricing (Pay Per Event)

| Event | Price | Example Cost |
| --- | --- | --- |
| `sec-company-lookup` | **$0.02 / company** | **$20 per 1,000 companies** |

---

## FAQ

- **Do I need an SEC API key?** No. This Actor queries official SEC EDGAR public JSON endpoints with full Fair-Access compliance.
- **How fast is it?** Typically 1–3 seconds per company with zero browser overhead.
