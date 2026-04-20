import { asObject, readRecord, readString, type JsonObject, type OpencodeConfigProviders } from "../../shared/opencode";
import type { ModelOptionVM } from "../../shared/view-models";
import { CapabilityRegistry, flattenModelOptions } from "./capability-registry";
import { ServeHttpClient } from "./serve-http-client";

export class ConfigRepository {
  private config: JsonObject = {};
  private providers: OpencodeConfigProviders = {};
  private modelOptions: ModelOptionVM[] = [];

  constructor(
    private readonly httpClient: ServeHttpClient,
    private readonly capabilityRegistry: CapabilityRegistry,
  ) {}

  async refresh(): Promise<void> {
    const [config, providers] = await Promise.all([
      this.httpClient.getJson<JsonObject>("/config"),
      this.httpClient.getJson<OpencodeConfigProviders>("/config/providers"),
    ]);

    this.config = asObject(config);
    this.providers = providers ?? {};
    this.modelOptions = flattenModelOptions(this.providers.providers);
  }

  async applySelection(options: {
    selectedModelID?: string;
    selectedReasoning?: string;
  }): Promise<void> {
    const selectedModelID = options.selectedModelID ?? this.getCurrentModelID();
    if (!selectedModelID) {
      return;
    }

    const [providerID, modelID] = splitModelID(selectedModelID);
    if (!providerID || !modelID) {
      return;
    }

    const patch: Record<string, unknown> = {};
    if (selectedModelID !== this.getCurrentModelID()) {
      patch.model = selectedModelID;
    }

    const currentReasoning = this.getCurrentReasoning();
    const selectedReasoning = options.selectedReasoning;
    if (
      selectedReasoning &&
      selectedReasoning !== currentReasoning &&
      this.modelOptions.find((model) => model.id === selectedModelID)?.supportsReasoning
    ) {
      patch.provider = {
        [providerID]: {
          models: {
            [modelID]: {
              options: {
                reasoningEffort: selectedReasoning,
              },
            },
          },
        },
      };
    }

    if (Object.keys(patch).length === 0) {
      return;
    }

    const nextConfig = await this.httpClient.patchJson<JsonObject>("/config", patch);
    this.config = asObject(nextConfig);
  }

  getModelOptions(): ModelOptionVM[] {
    return this.modelOptions;
  }

  getCurrentModelID(): string | null {
    const model = readString(this.config.model);
    if (model) {
      return model;
    }

    const defaults = this.providers.default ?? {};
    const [providerID, modelID] = Object.entries(defaults)[0] ?? [];
    return providerID && modelID ? `${providerID}/${modelID}` : null;
  }

  getCurrentReasoning(): string | null {
    const currentModelID = this.getCurrentModelID();
    if (!currentModelID) {
      return null;
    }

    const [providerID, modelID] = splitModelID(currentModelID);
    if (!providerID || !modelID) {
      return null;
    }

    const provider = asObject(readRecord(this.config.provider)[providerID]);
    const model = asObject(readRecord(readRecord(provider.models)[modelID]));
    const options = asObject(model.options);
    return readString(options.reasoningEffort);
  }

  getCapabilities() {
    return this.capabilityRegistry.getCapabilities(this.modelOptions);
  }
}

function splitModelID(modelID: string): [string, string] {
  const [providerID, ...rest] = modelID.split("/");
  return [providerID ?? "", rest.join("/")];
}
