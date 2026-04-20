import { asObject, readBoolean, readRecord, readString } from "../../shared/opencode";
import type { BackendCapabilityVM, ModelOptionVM, ReasoningOptionVM } from "../../shared/view-models";

const BASE_REASONING_LEVELS = [
  { id: "low", label: "低" },
  { id: "medium", label: "中" },
  { id: "high", label: "高" },
] as const;

export class CapabilityRegistry {
  getCapabilities(modelOptions: ModelOptionVM[]): BackendCapabilityVM {
    const supportsReasoningSelection = modelOptions.some((model) => model.supportsReasoning);
    return {
      supportsReasoningSelection,
      supportsQuestionFlow: false,
      supportsPermissionFlow: false,
      hasConfiguredModels: modelOptions.length > 0,
    };
  }

  getReasoningOptions(
    selectedModelID: string | null,
    modelOptions: ModelOptionVM[],
  ): ReasoningOptionVM[] {
    const selectedModel =
      modelOptions.find((model) => model.id === selectedModelID) ?? modelOptions[0] ?? null;
    const supportsReasoning = selectedModel?.supportsReasoning ?? false;

    return BASE_REASONING_LEVELS.map((option) => ({
      ...option,
      disabled: !supportsReasoning,
    }));
  }
}

export function flattenModelOptions(rawProviders: unknown): ModelOptionVM[] {
  const providers = Array.isArray(rawProviders) ? rawProviders : [];

  return providers.flatMap((provider) => {
    const providerRecord = asObject(provider);
    const providerID = readString(providerRecord.id) ?? readString(providerRecord.providerID);
    if (!providerID) {
      return [];
    }

    const providerName = readString(providerRecord.name) ?? providerID;
    const models = providerRecord.models;

    if (Array.isArray(models)) {
      return models
        .map((model) => asObject(model))
        .map((model) => toModelOption(providerID, providerName, model))
        .filter((model): model is ModelOptionVM => model !== null);
    }

    const recordModels = readRecord(models);
    return Object.entries(recordModels)
      .map(([modelID, value]) => {
        const model = { id: modelID, ...asObject(value) };
        return toModelOption(providerID, providerName, model);
      })
      .filter((model): model is ModelOptionVM => model !== null);
  });
}

function toModelOption(
  providerID: string,
  providerName: string,
  model: Record<string, unknown>,
): ModelOptionVM | null {
  const modelID = readString(model.id) ?? readString(model.modelID);
  if (!modelID) {
    return null;
  }

  const supportsReasoning =
    readBoolean(model.reasoning) ??
    readBoolean(asObject(model.capabilities).reasoning) ??
    Boolean(readString(asObject(model.options).reasoningEffort)) ??
    /gpt-5|o3|o4|reason/i.test(modelID);

  return {
    id: `${providerID}/${modelID}`,
    providerID,
    modelID,
    label: readString(model.name) ?? `${providerName} / ${modelID}`,
    description: readString(model.description) ?? undefined,
    supportsReasoning,
  };
}
