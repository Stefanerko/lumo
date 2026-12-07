import { expect, test } from "bun:test";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { AgentRunner } from "./agent-runner.ts";

function runner() {
  const root = mkdtempSync(join(tmpdir(), "lumo-balance-"));
  const agent = new AgentRunner({
    root,
    scope: () => "local",
    openTools: () => { throw new Error("not used"); },
    trash: async () => ({}),
  });
  return agent;
}

const fakeKey = "test-key-not-real";

test("balance is null unless the model is on reAPI with a saved key", async () => {
  const agent = runner();
  expect(await agent.ownBalance((async () => { throw new Error("no request expected"); }) as unknown as typeof fetch)).toBeNull();
  agent.saveSettings({ source: "own", baseUrl: "http://localhost:11434/v1", model: "llama3.1", apiKey: fakeKey });
  expect(await agent.ownBalance((async () => { throw new Error("no request expected"); }) as unknown as typeof fetch)).toBeNull();
});

test("reAPI balance converts credits to micro-USD and sends the key only to api.reapi.ai", async () => {
  const agent = runner();
  agent.saveSettings({ source: "own", baseUrl: "https://api.reapi.ai/v1", model: "claude-haiku-5-5", apiKey: fakeKey });
  const calls: Array<{ url: string; auth: string | null }> = [];
  const fake = (async (url: string, init?: RequestInit) => {
    calls.push({ url, auth: new Headers(init?.headers).get("authorization") });
    return Response.json({ balance: 12500 });
  }) as unknown as typeof fetch;
  const result = await agent.ownBalance(fake);
  // 12,500 credits x $0.001 = $12.50 = 12,500,000 micro-USD
  expect(result).toEqual({ provider: "reapi", balanceMicro: 12_500_000, spentMicro: 0 });
  expect(calls).toHaveLength(1);
  expect(calls[0]!.url.startsWith("https://api.reapi.ai/")).toBe(true);
  expect(calls[0]!.auth).toBe(`Bearer ${fakeKey}`);
});

test("falls back to the second balance path, and reports a rejected key", async () => {
  const agent = runner();
  agent.saveSettings({ source: "own", baseUrl: "https://api.reapi.ai/v1", model: "claude-haiku-5-5", apiKey: fakeKey });
  const urls: string[] = [];
  const second = (async (url: string) => {
    urls.push(url);
    return url.includes("/api/v1/balance") ? Response.json({ balance: 1000 }) : new Response("nope", { status: 404 });
  }) as unknown as typeof fetch;
  expect((await agent.ownBalance(second))?.balanceMicro).toBe(1_000_000);
  expect(urls).toHaveLength(2);

  const rejected = (async () => new Response("{}", { status: 401 })) as unknown as typeof fetch;
  expect(await agent.ownBalance(rejected)).toMatchObject({ balanceMicro: null, error: "The reAPI key was not accepted" });

  const down = (async () => { throw new Error("offline"); }) as unknown as typeof fetch;
  expect(await agent.ownBalance(down)).toMatchObject({ balanceMicro: null, error: "reAPI did not answer" });
});
