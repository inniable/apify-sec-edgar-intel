import { Actor, log } from 'apify';

// Official SEC EDGAR Fair Access Policy requires a descriptive User-Agent with contact email
const SEC_USER_AGENT = 'USSECFilingsIntelActor/1.0 (neojane2036@gmail.com)';
const SEC_DELAY_MS = 180;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function fetchSecJson(url, timeoutMs = 15000) {
    await sleep(SEC_DELAY_MS);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
        const res = await fetch(url, {
            headers: {
                'User-Agent': SEC_USER_AGENT,
                Accept: 'application/json',
                'Accept-Encoding': 'gzip, deflate',
            },
            signal: controller.signal,
        });
        if (!res.ok) throw new Error(`SEC HTTP ${res.status} for ${url}`);
        return await res.json();
    } finally {
        clearTimeout(timer);
    }
}

function round(val, digits = 2) {
    if (val === null || val === undefined || Number.isNaN(Number(val))) return null;
    const p = 10 ** digits;
    return Math.round(Number(val) * p) / p;
}

function padCik(cik) {
    return String(cik).replace(/\D/g, '').padStart(10, '0');
}

function buildFilingUrl(cik10, accessionNumber, primaryDocument) {
    const cikNum = String(Number(cik10));
    const accNoDash = String(accessionNumber || '').replace(/-/g, '');
    if (!accNoDash) return `https://www.sec.gov/edgar/browse/?CIK=${cik10}`;
    if (primaryDocument) {
        return `https://www.sec.gov/Archives/edgar/data/${cikNum}/${accNoDash}/${primaryDocument}`;
    }
    return `https://www.sec.gov/Archives/edgar/data/${cikNum}/${accNoDash}/${accessionNumber}-index.htm`;
}

function pickLatestXbrlFact(usGaap, tagCandidates, unit = 'USD', preferAnnual = false) {
    if (!usGaap) return null;
    let best = null;
    for (const tag of tagCandidates) {
        const series = usGaap?.[tag]?.units?.[unit];
        if (!Array.isArray(series) || series.length === 0) continue;

        const valid = series.filter((item) => {
            if (typeof item.val !== 'number') return false;
            if (!['10-K', '10-Q', '20-F', '40-F'].includes(item.form)) return false;
            if (preferAnnual && !['10-K', '20-F', '40-F'].includes(item.form)) return false;
            return true;
        });

        // Sort by period end date desc, then filed date desc
        valid.sort((a, b) => String(b.end || '').localeCompare(String(a.end || '')) || String(b.filed || '').localeCompare(String(a.filed || '')));
        if (valid[0]) {
            if (!best || String(valid[0].end || '') > String(best.end || '')) {
                best = { ...valid[0], tag };
            }
        }
    }
    return best;
}

function extractCoreFinancials(companyFacts) {
    const usGaap = companyFacts?.facts?.['us-gaap'] || companyFacts?.facts?.['ifrs-full'];
    if (!usGaap) return null;

    // Prefer latest annual (10-K) for Revenue & Net Income so figures represent full-year scale; fallback to 10-Q
    const revAnnual =
        pickLatestXbrlFact(
            usGaap,
            ['RevenueFromContractWithCustomerExcludingAssessedTax', 'Revenues', 'SalesRevenueNet', 'RevenueFromContractWithCustomerIncludingAssessedTax'],
            'USD',
            true,
        ) ||
        pickLatestXbrlFact(
            usGaap,
            ['RevenueFromContractWithCustomerExcludingAssessedTax', 'Revenues', 'SalesRevenueNet'],
            'USD',
            false,
        );

    const netIncomeAnnual =
        pickLatestXbrlFact(usGaap, ['NetIncomeLoss', 'ProfitLoss'], 'USD', true) ||
        pickLatestXbrlFact(usGaap, ['NetIncomeLoss', 'ProfitLoss'], 'USD', false);

    // Balance sheet items: latest point-in-time (10-Q or 10-K)
    const cash = pickLatestXbrlFact(
        usGaap,
        ['CashAndCashEquivalentsAtCarryingValue', 'CashCashEquivalentsRestrictedCashAndRestrictedCashEquivalents', 'Cash'],
        'USD',
        false,
    );
    const assets = pickLatestXbrlFact(usGaap, ['Assets'], 'USD', false);
    const liabilities = pickLatestXbrlFact(usGaap, ['Liabilities'], 'USD', false);
    const equity = pickLatestXbrlFact(
        usGaap,
        ['StockholdersEquity', 'StockholdersEquityIncludingPortionAttributableToNoncontrollingInterest'],
        'USD',
        false,
    );
    const eps =
        pickLatestXbrlFact(usGaap, ['EarningsPerShareDiluted'], 'USD/shares', true) ||
        pickLatestXbrlFact(usGaap, ['EarningsPerShareDiluted'], 'USD/shares', false);

    return {
        revenueUsd: revAnnual?.val ?? null,
        revenueBillionUsd: revAnnual ? round(revAnnual.val / 1e9, 2) : null,
        revenuePeriodEnd: revAnnual?.end ?? null,
        revenueForm: revAnnual?.form ?? null,
        netIncomeUsd: netIncomeAnnual?.val ?? null,
        netIncomeBillionUsd: netIncomeAnnual ? round(netIncomeAnnual.val / 1e9, 2) : null,
        cashUsd: cash?.val ?? null,
        cashBillionUsd: cash ? round(cash.val / 1e9, 2) : null,
        totalAssetsBillionUsd: assets ? round(assets.val / 1e9, 2) : null,
        totalLiabilitiesBillionUsd: liabilities ? round(liabilities.val / 1e9, 2) : null,
        stockholdersEquityBillionUsd: equity ? round(equity.val / 1e9, 2) : null,
        epsDilutedUsd: eps ? round(eps.val, 2) : null,
        balanceSheetDate: cash?.end || assets?.end || null,
    };
}

