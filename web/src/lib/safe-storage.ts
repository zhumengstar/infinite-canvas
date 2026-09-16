import type { StateStorage } from "zustand/middleware";

class MemoryStorage implements Storage {
    private memory = new Map<string, string>();

    get length(): number {
        return this.memory.size;
    }

    getItem(key: string): string | null {
        return this.memory.has(key) ? this.memory.get(key)! : null;
    }

    setItem(key: string, value: string): void {
        this.memory.set(key, String(value));
    }

    removeItem(key: string): void {
        this.memory.delete(key);
    }

    clear(): void {
        this.memory.clear();
    }

    key(index: number): string | null {
        const keys = Array.from(this.memory.keys());
        return keys[index] ?? null;
    }
}

function createSafeStorage(type: "localStorage" | "sessionStorage"): Storage {
    const memoryFallback = new MemoryStorage();

    const getNativeStorage = (): Storage | null => {
        if (typeof window === "undefined") return null;
        try {
            const storage = window[type];
            if (!storage) return null;
            // Probe test to see if access is actually permitted
            const probeKey = "__storage_probe__";
            storage.setItem(probeKey, probeKey);
            storage.removeItem(probeKey);
            return storage;
        } catch {
            return null;
        }
    };

    return {
        get length(): number {
            try {
                const native = getNativeStorage();
                return native ? native.length : memoryFallback.length;
            } catch {
                return memoryFallback.length;
            }
        },
        getItem(key: string): string | null {
            try {
                const native = getNativeStorage();
                if (native) {
                    const val = native.getItem(key);
                    return val !== null ? val : memoryFallback.getItem(key);
                }
            } catch {
                // fall through to memoryFallback
            }
            return memoryFallback.getItem(key);
        },
        setItem(key: string, value: string): void {
            try {
                const native = getNativeStorage();
                if (native) {
                    native.setItem(key, value);
                    return;
                }
            } catch {
                // fall through to memoryFallback
            }
            memoryFallback.setItem(key, value);
        },
        removeItem(key: string): void {
            try {
                const native = getNativeStorage();
                if (native) {
                    native.removeItem(key);
                }
            } catch {
                // ignore
            }
            memoryFallback.removeItem(key);
        },
        clear(): void {
            try {
                const native = getNativeStorage();
                if (native) {
                    native.clear();
                }
            } catch {
                // ignore
            }
            memoryFallback.clear();
        },
        key(index: number): string | null {
            try {
                const native = getNativeStorage();
                if (native) {
                    return native.key(index);
                }
            } catch {
                // fall through to memoryFallback
            }
            return memoryFallback.key(index);
        },
    };
}

export const safeLocalStorage: Storage = createSafeStorage("localStorage");
export const safeSessionStorage: Storage = createSafeStorage("sessionStorage");

export const safeZustandStorage: StateStorage = {
    getItem: (name: string): string | null => {
        return safeLocalStorage.getItem(name);
    },
    setItem: (name: string, value: string): void => {
        safeLocalStorage.setItem(name, value);
    },
    removeItem: (name: string): void => {
        safeLocalStorage.removeItem(name);
    },
};
