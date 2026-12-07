import { expect, test } from "bun:test";
import { ownModelCostMicro, ownModelChat } from "./agent-runner.ts";

test("reAPI Claude cost is computed from the tokens the model reports", () => {
  // 10,000 input + 1,000 output tokens on Sonnet: 10k*1.4 + 1k*7 = $0.021
  expect(ownModelCostMicro("https://api.reapi.ai/v1", "claude-sonnet-5-5", { prompt_tokens: 10_000, completion_tokens: 1_000 })).toBe(21_000);
  expect(ownModelCostMicro("https://api.reapi.ai/v1", "claude-haiku-5-5", { prompt_tokens: 1_000_000, completion_tokens: 0 })).toBe(70_000);
});

test("unknown providers, unknown models and missing usage cost nothing", () => {
  expect(ownModelCostMicro("http://localhost:11434/v1", "claude-sonnet-5-5", { prompt_tokens: 5, completion_tokens: 5 })).toBe(0);
  expect(ownModelCostMicro("https://api.reapi.ai.evil.example/v1", "claude-sonnet-5-5", { prompt_tokens: 5, completion_tokens: 5 })).toBe(0);
  expect(ownModelCostMicro("https://api.reapi.ai/v1", "some-other-model", { prompt_tokens: 5, completion_tokens: 5 })).toBe(0);
  expect(ownModelCostMicro("https://api.reapi.ai/v1", "claude-sonnet-5-5", undefined)).toBe(0);
  expect(ownModelCostMicro("https://api.reapi.ai/v1", "claude-sonnet-5-5", { prompt_tokens: -1, completion_tokens: 5 })).toBe(0);
});

test("ownModelChat reports the estimated cost with the answer", async () => {
  const fake = (async () => Response.json({
    choices: [{ message: { role: "assistant", content: "ok" } }],
    usage: { prompt_tokens: 2_000, completion_tokens: 100 },
  })) as unknown as typeof fetch;
  const chat = ownModelChat({ baseUrl: "https://api.reapi.ai/v1", model: "claude-haiku-5-5", apiKey: "k" }, fake);
  const result = await chat({ messages: [], tools: [] } as any, new AbortController().signal);
  expect(result.billedMicro).toBe(Math.round(2_000 * 0.07 + 100 * 0.35));
});
