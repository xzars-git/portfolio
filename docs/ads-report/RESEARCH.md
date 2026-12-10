# Ads Report: research notes

Date: 2026-12-10. Purpose: the evidence for the theory section (section 5), the benchmarks in the rule engine, and the Meta API fields.
**Confidence:** **P** = primary source (the author or the platform), **S** = secondary summary. Every claim used on the page was checked against its source in phase 5 (2026-12-11). Corrections are noted where they were made.

---

## 1. Theories for section 5

The cards themselves live in `assets/js/report/theory.js` (Theory tab). Every source below was opened and checked on **2026-12-11**
unless another date is given. Pages that could not be opened were dropped, not kept as unchecked.

### T1. AIDA (Attention → Interest → Desire → Action)
- **What it says:** an ad moves people through 4 steps. A good ad wins attention first, then interest, then desire, and then asks for one action.
- **Origin (stated honestly on the page):**
  - Commonly attributed to E. St. Elmo Lewis. Wikipedia (S) notes that an earlier three-step formula appeared anonymously in *Printers' Ink* in 1898, and that the acronym AIDA first appeared in 1921.
  - Akinori Iwamoto (2024), *The origin of AIDA*, Japan Marketing History Review 3(2), pp. 150–166 (P): the evidence for Lewis is weak; Frank H. Dukesmith and Arthur Frederick Sheldon formulated it.
