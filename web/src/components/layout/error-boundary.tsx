import React, { Component, type ErrorInfo, type ReactNode } from "react";
import { AlertTriangle, RefreshCw, Trash2 } from "lucide-react";

interface Props {
    children: ReactNode;
}

interface State {
    hasError: boolean;
    error: Error | null;
}

export class ErrorBoundary extends Component<Props, State> {
    public state: State = {
        hasError: false,
        error: null,
    };

    public static getDerivedStateFromError(error: Error): State {
        return { hasError: true, error };
    }

    public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
        console.error("ErrorBoundary caught an unhandled error:", error, errorInfo);
    }

    private handleResetCache = () => {
        try {
            if (typeof window !== "undefined") {
                for (let i = localStorage.length - 1; i >= 0; i--) {
                    const key = localStorage.key(i);
                    if (key && key.includes("infinite-canvas")) {
                        localStorage.removeItem(key);
                    }
                }
                sessionStorage.clear();
            }
        } catch {
            localStorage.clear();
        }
        window.location.reload();
    };

    private handleReload = () => {
        window.location.reload();
    };

    public render() {
        if (this.state.hasError) {
            return (
                <div className="flex h-screen w-screen flex-col items-center justify-center bg-stone-50 p-6 text-stone-900 dark:bg-stone-950 dark:text-stone-100 font-sans">
                    <div className="w-full max-w-lg rounded-xl border border-red-200 bg-white p-6 shadow-xl dark:border-red-900/50 dark:bg-stone-900">
                        <div className="flex items-center gap-3 text-red-600 dark:text-red-400">
                            <AlertTriangle className="size-6 shrink-0" />
                            <h2 className="text-lg font-semibold">画布组件渲染异常</h2>
                        </div>
                        <p className="mt-3 text-sm text-stone-600 dark:text-stone-400">
                            由于本地残留的配置或历史数据结构不兼容，页面组件在加载时中断。您可以一键清空旧缓存恢复，或直接刷新重试。
                        </p>
                        {this.state.error && (
                            <pre className="mt-4 max-h-36 overflow-auto rounded-lg bg-red-50 p-3 text-xs text-red-700 dark:bg-red-950/30 dark:text-red-300">
                                {this.state.error.message || String(this.state.error)}
                            </pre>
                        )}
                        <div className="mt-6 flex flex-wrap items-center justify-end gap-3">
                            <button
                                type="button"
                                onClick={this.handleReload}
                                className="inline-flex items-center gap-1.5 rounded-lg border border-stone-200 bg-white px-3.5 py-2 text-xs font-medium text-stone-700 hover:bg-stone-50 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-200 dark:hover:bg-stone-700"
                            >
                                <RefreshCw className="size-3.5" />
                                刷新页面
                            </button>
                            <button
                                type="button"
                                onClick={this.handleResetCache}
                                className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-3.5 py-2 text-xs font-medium text-white shadow-sm hover:bg-red-700 dark:bg-red-500 dark:hover:bg-red-600"
                            >
                                <Trash2 className="size-3.5" />
                                一键清空画布缓存并恢复
                            </button>
                        </div>
                    </div>
                </div>
            );
        }

        return this.props.children;
    }
}
