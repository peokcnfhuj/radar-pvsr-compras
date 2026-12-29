import test from "node:test";
import assert from "node:assert/strict";
import {
  AiResponseCache,
  computeAiProgressStage,
  extractQuickSearchIntent,
} from "./aiClient.ts";

test("computeAiProgressStage advances stages and triggers 8s and 20s notices", () => {
  const s0 = computeAiProgressStage(0.4);
  assert.equal(s0.stageIndex, 0);
  assert.equal(s0.stageLabel, "Entendendo o pedido");
  assert.equal(s0.slowNotice, null);

  const s4 = computeAiProgressStage(4.0);
  assert.equal(s4.stageIndex, 2);
  assert.equal(s4.stageLabel, "Conferindo anúncios");
  assert.equal(s4.slowNotice, null);

  const s9 = computeAiProgressStage(8.5);
  assert.equal(s9.slowNotice, "Ainda trabalhando...");

  const s22 = computeAiProgressStage(21.2);
  assert.equal(s22.stageIndex, 4);
  assert.equal(s22.stageLabel, "Montando recomendação");
  assert.equal(s22.slowNotice, "Ainda trabalhando, não travou");
  assert.ok(s22.progressPct <= 94);
});

test("AiResponseCache returns cached response within 10 minutes and expires afterwards", () => {
  const cache = new AiResponseCache(10 * 60 * 1000);
  const key = cache.buildKey("/api/ai/free-search", { query: "iphone 13" });
  const t0 = 1_700_000_000_000;

  cache.set(key, { ok: true, value: 123 }, t0);
  assert.deepEqual(cache.get(key, t0 + 5 * 60 * 1000), { ok: true, value: 123 });
  assert.equal(cache.get(key, t0 + 10 * 60 * 1000 + 1), null);
});

test("extractQuickSearchIntent extracts clean product, maxPrice, and city from free pt-BR text", () => {
  const intent = extractQuickSearchIntent(
    "iphone 13 barato pra revender sem golpe até R$ 2.000 em Curitiba",
    "São Paulo - SP",
    3000,
  );
  assert.equal(intent.productQuery.toLowerCase(), "iphone 13");
  assert.equal(intent.maxPrice, 2000);
  assert.equal(intent.city, "Curitiba");
});