function buildAiSummary(record) {
    const fin = record.financials || {};
    const finBits = [
        fin.revenueBillionUsd !== null && fin.revenueBillionUsd !== undefined
            ? `Revenue $${fin.revenueBillionUsd}B (${fin.revenueForm || 'latest'})`
            : null,
        fin.netIncomeBillionUsd !== null && fin.netIncomeBillionUsd !== undefined
            ? `Net Income $${fin.netIncomeBillionUsd}B`
            : null,
        fin.cashBillionUsd !== null && fin.cashBillionUsd !== undefined ? `Cash $${fin.cashBillionUsd}B` : null,
        fin.epsDilutedUsd !== null && fin.epsDilutedUsd !== undefined ? `Diluted EPS $${fin.epsDilutedUsd}` : null,
    ].filter(Boolean);

    const latestPart = record.latestFiling
        ? `Latest filing: ${record.latestFiling.form} on ${record.latestFiling.filingDate}.`
        : 'No matching recent filings found.';

    const insiderPart = `Insider Form 4 filings (last 90d): ${record.insiderActivity.form4CountLast90Days}.`;

    return `${record.companyName} (${record.ticker}, CIK ${record.cik}) — ${record.sicDescription || 'US Public Company'}. ${
        finBits.length ? `${finBits.join(' | ')}. ` : ''
    }${latestPart} ${insiderPart}`;
}

await Actor.init();

