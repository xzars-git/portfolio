// Vercel serverless function: reads Meta Ads insights with a server-side token.
// Env: META_ACCESS_TOKEN (ads_read), META_AD_ACCOUNT_ID (act_123... or 123...), optional META_API_VERSION.
// The token never reaches the browser. Responses are cached at the edge for 1 hour.

const pick = (actions, match) =>
  (actions || []).filter(a => match.some(m => a.action_type === m || a.action_type.endsWith(m)))
    .reduce((n, a) => Math.max(n, Number(a.value) || 0), 0);

const row = r => ({
  spend: Number(r.spend) || 0,
  impressions: Number(r.impressions) || 0,
  reach: Number(r.reach) || 0,
  linkClicks: Number(r.inline_link_clicks) || 0,
  lpv: pick(r.actions, ['landing_page_view']),
  viewContent: pick(r.actions, ['fb_pixel_view_content']),
  leads: pick(r.actions, ['fb_pixel_lead']),
  contacts: pick(r.actions, ['fb_pixel_contact', 'contact_total']),
});

export default async function handler(req, res) {
  const token = process.env.META_ACCESS_TOKEN;
  const acct = (process.env.META_AD_ACCOUNT_ID || '').replace(/^act_/, '');
  if (!token || !acct) return res.status(503).json({ error: 'not_configured' });

  const v = process.env.META_API_VERSION || 'v27.0';
  const fields = 'spend,impressions,reach,inline_link_clicks,actions,date_start,date_stop';
  const get = async breakdowns => {
    const q = new URLSearchParams({ fields, date_preset: 'maximum', level: 'account', limit: '50' });
    if (breakdowns) q.set('breakdowns', breakdowns);
    const r = await fetch(`https://graph.facebook.com/${v}/act_${acct}/insights?${q}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const j = await r.json();
    if (!r.ok) throw new Error(j.error?.message || `HTTP ${r.status}`);
    return j.data || [];
  };

  try {
    const [total, country, place] = await Promise.all([get(), get('country'), get('publisher_platform,platform_position')]);
    if (!total.length) return res.status(404).json({ error: 'no_data' });
    const t = total[0];
    res.setHeader('Cache-Control', 's-maxage=3600, stale-while-revalidate=86400');
    return res.json({
      source: 'live',
      fetchedAt: new Date().toISOString(),
      period: { start: t.date_start, end: t.date_stop },
      totals: row(t),
      byCountry: country.map(r => ({ name: r.country, ...row(r) })),
      byPlacement: place.map(r => ({ name: `${r.publisher_platform} · ${String(r.platform_position).replace(/_/g, ' ')}`, ...row(r) })),
    });
  } catch (e) {
    // Don't leak details that could include account info; the page falls back to the snapshot.
    console.error('meta-insights', e.message);
    return res.status(502).json({ error: 'upstream_failed' });
  }
}
