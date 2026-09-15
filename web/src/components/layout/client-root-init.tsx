import type { ReactNode } from "react";
import { useEffect, useRef } from "react";
import { App } from "antd";
import { useTranslation } from "react-i18next";

import { useConfigStore } from "@/stores/use-config-store";
import { usePromptSourceScheduler } from "@/hooks/use-prompt-source-scheduler";
import { useImageWorkbenchStore } from "@/stores/use-image-workbench-store";
import { fetchChannelModels } from "@/services/api/image";
import {
    guessApiFormat,
    guessCapability,
    modelOptionsFromChannels,
    normalizeChannelModels,
    normalizeModelOptionValue,
    selectableModelsByCapability,
    type AiConfig,
    type ModelCapability,
} from "@/stores/use-config-store";

export function ClientRootInit({ children }: { children: ReactNode }) {
    const { message } = App.useApp();
    const { t } = useTranslation();
    const handledConfigParams = useRef(false);
    const importChannelCredentials = useConfigStore((state) => state.importChannelCredentials);
    const openConfigDialog = useConfigStore((state) => state.openConfigDialog);
    const updateConfig = useConfigStore((state) => state.updateConfig);

    usePromptSourceScheduler();

    // Automatically check and resume pending image generations on app initialization
    useEffect(() => {
        void useImageWorkbenchStore.getState().resumePendingLogs({
            onSuccessMessage: (msg) => message.success(msg),
            onErrorMessage: (msg) => message.error(msg),
        });
    }, [message]);

    useEffect(() => {
        const handleSync = (baseUrl: string | null | undefined, apiKey: string | null | undefined, channelName: string | null | undefined) => {
            if (!baseUrl && !apiKey) return;
            const result = importChannelCredentials({ baseUrl, apiKey, channelName });
            if (result.status === "created") message.success(t("config.importedChannelCreated", { name: result.channelName }));
            else if (result.status === "updated") message.success(t("config.importedChannelUpdated", { name: result.channelName }));
            else if (result.status === "missing-base-url") message.error(t("config.importedChannelBaseUrlRequired"));
            else if (result.status === "invalid-base-url") message.error(t("config.importedChannelBaseUrlInvalid"));

            // Background sync models if credentials are valid
            const currentChannels = useConfigStore.getState().config.channels || [];
            const targetChannel = currentChannels.find((ch) => ch.name === result.channelName) || currentChannels.find((ch) => ch.baseUrl === baseUrl) || currentChannels[0];
            const needsModels = Boolean(targetChannel && (!targetChannel.models || targetChannel.models.length === 0));

            if (baseUrl && apiKey && (result.status === "created" || result.status === "updated" || needsModels) && targetChannel) {
                void (async () => {
                    try {
                        const fetchedNames = await fetchChannelModels(targetChannel);
                        if (fetchedNames && fetchedNames.length > 0) {
                            const newModels = normalizeChannelModels(
                                fetchedNames.map((name) => ({
                                    name,
                                    capability: guessCapability(name),
                                })),
                            );
                            const autoFormat = guessApiFormat(newModels, targetChannel.baseUrl);
                            const updatedChannel = { ...targetChannel, models: newModels, apiFormat: autoFormat };
                            const nextChannels = currentChannels.map((ch) => (ch.id === targetChannel.id ? updatedChannel : ch));
                            const allModels = modelOptionsFromChannels(nextChannels);
                            const nextConfig: AiConfig = {
                                ...useConfigStore.getState().config,
                                channels: nextChannels,
                                models: allModels,
                            };

                            const pickModel = (cap: ModelCapability, cur: string) => {
                                const opts = selectableModelsByCapability(nextConfig, cap);
                                const norm = normalizeModelOptionValue(cur, nextChannels);
                                return opts.includes(norm) ? norm : opts[0] || cur || allModels[0] || "";
                            };

                            nextConfig.imageModel = pickModel("image", nextConfig.imageModel);
                            nextConfig.videoModel = pickModel("video", nextConfig.videoModel);
                            nextConfig.textModel = pickModel("text", nextConfig.textModel);
                            nextConfig.audioModel = pickModel("audio", nextConfig.audioModel);

                            useConfigStore.setState((state) => ({ config: { ...state.config, ...nextConfig } }));
                            message.success(`已自动就绪 ${newModels.length} 个可用模型`);
                        }
                    } catch {
                        // ignore background fetch error
                    }
                })();
            }
        };

        if (!handledConfigParams.current) {
            handledConfigParams.current = true;
            const searchParams = new URLSearchParams(window.location.search);
            const baseUrl = searchParams.get("baseUrl") || searchParams.get("baseurl");
            const apiKey = searchParams.get("apiKey") || searchParams.get("apikey");
            const channelName = searchParams.get("channelName") || searchParams.get("channelname");
            if (baseUrl || apiKey) {
                searchParams.delete("baseUrl");
                searchParams.delete("baseurl");
                searchParams.delete("apiKey");
                searchParams.delete("apikey");
                searchParams.delete("channelName");
                searchParams.delete("channelname");
                window.history.replaceState(null, "", `${window.location.pathname}${searchParams.size ? `?${searchParams}` : ""}${window.location.hash}`);
                handleSync(baseUrl, apiKey, channelName);
            }
        }

        const onMessage = (event: MessageEvent) => {
            const data = event.data;
            if (!data || typeof data !== "object") return;
            if (data.type === "NEWAPI_CANVAS_CONFIG") {
                handleSync(data.baseUrl, data.apiKey, data.channelName);
            }
        };

        window.addEventListener("message", onMessage);
        return () => window.removeEventListener("message", onMessage);
    }, [importChannelCredentials, message, openConfigDialog, t, updateConfig]);

    return <>{children}</>;
}
