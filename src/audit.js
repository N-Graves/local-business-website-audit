// Pure analysis of one fetched homepage. No network here: everything is
// tested against fixtures in test/.

const pick = (html, re) => (html.match(re) || [])[1]?.trim() || "";
const decode = (s) => s.replace(/&amp;/g, "&").replace(/&#39;|&apos;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">");

export const CMS = [
  ["Wix", /static\.wixstatic\.com|wix\.com\/|X-Wix/i],
  ["Squarespace", /squarespace\.com|static1\.squarespace/i],
  ["Shopify", /cdn\.shopify\.com|Shopify\.theme/i],
  ["WordPress", /wp-content\/|wp-includes\/|^WordPress/i],
  ["GoDaddy", /img1\.wsimg\.com|godaddy/i],
  ["Webflow", /webflow\.(com|io)|data-wf-site/i],
  ["Weebly", /weebly\.com|editmysite\.com/i],
  ["Yell", /yell\.com\/|yellsites/i],
  ["Jimdo", /jimdo/i],
];

const SOCIAL = {
  facebook: /https?:\/\/(?:www\.)?facebook\.com\/[^"'\s<>]+/i,
  instagram: /https?:\/\/(?:www\.)?instagram\.com\/[^"'\s<>]+/i,
  linkedin: /https?:\/\/(?:www\.|uk\.)?linkedin\.com\/[^"'\s<>]+/i,
  x: /https?:\/\/(?:www\.)?(?:twitter|x)\.com\/[^"'\s<>]+/i,
  tiktok: /https?:\/\/(?:www\.)?tiktok\.com\/[^"'\s<>]+/i,
  youtube: /https?:\/\/(?:www\.)?youtube\.com\/[^"'\s<>]+/i,
};

// Weights sum to 100. A higher "opportunity" score means more for a web
// designer to fix, i.e. a better outreach lead.
export const CHECKS = [
  { id: "https", weight: 12, label: "Loads over HTTPS", why: "Browsers mark plain http pages as \"Not secure\"." },
  { id: "ok", weight: 10, label: "Page responds OK", why: "The homepage should answer 200." },
  { id: "fast", weight: 8, label: "Responds quickly", why: "First response under 1.5 seconds." },
  { id: "mobile", weight: 12, label: "Works on a phone", why: "A viewport tag, or phones show a shrunken desktop page." },
  { id: "title", weight: 6, label: "Good page title", why: "10 to 65 characters reads best in Google." },
  { id: "description", weight: 6, label: "Search description", why: "50 to 160 characters, or Google picks a random sentence." },
  { id: "h1", weight: 4, label: "Main heading", why: "One H1 saying what the business does." },
  { id: "tel", weight: 10, label: "Tap-to-call phone link", why: "Turns a phone visitor into a call." },
  { id: "enquiry", weight: 10, label: "A way to send an enquiry", why: "A form or email link on the page." },
  { id: "schema", weight: 6, label: "Business schema", why: "schema.org data helps Google Maps and rich results." },
  { id: "fresh", weight: 6, label: "Kept up to date", why: "Copyright year this year or last." },
  { id: "og", weight: 4, label: "Social sharing image", why: "The picture shown when shared on Facebook or WhatsApp." },
  { id: "privacy", weight: 4, label: "Privacy or cookie notice", why: "UK sites collecting enquiries need one." },
  { id: "alt", weight: 2, label: "Images have alt text", why: "Accessibility and image search." },
];

export function analyse({ html, status, ms, finalUrl, headers = {}, now = new Date() }) {
  const h = html.toLowerCase();
  const title = decode(pick(html, /<title[^>]*>([\s\S]*?)<\/title>/i)).replace(/\s+/g, " ");
  const description = decode(
    pick(html, /<meta[^>]+name=["']description["'][^>]*content=["']([^"']*)["']/i) ||
      pick(html, /<meta[^>]+content=["']([^"']*)["'][^>]*name=["']description["']/i)
  );
  const noComments = html.replace(/<!--[\s\S]*?-->/g, "");
  const h1s = [...noComments.matchAll(/<h1[\s>]/gi)].length;
  const year = now.getUTCFullYear();
  const years = [...html.matchAll(/(?:©|&copy;|copyright)\s*(?:\d{4}\s*[-–]\s*)?(\d{4})/gi)].map((m) => +m[1]).filter((y) => y > 1990 && y <= year + 1);
  const copyright = years.length ? Math.max(...years) : null;
  const imgs = [...noComments.matchAll(/<img\b[^>]*>/gi)].map((m) => m[0]);
  // alt="" is valid: it marks a decorative image. Only a missing alt fails.
  const noAlt = imgs.filter((t) => !/\balt\s*=/i.test(t)).length;
  const schemaTypes = [...html.matchAll(/"@type"\s*:\s*"([^"]+)"/g)].map((m) => m[1]);
  const gen = pick(html, /<meta[^>]+name=["']generator["'][^>]*content=["']([^"']*)["']/i);
  const cms = (CMS.find(([, re]) => re.test(html) || re.test(gen) || re.test(JSON.stringify(headers))) || [])[0] || (gen || null);
  const phones = [...new Set([...html.matchAll(/href=["']tel:([^"']+)["']/gi)].map((m) => decodeURIComponent(m[1]).replace(/[^\d+]/g, "")))];
  const emails = [...new Set([...html.matchAll(/(?:mailto:)?([a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,})/gi)]
    .map((m) => m[1].toLowerCase())
    .filter((e) => !/\.(png|jpe?g|gif|webp|svg)$/.test(e) && !/(sentry|wixpress|example|domain\.com|email\.com)/.test(e)))].slice(0, 5);
  const social = Object.fromEntries(Object.entries(SOCIAL).map(([k, re]) => [k, (html.match(re) || [])[0] || null]).filter(([, v]) => v));

  const pass = {
    https: finalUrl.protocol === "https:",
    ok: status >= 200 && status < 300,
    fast: ms < 1500,
    mobile: /<meta[^>]+name=["']viewport["']/i.test(html),
    title: title.length >= 10 && title.length <= 65,
    description: description.length >= 50 && description.length <= 160,
    h1: h1s === 1,
    tel: phones.length > 0,
    enquiry: /<form[\s>]/i.test(html) || /href=["']mailto:/i.test(html),
    schema: schemaTypes.length > 0,
    fresh: copyright === null ? null : copyright >= year - 1,
    og: /property=["']og:image["']/i.test(html),
    privacy: h.includes("privacy") || h.includes("cookie"),
    alt: imgs.length === 0 ? null : noAlt === 0,
  };
  const scored = CHECKS.filter((c) => pass[c.id] !== null);
  const max = scored.reduce((a, c) => a + c.weight, 0);
  const got = scored.reduce((a, c) => a + (pass[c.id] ? c.weight : 0), 0);
  const health = Math.round((got / max) * 100);
  const failed = CHECKS.filter((c) => pass[c.id] === false);

  return {
    url: finalUrl.toString(),
    status,
    responseMs: ms,
    healthScore: health,
    opportunityScore: 100 - health,
    cms,
    title: title || null,
    description: description || null,
    copyrightYear: copyright,
    phones,
    emails,
    social,
    schemaTypes: [...new Set(schemaTypes)].slice(0, 10),
    imagesWithoutAlt: noAlt,
    checks: CHECKS.map((c) => ({ id: c.id, label: c.label, pass: pass[c.id], why: c.why })),
    topIssues: failed.sort((a, b) => b.weight - a.weight).slice(0, 3).map((c) => c.label),
    pitch: pitchLine(failed, copyright),
  };
}

/* One plain sentence a web designer could open an email with. Factual only. */
export function pitchLine(failed, copyright) {
  const ids = new Set(failed.map((c) => c.id));
  const bits = [];
  if (ids.has("https")) bits.push("browsers show it as \"Not secure\"");
  if (ids.has("mobile")) bits.push("it doesn't resize for phones");
  if (ids.has("tel")) bits.push("there's no tap-to-call number");
  if (ids.has("enquiry")) bits.push("there's no enquiry form or email link");
  if (ids.has("fresh") && copyright) bits.push(`the footer still says ${copyright}`);
  if (ids.has("fast")) bits.push("it's slow to respond");
  if (!bits.length) return null;
  const list = bits.length === 1 ? bits[0] : `${bits.slice(0, -1).join(", ")} and ${bits.at(-1)}`;
  return `I had a look at your website: ${list}.`;
}
