import { describe, expect, it } from "vitest";

import {
  createFreshParallelExtract,
  createParallelResponses,
  parallelJsonSchema,
} from "./providers.server";

describe("parallelJsonSchema", () => {
  it("converts nullable PFIE fields into JSON Schema type unions while preserving required keys", () => {
    expect(
      parallelJsonSchema({
        type: "OBJECT",
        properties: {
          source: { type: "INTEGER" },
          time: { type: "STRING", nullable: true },
          score: { type: "INTEGER", nullable: true },
        },
        required: ["source"],
      }),
    ).toEqual({
      type: "object",
      properties: {
        source: { type: "integer" },
        time: { type: ["string", "null"] },
        score: { type: ["integer", "null"] },
      },
      // Strict structured output needs every property listed as required; nullable ones accept null.
      required: ["source", "time", "score"],
      additionalProperties: false,
    });
  });
});

describe("createParallelResponses", () => {
  it("uses Parallel JSON Schema output with the configured low reasoning effort", async () => {
    let sent = null as Record<string, unknown> | null;
    const fetchImpl: typeof fetch = async (_input, init) => {
      sent = JSON.parse(String(init?.body ?? "{}")) as Record<string, unknown>;
      return new Response(JSON.stringify({ output_text: '{"matches":[]}' }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    };
    const provider = createParallelResponses(
      "test-key",
      { fetchImpl, attempts: 1 },
      { effort: "low" },
    );
    const result = await provider.generate("parallel-low", {
      system: "Return one JSON object.",
      prompt: "Extract matches.",
      schema: { type: "OBJECT", properties: { matches: { type: "ARRAY" } } },
      temperature: 0,
      maxOutputTokens: 128,
    });
    expect(result.text).toBe('{"matches":[]}');
    expect(sent).toMatchObject({
      model: "parallel",
      reasoning: { effort: "low" },
      text: { format: { type: "json_schema", name: "puntr_structured_output" } },
    });
    expect((sent?.["text"] as { format: Record<string, unknown> }).format).not.toHaveProperty(
      "strict",
    );
    expect((sent?.["text"] as { format: Record<string, unknown> }).format["schema"]).toMatchObject({
      type: "object",
      additionalProperties: false,
    });
  });
});

describe("createFreshParallelExtract", () => {
  const page = (text: string) =>
    new Response(JSON.stringify({ results: [{ full_content: text, excerpts: [] }] }), {
      status: 200,
    });

  it("asks for a copy at most ten minutes old and refuses cached fallbacks", async () => {
    const bodies: Array<Record<string, unknown>> = [];
    const fetchImpl: typeof fetch = async (_input, init) => {
      bodies.push(JSON.parse(String(init?.body ?? "{}")) as Record<string, unknown>);
      return page("# Results\nFC Köln 1-2 RB Leipzig");
    };
    const reader = createFreshParallelExtract("test-key", { fetchImpl, attempts: 1 });
    const result = await reader.extract("https://www.bundesliga.com/en/bundesliga/matchday");
    expect(result?.markdown).toContain("RB Leipzig");
    expect(bodies).toHaveLength(1);
    expect(bodies[0]?.["advanced_settings"]).toMatchObject({
      fetch_policy: { max_age_seconds: 600, disable_cache_fallback: true },
    });
  });

  it("falls back to the default copy when the live read fails", async () => {
    const bodies: Array<Record<string, unknown>> = [];
    const fetchImpl: typeof fetch = async (_input, init) => {
      const body = JSON.parse(String(init?.body ?? "{}")) as Record<string, unknown>;
      bodies.push(body);
      const live = Boolean((body["advanced_settings"] as Record<string, unknown>)["fetch_policy"]);
      return live ? new Response("{}", { status: 400 }) : page("# Cached copy of the results page");
    };
    const reader = createFreshParallelExtract("test-key", { fetchImpl, attempts: 1 });
    const result = await reader.extract("https://example.com/results");
    expect(result?.markdown).toContain("Cached copy");
    expect(bodies).toHaveLength(2);
  });
});
