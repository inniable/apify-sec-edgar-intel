# US SEC EDGAR Filings, Financials & Insider Trade Intel (MCP)

Official, **100% Zero-Copyright-Risk** structured JSON intelligence directly from the **U.S. Securities and Exchange Commission (SEC EDGAR)** APIs — covering **10,000+ U.S. public companies** with zero API keys and zero headless browser overhead.

Built for **AI Agents, MCP servers (Claude / LangChain / CrewAI), quantitative researchers, and automated financial workflows**.

---

## Key Features

- **Universal US Ticker & CIK Resolution:** Pass any US public stock ticker (`NVDA`, `AAPL`, `TSLA`, `MSFT`, `PLTR`, `SMCI`, etc.) or 10-digit SEC CIK number.
- **Official SEC Filings (`8-K`, `10-K`, `10-Q`, `Form 4`, `S-1`, `13F-HR`):** Returns recent filings with exact filing dates, report dates, accession numbers, item codes, and direct clickable `sec.gov` document URLs.
- **Insider Trading Activity (`Form 4`):** Automatically counts executive & director Form 4 insider filings over the last 90 days and returns direct links to the most recent Form 4 disclosures.
- **Official SEC XBRL Financials (`companyfacts`):** Extracts latest reported **Revenue**, **Net Income**, **Cash & Equivalents**, **Total Assets**, **Total Liabilities**, **Stockholders' Equity**, and **Diluted EPS** directly from official `us-gaap` XBRL filings.
- **AI-Ready Executive Briefing (`aiSummaryEn`):** Every company record includes a concise, factual English summary ready for immediate LLM/MCP context injection.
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

## Pricing (Pay Per Event)
- **`sec-company-lookup`**: `$0.02` per company lookup (`$20 / 1,000` companies).
