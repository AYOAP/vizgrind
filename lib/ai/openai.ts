import { env } from "@/lib/env";

export async function callStructuredOpenAI<T>(args: {
  model: string;
  schemaName: string;
  jsonSchema: Record<string, unknown>;
  system: string;
  input: unknown;
  fallback: T;
}): Promise<{ data: T; source: "openai" | "fallback" }> {
  if (!env.openaiApiKey) {
    return { data: args.fallback, source: "fallback" };
  }

  try {
    const response = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      signal: AbortSignal.timeout(20_000),
      headers: {
        Authorization: `Bearer ${env.openaiApiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: args.model,
        max_output_tokens: 700,
        input: [
          { role: "system", content: args.system },
          { role: "user", content: JSON.stringify(args.input) },
        ],
        text: {
          format: {
            type: "json_schema",
            name: args.schemaName,
            schema: args.jsonSchema,
            strict: true,
          },
        },
      }),
    });

    if (!response.ok) {
      return { data: args.fallback, source: "fallback" };
    }

    const payload = await response.json();
    const text = payload.output_text ?? payload.output?.[0]?.content?.[0]?.text;
    if (!text) return { data: args.fallback, source: "fallback" };

    return { data: JSON.parse(text) as T, source: "openai" };
  } catch {
    return { data: args.fallback, source: "fallback" };
  }
}
