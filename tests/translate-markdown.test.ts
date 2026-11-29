import { describe, test, expect } from "bun:test";
import { MockLanguageModelV2 } from "ai/test";
import { translateMarkdown } from "../src/translate";

/**
 * A model that, like an OpenAI-compatible host without structured outputs,
 * rejects any request asking for a JSON response format.
 */
function plainChatModel(reply: string) {
  const formats: unknown[] = [];
  const model = new MockLanguageModelV2({
    doGenerate: async (options) => {
      formats.push(options.responseFormat);
      if (options.responseFormat?.type === "json") {
        throw new Error("400: response_format json_schema is not supported");
      }
      return {
        content: [{ type: "text", text: reply }],
        finishReason: "stop",
        usage: { inputTokens: 1, outputTokens: 1, totalTokens: 2 },
        warnings: [],
      };
    },
  });
  return { model, formats };
}

describe("translateMarkdown", () => {
  test("uses plain text generation and parses the JSON reply", async () => {
    const { model, formats } = plainChatModel(
      '```json\n{"translated": "# Hola\\n\\n`code` sin cambios"}\n```',
    );
    const out = await translateMarkdown(model, "# Hello\n\n`code` unchanged", "es", "en");
    expect(out).toBe("# Hola\n\n`code` sin cambios");
    expect(formats.every((f) => f === undefined || (f as { type: string }).type === "text")).toBe(true);
  });

  test("rejects a reply without a string translated field", async () => {
    const { model } = plainChatModel('{"translated": 3}');
    await expect(translateMarkdown(model, "# Hello", "es", "en")).rejects.toThrow(
      /no string "translated" field/,
    );
  });
});
