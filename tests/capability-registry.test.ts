import { describe, expect, test } from "bun:test";
import { CapabilityRegistry, flattenModelOptions } from "../src/extension/services/capability-registry";

describe("flattenModelOptions", () => {
  test("normalizes array and record based provider models", () => {
    const options = flattenModelOptions([
      {
        id: "openai",
        name: "OpenAI",
        models: [
          { id: "gpt-5.4", name: "GPT-5.4", reasoning: true },
          { id: "gpt-5.4-mini", name: "GPT-5.4 mini", reasoning: false },
        ],
      },
      {
        id: "anthropic",
        models: {
          "claude-sonnet": {
            name: "Claude Sonnet",
          },
        },
      },
    ]);

    expect(options.map((option) => option.id)).toEqual([
      "openai/gpt-5.4",
      "openai/gpt-5.4-mini",
      "anthropic/claude-sonnet",
    ]);
    expect(options[0]?.supportsReasoning).toBe(true);
  });
});

describe("CapabilityRegistry", () => {
  test("disables reasoning options for unsupported models", () => {
    const registry = new CapabilityRegistry();
    const options = registry.getReasoningOptions("anthropic/claude-sonnet", [
      {
        id: "anthropic/claude-sonnet",
        providerID: "anthropic",
        modelID: "claude-sonnet",
        label: "Claude Sonnet",
        supportsReasoning: false,
      },
    ]);

    expect(options.every((option) => option.disabled)).toBe(true);
  });
});
