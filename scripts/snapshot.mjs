// node scripts/snapshot.mjs [key ...]
// Saves the live report of each Meta campaign in data/campaigns.json (or only the keys given) to data/snapshots/<key>.json:
// the copy the page shows when the API is unavailable. Run it after a campaign ends, check the numbers, then commit.
// Only a complete live report is saved, so a bad moment (API down, rate limit, partial data) never replaces a good snapshot.
// The API is cached for up to an hour, so check "fetched" in the output. REPORT_URL points it at another deployment.
import { readFileSync, writeFileSync } from 'node:fs';

const BASE = process.env.REPORT_URL || 'https://arsenius-portfolio.vercel.app';
const LEAKS = [/EAA[A-Za-z0-9]{30,}/, /act_\d{6,}/, /"account_id"/]; // the same patterns the leak test looks for
const config = JSON.parse(readFileSync(new URL('../data/campaigns.json', import.meta.url), 'utf8'));
const keys = process.argv.slice(2);
const entries = config.campaigns.filter(c => c.platform === 'meta' && (!keys.length || keys.includes(c.key)));
const unknown = keys.filter(k => !entries.some(e => e.key === k));
if (unknown.length) {
  console.error(`Not a Meta campaign in data/campaigns.json: ${unknown.join(', ')}`);
  process.exit(1);
}

let failed = 0;
for (const e of entries) {
  try {
    const res = await fetch(`${BASE}/api/meta?c=${e.key}`, { signal: AbortSignal.timeout(30000) });
    const body = await res.json().catch(() => ({}));
    if (!res.ok || body.source !== 'live') throw new Error(body.error || `HTTP ${res.status}`);
    if (body.warnings?.length) throw new Error(`partial report, missing: ${body.warnings.join(', ')}`);
    const text = `${JSON.stringify({ ...body, source: 'snapshot' }, null, 1)}\n`;
    if (LEAKS.some(re => re.test(text))) throw new Error('the report contains a token or an ad account ID');
    writeFileSync(new URL(`../data/snapshots/${e.key}.json`, import.meta.url), text);
    console.log(`saved ${e.key}: fetched ${body.fetchedAt}, status ${body.status}, ${body.totals?.spend} ${body.currency} spent`);
  } catch (err) {
    failed++;
    console.error(`kept the old snapshot of ${e.key}: ${err.message}`);
  }
}
process.exitCode = failed ? 1 : 0;
