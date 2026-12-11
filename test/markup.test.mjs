import test from "node:test";
import assert from "node:assert/strict";
import { analyse as audit } from "../src/audit.js";

test("a commented-out <h1> is not a second heading; alt=\"\" counts as decorative", () => {
  const html = '<html><head><title>T</title></head><body><!-- the real <h1> below --><h1>Roofer</h1>' +
    '<img src="a.svg" alt=""><img src="b.jpg" alt="Roof"></body></html>';
  const r = audit({ html, status: 200, ms: 100, finalUrl: "https://x.test/" });
  const by = Object.fromEntries(r.checks.map((c) => [c.id, c.pass]));
  assert.equal(by.h1, true);
  assert.equal(by.alt, true);
});

test("an <img> with no alt attribute still fails", () => {
  const html = '<html><body><h1>A</h1><img src="a.jpg"></body></html>';
  const r = audit({ html, status: 200, ms: 100, finalUrl: "https://x.test/" });
  assert.equal(r.checks.find((c) => c.id === "alt").pass, false);
});