- **Sources:**
  - [Iwamoto 2024, J-STAGE](https://www.jstage.jst.go.jp/article/jmhr/3/2/3_150/_article/-char/en) (P, academic)
  - [Wikipedia: AIDA (marketing)](https://en.wikipedia.org/wiki/AIDA_(marketing)) (S)
- **Use in the report:** Attention = impressions, Interest = link clicks, Desire = landing page views, Action = leads or contacts.

### T2. See–Think–Do–Care (Avinash Kaushik)
- **What it says:** group your audience by intent, not by funnel position.
  - **See:** the largest addressable qualified audience, with no commercial intent yet.
  - **Think:** weak commercial intent.
  - **Do:** strong commercial intent, close to buying.
  - **Care:** customers who bought more than once (no fixed number).
  - Each stage needs its own content and its own metrics.
- **Source:** [Kaushik, Occam's Razor, 6 Jul 2015](https://www.kaushik.net/avinash/see-think-do-care-win-content-marketing-measurement/) (P). The Oklahoma State textbook chapter returned 403 and was dropped.
- **Use:** classify each campaign's objective. For example, a traffic campaign = **See/Think**, so judge it on link clicks and landing page views, not on hires. The objective → stage mapping is this report's own reading.

### T3. Marketing funnel (TOFU / MOFU / BOFU)
- **What it says:** the classic narrowing funnel. Every step loses people.
- **Sources:**
  - [PushON (11 Jan 2022): See Think Do Care vs the funnel](https://www.pushon.co.uk/blog/see-think-do-care-vs-the-marketing-funnel) (S). It uses its own stage names (interest, intent and evaluation, purchase).
  - The MHI Media funnel benchmarks, see §2 (S).
- **Use:** the chain in Results, and the step the next test goes to.

### T4. Meta learning phase
- **What it says (Meta, P):**
  - After a new ad set or a significant edit, the delivery system explores how to deliver it, so results are less stable and the CPA is usually higher.
  - Ad sets usually exit after about 50 results in the week after the last significant edit. Otherwise the status is **Learning limited**.
  - Meta advises against frequent budget changes, which can restart learning. This page gives **no % threshold**. (An earlier draft said "more than about 20%". That came from secondary sources and was removed.)
- **Source:** [Meta Business Help Center: About the learning phase](https://www.facebook.com/business/help/112167992830700) (P). The Jon Loomer page returned 403 and was dropped.
- **Use:** if results are below 50 in the first 7 days, the insight says the results come from the learning phase. When Meta reports `learning_stage_info`, that wins; otherwise the report labels its estimate.

### T5. Ad fatigue and frequency
- **What it says:** when the same people see an ad too often, they engage less and cost per result rises.
  - **Meta (P):** Ads Manager shows **Creative limited** when cost per result is higher than for ads you ran in the past but less than twice as much, and **Creative fatigue** at twice or more. Meta compares with **past ads**, and also counts exposures of the same image or video in other campaigns.
  - There is no frequency cutoff. Jon Loomer (S) advises against relying on a fixed threshold without context.
- **Sources:**
  - [Meta: About creative fatigue recommendations](https://www.facebook.com/business/help/1346816142327858) (P)
  - [Jon Loomer (15 Sep 2025): creative fatigue](https://www.jonloomer.com/creative-fatigue-meta-ads/) (S)
  - [Jon Loomer pubcast (24 Sep 2025): frequency is not your problem](https://pubcast.jonloomer.com/frequency-is-not-your-problem/) (S)
- **Use:** with 3 or more days of data, flag fatigue when the cost per result in the later days is at least 2× the earlier days. This applies Meta's 2× line to the ad's own days, and the insight says so. Frequency alone is described, never judged.

### T6. Attribution windows
- **What it says (Meta, P):** for website and in-store conversions, the standard settings are click-through 1 or 7 days after a **link** click, view-through 1 day after an impression, and engage-through 1 day after a non-link click (or a 5-second video play).
  - Jon Loomer (S, 10 Mar 2026): the default is 7-day click, 1-day engage-through and 1-day view. 28-day click is no longer available for optimisation. In March 2026, click-through was redefined as link clicks only.
  - **Removed:** an earlier draft said "from January 2026 the Insights API no longer returns the 7-day and 28-day view windows". No source supports it (checked: Jon Loomer, the Graph API changelog and the Marketing API changelog), so it is gone.
- **Sources:**
  - [Meta: About attribution models and settings](https://www.facebook.com/business/help/460276478298895) (P)
  - [Jon Loomer: Meta ads attribution 2026](https://www.jonloomer.com/meta-ads-attribution-2026/) (S)
- **Use:** always show the attribution setting next to conversion numbers, and say that a view window can count people who never clicked.

### T7. Message match (ad ↔ landing page)
- **What it says:** the landing page should repeat the ad's offer and wording. If visitors can't find what the ad promised, they leave. Unbounce adds that a purely visual mismatch generally won't stop a conversion, and Leadpages says it doesn't mean robotic keyword repetition.
- **Sources:**
  - [Unbounce (Amy Hebdon, 15 May 2019): why your landing page didn't convert](https://unbounce.com/landing-pages/why-your-landing-page-didnt-convert/) (P, the author's own article)
  - [Leadpages (29 Jun 2026): message match](https://leadpages.com/blog/landing-page-message-match) (S)
- **Use:** if the LPV rate is high but contacts are low, suggest a page that repeats the ad's promise ("hire me") with one contact button above the fold.

### T8. Sample size and significance
- **What it says:** small samples give noisy rates. Fix the sample size **before** the test, because repeated significance testing ("peeking") increases false positives. The common standard is 95% confidence and 80% power.
- **Sources:**
  - [Evan Miller (2010, updated 2013): How Not To Run an A/B Test](https://www.evanmiller.org/how-not-to-run-an-ab-test.html) (P)
  - [Evan Miller: sample size calculator](https://www.evanmiller.org/ab-testing/sample-size.html) (P). It takes a relative or absolute minimum detectable effect, power and significance. `scripts/report.test.mjs` checks our formula against his 20% → 25% example.
- **Use:** the small-sample insight, Wilson 95% intervals on every rate, and the next test's size.

### T9. Brand vs activation (Binet & Field, IPA)
- **What it says:** short-term "activation" ads give quick, measurable responses, and brand building grows sales over the long term.
  - Thinkbox (S): *The Long and the Short of It* examines about **1,000 campaigns** from over 30 years of IPA data, and recommends **at least 60%** of the budget for brand-building media. The IPA calls this the "60:40 rule". It is a guideline, not a law.
  - The IPA (P) dates the book November 2013, and lists a later report, *Effectiveness in Context* (2018), which found that the best mix differs with brand type and context.
  - **Corrected:** an earlier draft said "996 campaigns, 1980–2010" and "the split varies by category". Neither page states those, so they were replaced.
- **Sources:**
  - [IPA: Les Binet & Peter Field key works](https://ipa.co.uk/knowledge/effectiveness-research-analysis/les-binet-peter-field) (P)
  - [Thinkbox: The Long and the Short of It](https://www.thinkbox.tv/research/thinkbox-research/the-long-and-the-short-of-it) (S)
- **Use:** context in the evaluation section. A Rp50k test is pure activation, so don't judge "personal brand" growth from it.

---

## 2. Benchmarks for the rule engine

| Metric | Value | Source | Notes |
|---|---|---|---|
| Traffic campaign CTR, all industries | **1.93%** median (2026), 1.71% (2025) | [WordStream × LocaliQ 2026](https://www.wordstream.com/blog/facebook-ads-benchmarks-2026) (P, industry report, last updated 15 Sep 2026) | 1,377 US traffic campaigns, 1 Apr 2025 to 30 Jun 2026. The report's "averages" are medians. It does **not** say whether CTR is link CTR or CTR (all), so the comparison with link CTR is a rough guide. Checked 2026-12-11. |
| Traffic CPC | $0.60 median (2026) | Same | US prices. Not comparable with MY/SG prices in IDR. Context only. |
| Leads campaigns (not used yet) | CTR 2.70%, conversion rate 8.54%, CPL $27.39 (medians) | Same | 452 US leads campaigns, same dates. |
| Learning phase exit | about 50 results in the week after the last significant edit | [Meta Business Help Center](https://www.facebook.com/business/help/112167992830700) (P) | Checked 2026-12-11. |
| Landing page conversion | median **6.6%** across all industries; industry medians **3.8–12.3%** | [Unbounce Conversion Benchmark Report 2024](https://unbounce.com/conversion-benchmark-report/) (P) | 41,000+ landing pages and 57M+ conversions, all traffic sources. The old "3–6%" matched no figure on the page and was replaced. Used for the lead-rate rule. Checked 2026-12-11. |
| Landing page views ÷ link clicks | median 84.5%, middle half 75.2–90.3% | [MHI Media: Meta Ads Funnel Benchmarks 2026](https://mhigrowthengine.com/blog/meta-ads-funnel-benchmarks-2026/) (S, agency data) | 60 direct-to-consumer ecommerce brands, 8 Jan–7 Sep 2026, published 31 Oct 2026. Shops, not portfolio sites. Checked 2026-12-10. For the LPV-rate rule (T3). |

**Done (phase 5):** every benchmark in `benchmarks.json` is `verified: true` with a `checked` date. If an unchecked one is added later, the page says "not yet checked against the original report".

---

## 3. Meta Marketing API (for the reusable data layer)

The API is currently v27.0 (seen in Graph API Explorer). Everything works with the `ads_read` permission.

| Need | Endpoint / fields | Status |
|---|---|---|
| A1 Campaign list | `GET act_{id}/campaigns?fields=id,name,objective,status,effective_status,start_time,stop_time,daily_budget,lifetime_budget` | Known fields, **verify** on v27 |
| A2 Campaign insights | `GET {campaign_id}/insights?fields=spend,impressions,reach,frequency,cpm,ctr,inline_link_clicks,inline_link_click_ctr,cost_per_inline_link_click,actions,cost_per_action_type,date_start,date_stop&date_preset=maximum` | Already works at account level (built in this session) |
| A3 Ad set setup | `GET {campaign_id}/adsets?fields=name,optimization_goal,billing_event,bid_strategy,daily_budget,lifetime_budget,start_time,end_time,targeting,attribution_spec,learning_stage_info,destination_type` | `targeting` has `geo_locations`, `age_min`/`age_max`, `flexible_spec` (interests), `publisher_platforms`, `*_positions`. **verify** `learning_stage_info` |
| A4 Ads + creative | `GET {campaign_id}/ads?fields=name,effective_status,creative{title,body,call_to_action_type,image_url,thumbnail_url,object_story_spec,asset_feed_spec}` | [Ad Creative reference](https://developers.facebook.com/docs/marketing-api/reference/adcreative) (P). `image_url` CDN links can expire, so cache creatives in the repo. |
| A5 Breakdowns | insights + `breakdowns=country` / `publisher_platform,platform_position` / `age,gender` | Country, placement and age/gender all work on live data (the snapshot has all three). |
| A6 Daily series | insights + `time_increment=1` | For the fatigue rule and the daily chart |
| A7 Ad review status | `effective_status`, `ad_review_feedback` on ads | Optional |

**Verified live (2026-12-10, v27.0, campaign "Meme – Why hire me – v1"):** A1–A6 all work with `ads_read`, including `attribution_setting`, `outbound_clicks`, the `age,gender` and hourly breakdowns, ad-level rankings, `adimages` → `permalink_url`, and `/{adset}/targetingsentencelines`.
- **Action types:** `landing_page_view`, `offsite_conversion.fb_pixel_lead` (= `lead`), `offsite_conversion.fb_pixel_view_content`. No Contact event has fired yet, so its action type name is still unconfirmed.
- **`learning_stage_info`** is a valid field, but it returned nothing for this Traffic / landing-page-view ad set.
- **Attribution differs:** the ad set setting is **1-day click**, while the insights numbers use **7-day click + 1-day view** (`1d_view_7d_click`). Show both.
- **Advantage+ audience was ON:**
  - Age 25 is a hard minimum, the maximum is 65, and 25–55 is only a suggestion (`age_range`).
  - The 12 recruiter and HR job titles were suggestions too, and the age breakdown shows delivery to people aged 55+.
- **The placement image rule** without `publisher_platforms` is the default image (1:1). 9:16 → Stories, Reels and WhatsApp Status; 1.91:1 → the right column.
- **Breakdown rows can show more LPV than link clicks** (25–34 female: 10 clicks, 11 LPV), probably because of attribution. Rates per row need a cap.
- **Rate limit:** development-tier apps hit the limit after about 15–20 uncached reports in a few minutes (`rate_limited`). It cleared within about 10 minutes.

---

## 4. Glossary seed (plain-language tooltips)

Each term has a plain meaning, a formula (if any), why it matters, and the Meta API field name.

- **Delivery:**
  - impressions
  - reach
  - frequency
  - CPM
- **Clicks:**
  - link clicks (`inline_link_clicks`)
  - clicks (all)
  - CTR (all)
  - link CTR
  - CPC
- **Site:**
  - landing page view (`landing_page_view`)
  - LPV rate
  - cost per LPV
  - bounce
- **Pixel:**
  - Pixel
  - event
  - ViewContent
  - Lead
  - Contact
  - conversion
  - conversion rate
  - cost per result
- **Setup:**
  - objective
  - optimisation goal
  - ad set
  - campaign
  - placement
  - Advantage+
  - targeting
  - interest targeting
  - budget (daily / lifetime)
  - prepaid balance
- **Theory and stats:**
  - attribution window
  - view-through
  - learning phase
  - Learning limited
  - ad fatigue
  - creative fatigue
  - sample size
  - confidence interval
  - A/B test
  - message match
  - funnel
  - AIDA
  - TOFU/MOFU/BOFU
- **TikTok:**
  - video view
  - profile view
  - like rate
  - Promote
  - Pangle
  - Smart+
- **Other:**
  - UTM
  - CTA
  - safe zone
