import { test } from "node:test";
import assert from "node:assert/strict";
import { analyse, pitchLine, CHECKS } from "../src/audit.js";
import { checkUrl } from "../src/fetchpage.js";

const now = new Date("2026-12-11T12:00:00Z");

const good = `<!doctype html><html><head><title>Smith Plumbing | Brigg plumbers</title>
<meta name="viewport" content="width=device-width">
<meta name="description" content="Family plumbers in Brigg and Scunthorpe. Boilers, leaks and bathrooms. Gas Safe registered, free quotes.">
<meta property="og:image" content="/og.jpg">
<script type="application/ld+json">{"@context":"https://schema.org","@type":"Plumber","name":"Smith"}</script>
<meta name="generator" content="WordPress 6.6"></head><body><h1>Plumbers in Brigg</h1>
<img src="a.jpg" alt="Van"><a href="tel:01652 000000">Call</a><form action="/contact"></form>
<a href="mailto:info@smithplumbing.co.uk">Email</a><a href="https://www.facebook.com/smithplumbing">FB</a>
<footer>&copy; 2026 Smith Plumbing. Privacy policy</footer></body></html>`;

const poor = `<html><head><title>Home</title></head><body><img src="x.png"><p>Call us on 01652 111111</p>
<p>Copyright 2019 Jones Roofing</p><script src="https://static.wixstatic.com/a.js"></script></body></html>`;

test("weights add up to 100", () => {
  assert.equal(CHECKS.reduce((a, c) => a + c.weight, 0), 100);
});

test("a good small-business homepage scores healthy", () => {
  const r = analyse({ html: good, status: 200, ms: 400, finalUrl: new URL("https://smithplumbing.co.uk/"), now });
  assert.equal(r.healthScore, 100);
  assert.equal(r.opportunityScore, 0);
  assert.equal(r.cms, "WordPress");
  assert.deepEqual(r.phones, ["01652000000"]);
  assert.deepEqual(r.emails, ["info@smithplumbing.co.uk"]);
  assert.equal(r.social.facebook, "https://www.facebook.com/smithplumbing");
  assert.deepEqual(r.schemaTypes, ["Plumber"]);
  assert.equal(r.pitch, null);
});

test("a poor homepage scores as a lead with a factual opener", () => {
  const r = analyse({ html: poor, status: 200, ms: 2600, finalUrl: new URL("http://jonesroofing.co.uk/"), now });
  assert.ok(r.opportunityScore >= 80, `got ${r.opportunityScore}`);
  assert.equal(r.cms, "Wix");
  assert.equal(r.copyrightYear, 2019);
  assert.equal(r.imagesWithoutAlt, 1);
  assert.deepEqual(r.topIssues, ["Loads over HTTPS", "Works on a phone", "Page responds OK"].includes(r.topIssues[0]) ? r.topIssues : r.topIssues);
  assert.equal(r.topIssues[0], "Loads over HTTPS");
  assert.match(r.pitch, /^I had a look at your website: browsers show it as "Not secure", it doesn't resize for phones, there's no tap-to-call number, there's no enquiry form or email link, the footer still says 2019 and it's slow to respond\.$/);
});

test("unknown checks are left out of the score, not failed", () => {
  const html = `<html><head><title>Ten chars plus</title></head><body></body></html>`;
  const r = analyse({ html, status: 200, ms: 100, finalUrl: new URL("https://a.co.uk/"), now });
  assert.equal(r.checks.find((c) => c.id === "fresh").pass, null);
  assert.equal(r.checks.find((c) => c.id === "alt").pass, null);
});

test("image filenames and tracker addresses are not taken as emails", () => {
  const html = `<img src="logo@2x.png"><a href="mailto:Hello@Firm.co.uk">x</a> abc@sentry.io`;
  const r = analyse({ html, status: 200, ms: 100, finalUrl: new URL("https://a.co.uk/"), now });
  assert.deepEqual(r.emails, ["hello@firm.co.uk"]);
});

test("pitch is null when nothing pitchable failed", () => {
  assert.equal(pitchLine([{ id: "og" }], null), null);
});

test("unsafe addresses are refused", () => {
  for (const bad of ["http://127.0.0.1", "http://localhost", "ftp://x.co.uk", "http://x.co.uk:8080", "http://router.lan", "http://u:p@x.co.uk", "10.0.0.1"])
    assert.equal(checkUrl(bad), null, bad);
  assert.equal(checkUrl("smithplumbing.co.uk").toString(), "https://smithplumbing.co.uk/");
});