try {
    const input = (await Actor.getInput()) || {};
    const tickers = Array.isArray(input.tickers) && input.tickers.length > 0 ? input.tickers : ['NVDA', 'AAPL', 'TSLA'];
    const formTypes = Array.isArray(input.formTypes) && input.formTypes.length > 0
        ? input.formTypes.map((f) => String(f).toUpperCase().trim())
        : ['8-K', '10-K', '10-Q', '4'];
    const maxFilingsPerCompany = Number(input.maxFilingsPerCompany) || 15;
    const includeFinancials = input.includeFinancials !== false;

    log.info(`Starting US SEC EDGAR Filings & Insider Intel for ${tickers.length} ticker(s) | forms=${formTypes.join(',')}`);

    // Load official SEC Ticker -> CIK map once per run
    const tickerMapRaw = await fetchSecJson('https://www.sec.gov/files/company_tickers.json');
    const tickerToEntry = new Map();
    for (const entry of Object.values(tickerMapRaw || {})) {
        if (entry?.ticker && entry?.cik_str) {
            tickerToEntry.set(String(entry.ticker).toUpperCase(), {
                ticker: String(entry.ticker).toUpperCase(),
                cik10: padCik(entry.cik_str),
                title: entry.title,
            });
        }
    }

    const cutoff90dIso = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

    for (const rawTicker of tickers) {
        const cleanInput = String(rawTicker || '').trim().toUpperCase();
        if (!cleanInput) continue;

        try {
            let cik10 = null;
            let resolvedTicker = cleanInput;
            if (/^\d{1,10}$/.test(cleanInput)) {
                cik10 = padCik(cleanInput);
            } else {
                const match = tickerToEntry.get(cleanInput);
                if (match) {
                    cik10 = match.cik10;
                    resolvedTicker = match.ticker;
                }
            }

            if (!cik10) {
                await Actor.pushData({
                    ticker: cleanInput,
                    status: 'NOT_FOUND',
                    error: `Ticker "${cleanInput}" was not found in official SEC EDGAR company_tickers.json.`,
                    fetchedAtUtc: new Date().toISOString(),
                });
                continue;
            }

            // 1. Fetch official submissions JSON
            const sub = await fetchSecJson(`https://data.sec.gov/submissions/CIK${cik10}.json`);
            const recent = sub?.filings?.recent || {};
            const forms = recent.form || [];
            const filingDates = recent.filingDate || [];
            const reportDates = recent.reportDate || [];
            const accNums = recent.accessionNumber || [];
            const primaryDocs = recent.primaryDocument || [];
            const primaryDescs = recent.primaryDocDescription || [];
            const itemsList = recent.items || [];

            const matchedFilings = [];
            const recentForm4 = [];
            let form4CountLast90Days = 0;

            for (let i = 0; i < forms.length; i++) {
                const form = String(forms[i] || '').toUpperCase();
                const fDate = filingDates[i] || null;

                if (form === '4' || form === '4/A') {
                    if (fDate && fDate >= cutoff90dIso) {
                        form4CountLast90Days += 1;
                    }
                    if (recentForm4.length < 10) {
                        recentForm4.push({
                            form,
                            filingDate: fDate,
                            accessionNumber: accNums[i],
                            url: buildFilingUrl(cik10, accNums[i], primaryDocs[i]),
                        });
                    }
                }

                if (matchedFilings.length < maxFilingsPerCompany && formTypes.includes(form)) {
                    matchedFilings.push({
                        form,
                        filingDate: fDate,
                        reportDate: reportDates[i] || null,
                        accessionNumber: accNums[i],
                        description: primaryDescs[i] || form,
                        items: Array.isArray(itemsList[i]) ? itemsList[i] : itemsList[i] ? [itemsList[i]] : [],
                        url: buildFilingUrl(cik10, accNums[i], primaryDocs[i]),
                    });
                }
            }

            // 2. Optionally fetch official XBRL core financials
            let financials = null;
            if (includeFinancials) {
                try {
                    const facts = await fetchSecJson(`https://data.sec.gov/api/xbrl/companyfacts/CIK${cik10}.json`, 20000);
                    financials = extractCoreFinancials(facts);
                } catch (err) {
                    log.warning(`XBRL companyfacts unavailable for ${resolvedTicker} (${cik10}): ${err.message}`);
                }
            }

            const record = {
                ticker: (sub.tickers && sub.tickers[0]) || resolvedTicker,
                cik: cik10,
                status: 'OK',
                companyName: sub.name || resolvedTicker,
                sic: sub.sic || null,
                sicDescription: sub.sicDescription || null,
                exchanges: sub.exchanges || [],
                fiscalYearEnd: sub.fiscalYearEnd || null,
                stateOfIncorporation: sub.stateOfIncorporation || null,
                financials,
                insiderActivity: {
                    form4CountLast90Days,
                    recentForm4Filings: recentForm4.slice(0, 5),
                },
                latestFiling: matchedFilings[0] || null,
                recentFilings: matchedFilings,
                aiSummaryEn: '',
                sources: {
                    secEdgarCompanyPage: `https://www.sec.gov/edgar/browse/?CIK=${cik10}`,
                    secSubmissionsApi: `https://data.sec.gov/submissions/CIK${cik10}.json`,
                },
                fetchedAtUtc: new Date().toISOString(),
            };

            record.aiSummaryEn = buildAiSummary(record);
            await Actor.pushData(record);

            // Pay-per-event monetization hook ($0.02 per company lookup)
            try {
                if (typeof Actor.charge === 'function') {
                    await Actor.charge({ eventName: 'sec-company-lookup', count: 1 });
                }
            } catch (chargeErr) {
                log.debug(`Actor.charge skipped (local/non-PPE): ${chargeErr.message}`);
            }

            log.info(
                `Fetched ${record.companyName} (${record.ticker}): ${matchedFilings.length} filings | Form 4 (90d)=${form4CountLast90Days}`,
            );
        } catch (err) {
            log.error(`Failed processing "${cleanInput}": ${err.message}`);
            await Actor.pushData({
                ticker: cleanInput,
                status: 'ERROR',
                error: err.message,
                fetchedAtUtc: new Date().toISOString(),
            });
        }
    }
} finally {
    await Actor.exit();
}
