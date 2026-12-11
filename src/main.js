import { Actor, log } from "apify";
import { analyse } from "./audit.js";
import { checkUrl, fetchPage } from "./fetchpage.js";

// Billing: one "site-audited" event per site that returned a result. Sites
// that fail to load are pushed with an error and are not charged.
const EVENT = "site-audited";

await Actor.init();
const input = (await Actor.getInput()) || {};
const raw = [
  ...(input.urls || []).map((u) => (typeof u === "string" ? u : u?.url)),
  ...(input.startUrls || []).map((u) => (typeof u === "string" ? u : u?.url)),
].filter(Boolean);
const concurrency = Math.min(Math.max(input.maxConcurrency || 10, 1), 50);
const minOpportunity = input.minOpportunityScore ?? 0;

const seen = new Set();
const queue = [];
for (const r of raw) {
  const u = checkUrl(r);
  if (!u) { await Actor.pushData({ input: r, error: "Not a public website address" }); continue; }
  const key = u.hostname.replace(/^www\./, "");
  if (seen.has(key)) continue;
  seen.add(key);
  queue.push({ input: r, url: u });
}
log.info(`Auditing ${queue.length} site(s), ${concurrency} at a time`);

let stop = false, done = 0, charged = 0;
async function worker() {
  while (!stop && queue.length) {
    const job = queue.shift();
    try {
      const page = await fetchPage(job.url, { timeoutMs: (input.timeoutSecs || 15) * 1000 });
      const result = { input: job.input, ...analyse(page), auditedAt: new Date().toISOString() };
      if (result.opportunityScore < minOpportunity) { done++; continue; }
      await Actor.pushData(result);
      const r = await Actor.charge({ eventName: EVENT });
      charged++;
      if (r?.eventChargeLimitReached) {
        log.info("The run's spending limit is reached; stopping.");
        stop = true;
      }
    } catch (e) {
      await Actor.pushData({ input: job.input, url: job.url.toString(), error: e.name === "TimeoutError" ? "Timed out" : String(e.message || e) });
    }
    done++;
    if (done % 50 === 0) log.info(`${done} done`);
  }
}
await Promise.all(Array.from({ length: concurrency }, worker));
log.info(`Finished: ${done} site(s), ${charged} charged`);
await Actor.exit();
