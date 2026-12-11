# Local Business Website Audit & Lead Scorer

An [Apify](https://apify.com) Actor that checks small-business homepages in bulk and tells you which ones a web designer could help most.

Paste in a list of websites, for example from a Google Maps scrape. For each one you get:
- **Health score** (0–100) from 14 weighted checks, and an **opportunity score** (100 − health) for sorting outreach lists.
- **Top 3 issues** in plain words.
- **A one-line opener** built only from facts found on the page, for example *"I had a look at your website: it doesn't resize for phones and the footer still says 2019."*
- **What it's built with**: Wix, Squarespace, WordPress, Shopify, GoDaddy, Webflow, Weebly, Yell or Jimdo.
- **Contact details on the page**: phone links, email addresses and social profiles.
- Response time, footer copyright year, schema.org types, and images without alt text.

## Checks
| Check | Weight |
|---|---|
| Loads over HTTPS | 12 |
| Works on a phone (viewport) | 12 |
| Page responds OK | 10 |
| Tap-to-call phone link | 10 |
| Enquiry form or email link | 10 |
| Responds in under 1.5 s | 8 |
| Page title 10–65 characters | 6 |
| Search description 50–160 characters | 6 |
| Business schema | 6 |
| Copyright year this year or last | 6 |
| Main heading (one H1) | 4 |
| Social sharing image | 4 |
| Privacy or cookie notice | 4 |
| Images have alt text | 2 |

A check that can't be judged leaves the score instead of counting as a fail. For example, a page with no images isn't judged on alt text.

## Input
```json
{ "urls": ["smithplumbing.co.uk", "https://jonesroofing.co.uk"], "minOpportunityScore": 40, "maxConcurrency": 10 }
```

## Pricing
Pay per event: **$0.004 per site audited** ($4 per 1,000).

Not charged:
- sites that fail to load;
- invalid addresses;
- duplicates;
- sites below your `minOpportunityScore`.

The run stops cleanly when your spending limit is reached.

## Responsible use
- Only the public homepage is fetched: one request per site, plus any redirects.
- Private, internal and IP-address hosts are refused, and each redirect is checked again.
- Contact details are those the business publishes on its own site. Before using them for marketing, follow your local law. In the UK, PECR lets you email companies (with an opt-out), but sole traders need consent first.

## Develop
```
npm install
npm test
ACTOR_TEST_PAY_PER_EVENT=true APIFY_LOCAL_STORAGE_DIR=./storage node src/main.js   # input in storage/key_value_stores/default/INPUT.json
```
Publishing: `apify push`, then set pay-per-event pricing in Apify Console from `.actor/pay_per_event.json`.

Made by [NAS Digital](https://nasdigital.co.uk), a small web studio in North Lincolnshire, UK. MIT licence.
