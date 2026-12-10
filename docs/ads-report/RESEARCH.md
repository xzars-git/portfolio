# Ads Report: research notes

Date: 2026-12-10. Purpose: the evidence for the theory section (section 5), the benchmarks in the rule engine, and the Meta API fields.
**Confidence:** **P** = primary source (the author or the platform), **S** = secondary summary. Anything marked **verify** must be checked against the primary page before it is published.

---

## 1. Theories for section 5

### T1. AIDA (Attention → Interest → Desire → Action)
- **What it says:** an ad moves people through 4 steps. A good ad wins attention first, then interest, then desire, and then asks for one action.
- **Attribution (important to state honestly):**
  - It is usually credited to E. St. Elmo Lewis (around 1898). That credit became common after E. K. Strong's 1925 book.
  - A 2024 paper (Iwamoto, *Japan Marketing History Review*) argues the evidence for Lewis is weak, and it credits Arthur F. Sheldon.
  - The report should say "commonly attributed to Lewis; origin disputed".
- **Sources:**
  - [Wikipedia: AIDA (marketing)](https://en.wikipedia.org/wiki/AIDA_(marketing)) (S)
  - [Iwamoto 2024, J-STAGE](https://www.jstage.jst.go.jp/article/jmhr/3/2/3_150/_article/-char/en) (P, academic)
- **Use in the report:** map metrics to steps:
  - Attention = impressions and thumb-stop (CTR)
  - Interest = link clicks
  - Desire = landing page views and time on page
  - Action = Lead or Contact

### T2. See–Think–Do–Care (Avinash Kaushik, 2013)
- **What it says:** group your audience by intent, not by funnel position.
  - **See:** everyone who could care.
  - **Think:** people considering a choice.
  - **Do:** people ready to act.
  - **Care:** existing customers.
  - Each stage needs different content and different metrics.
- **Sources:**
  - [Kaushik, Occam's Razor blog](https://www.kaushik.net/avinash/see-think-do-care-win-content-marketing-measurement/) (P, **verify** the stage definitions)
  - [Oklahoma State open textbook chapter](https://open.library.okstate.edu/introtosocialmedia/chapter/winning-combo-content-marketing-and-measurement-the-see-think-do-care-framework/) (S)
- **Use:** classify each campaign's objective. For example, a recruiter test = **See/Think**, so judge it on CTR and LPV, not on hires.

### T3. Marketing funnel (TOFU / MOFU / BOFU)
- **What it says:** the classic narrowing funnel: awareness → consideration → conversion. Every step loses people.
- **Source:** [PushON: See Think Do Care vs the funnel](https://www.pushon.co.uk/blog/see-think-do-care-vs-the-marketing-funnel) (S)
- **Use:** the drop-off chart in section 2 and the "metric tree".

### T4. Meta learning phase
- **What it says:**
  - After launch or a significant edit, delivery is unstable while Meta "learns".
  - An ad set exits the phase after about **50 optimisation events within 7 days**. Below that, it shows **Learning limited**.
  - Significant edits (audience, creative, optimisation event, budget changes of more than about 20%) reset learning.
- **Sources (all S, the official page wasn't reached in search, so **verify**):**
  - Official page to verify: Meta Business Help Center, "About the learning phase"
  - [Jon Loomer: 10 or 50 events?](https://www.jonloomer.com/learning-phase/)
  - [WordStream: Facebook learning phase](https://wordstream.com/blog/facebook-learning-phase)
- **Use:**
  - A rule: if optimisation events are below 50 in 7 days, add an insight: "results are from the learning phase, so they are unstable".
  - Our test: 61 LPV in 2 days (snapshot of 10 Dec), so it plausibly exited learning. Meta returned no `learning_stage_info` for the ad set (see A3), so the report calls this an estimate.

### T5. Ad fatigue and frequency
- **What it says:** when the same people see an ad too often, CTR falls and cost per result rises.
  - Ads Manager can label an ad "Creative limited" or "Creative fatigue". Both compare the ad's cost per result with its own past. "Creative fatigue" means it is at least 2× its past level, and "Creative limited" means it is higher, but less than 2× (S, checked 2026-12-10).
  - There is no frequency cutoff. The Jon Loomer page says no frequency is good or bad in itself. (An earlier draft of these notes said "about 2.5 for cold audiences". The cited page doesn't support that, so it was removed.)
- **Sources:**
  - [Jon Loomer: creative fatigue](https://www.jonloomer.com/creative-fatigue-meta-ads/) (S)
  - [Jon Loomer pubcast: frequency is not your problem](https://pubcast.jonloomer.com/frequency-is-not-your-problem/) (S)
- **Use:** with 3 or more days of data, flag fatigue when the cost per result in the later days is at least 2× the earlier days (Meta's own definition). Frequency alone is described, never judged.

### T6. Attribution windows
- **What it says:** a conversion is credited to the ad if it happens within the window. Meta's default is **7-day click + 1-day view**, plus a 1-day engage-through.
  - Reported (S, **verify**): from January 2026, the Insights API no longer returns the 7-day and 28-day view windows.
- **Sources:**
  - [Jon Loomer: Meta ads attribution 2026](https://www.jonloomer.com/meta-ads-attribution-2026/) (S)
  - [Coupler docs: attribution settings](https://docs.coupler.io/sources/category/ppc/facebook-ads/best-practices/how-to-define-attribution-settings-for-meta-ads-report) (S)
- **Use:** always show the attribution setting next to conversion numbers. Add a caveat: "view-through conversions may include people who never clicked".

### T7. Message match (ad ↔ landing page)
- **What it says:** the landing page headline and design should repeat the ad's promise. A mismatch makes people leave.
- **Sources:**
  - [Unbounce: why your landing page didn't convert](https://unbounce.com/landing-pages/why-your-landing-page-didnt-convert/) (P, Unbounce)
  - [Leadpages: message match](https://leadpages.com/blog/landing-page-message-match) (S)
- **Use:** evaluation rule. If the LPV rate is high but the lead rate is low, suggest a landing page that matches the meme's promise ("hire me" → a Contact CTA above the fold).

### T8. Sample size and significance
- **What it says:** small samples give noisy rates. Decide the sample size **before** comparing variants, and don't stop a test as soon as it "looks" significant (the peeking problem). The common standard is 95% confidence and 80% power.
- **Sources:**
  - [Evan Miller: How Not To Run an A/B Test](https://www.evanmiller.org/how-not-to-run-an-ab-test.html) (P)
  - [Evan Miller's A/B tools](https://www.evanmiller.org/ab-testing) (P)
- **Use:**
  - The "small sample" insight.
  - A **Wilson 95% confidence interval** shown next to CTR, LPV rate and lead rate. This is plain math in JavaScript, with no library.

### T9. Brand vs activation (Binet & Field, IPA)
- **What it says:** short-term "activation" ads give quick, measurable spikes, and brand-building gives long-term growth. The IPA analysis of 996 campaigns (1980–2010) suggests about **60:40 brand:activation** as a guideline, not a law. The split varies by category.
- **Sources:**
  - [IPA: Les Binet & Peter Field key works](https://ipa.co.uk/knowledge/effectiveness-research-analysis/les-binet-peter-field) (P)
  - [IPA 2024 presentation (PDF)](https://ipa.co.uk/media/14463/long_and_short_of_it_presentation_final_030424.pdf) (P)
  - [Thinkbox summary](https://www.thinkbox.tv/research/thinkbox-research/the-long-and-the-short-of-it) (S)
- **Use:** context in the evaluation section. A Rp50k test is pure activation, so don't judge "personal brand" growth from it.

---

## 2. Benchmarks for the rule engine

| Metric | Value | Source | Notes |
|---|---|---|---|
| Traffic campaign CTR, all industries | **1.93%** (2026), 1.71% (2025) | [WordStream × LocaliQ 2026](https://www.wordstream.com/blog/facebook-ads-benchmarks-2026) (P, industry report), [Search Engine Land](https://searchengineland.com/facebook-ad-costs-fall-as-traffic-and-lead-performance-improves-report-488433) (S) | US data, about 1,800 campaigns. Some cite it as a **median**: **verify**. Also **verify** whether it is link CTR or CTR (all). |
| Traffic CPC | $0.60 (2026) | Same | US. Not comparable with MY/SG in IDR. Show it as context only. |
| Learning phase exit | 50 optimisation events / 7 days | T4 | **verify** on Meta's Help Center |
| Landing page conversion | median about 3–6% | [Unbounce Conversion Benchmark](https://unbounce.com/?p=78503) (P) | For the lead-rate rule |
| Landing page views ÷ link clicks | median 84.5%, middle half 75.2–90.3% | [MHI Media: Meta Ads Funnel Benchmarks 2026](https://mhigrowthengine.com/blog/meta-ads-funnel-benchmarks-2026/) (S, agency data) | 60 direct-to-consumer ecommerce brands, 8 Jan–7 Sep 2026, published 31 Oct 2026. Shops, not portfolio sites. Checked 2026-12-10. For the LPV-rate rule (T3). |

**Done (phase 3):** `rules.js` reads every benchmark from `benchmarks.json`, and each card and insight names its source. Unverified ones say so on the page.

---

## 3. Meta Marketing API (for the reusable data layer)

The API is currently v27.0 (seen in Graph API Explorer). Everything works with the `ads_read` permission.

| Need | Endpoint / fields | Status |
|---|---|---|
| A1 Campaign list | `GET act_{id}/campaigns?fields=id,name,objective,status,effective_status,start_time,stop_time,daily_budget,lifetime_budget` | Known fields, **verify** on v27 |
| A2 Campaign insights | `GET {campaign_id}/insights?fields=spend,impressions,reach,frequency,cpm,ctr,inline_link_clicks,inline_link_click_ctr,cost_per_inline_link_click,actions,cost_per_action_type,date_start,date_stop&date_preset=maximum` | Already works at account level (built in this session) |
| A3 Ad set setup | `GET {campaign_id}/adsets?fields=name,optimization_goal,billing_event,bid_strategy,daily_budget,lifetime_budget,start_time,end_time,targeting,attribution_spec,learning_stage_info,destination_type` | `targeting` has `geo_locations`, `age_min`/`age_max`, `flexible_spec` (interests), `publisher_platforms`, `*_positions`. **verify** `learning_stage_info` |
| A4 Ads + creative | `GET {campaign_id}/ads?fields=name,effective_status,creative{title,body,call_to_action_type,image_url,thumbnail_url,object_story_spec,asset_feed_spec}` | [Ad Creative reference](https://developers.facebook.com/docs/marketing-api/reference/adcreative) (P). `image_url` CDN links can expire, so cache creatives in the repo. |
| A5 Breakdowns | insights + `breakdowns=country` / `publisher_platform,platform_position` / `age,gender` | Country and placement work (live data verified). Age/gender: **verify**. |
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
