import type { VariableEnvironment } from "./evaluation";

export type CalculationRecord = {
    id: string;
    expression: string;
    assignments: string;
    result: number;
    createdAt: number;
};

export interface KeyValueStorage {
    getItem(key: string): string | null;
    setItem(key: string, value: string): void;
    removeItem(key: string): void;
}

/** Create a session-only storage implementation for restricted browser contexts. */
export function createMemoryStorage(): KeyValueStorage {
    const values = new Map<string, string>();
    return {
        getItem: key => values.get(key) ?? null,
        setItem: (key, value) => values.set(key, value),
        removeItem: key => { values.delete(key); },
    };
}

/** Guard access to the storage property itself, which may throw before a method is called. */
export function storageOrFallback(getStorage: () => KeyValueStorage, fallback: KeyValueStorage): KeyValueStorage {
    try {
        return getStorage();
    } catch {
        return fallback;
    }
}

export type AssignmentResult = { values: VariableEnvironment; error: string | null };

export function parseAssignments(source: string): AssignmentResult {
    const values: Record<string, number> = {};
    for (const [index, line] of source.split(/\r?\n/).entries()) {
        if (!line.trim()) continue;
        const match = /^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/.exec(line);
        if (!match || !match[2]) return { values, error: `Invalid assignment on line ${index + 1}. Use name = number.` };
        const value = Number(match[2]);
        if (!Number.isFinite(value)) return { values, error: `Assignment on line ${index + 1} must have a finite numeric value.` };
        if (Object.hasOwn(values, match[1])) return { values, error: `Variable '${match[1]}' is assigned more than once.` };
        values[match[1]] = value;
    }
    return { values, error: null };
}

const HISTORY_KEY = "calctree.history.v1";
const VARIABLES_KEY = "calctree.variables.v1";

export function loadAssignments(storage: KeyValueStorage): string {
    try {
        const value = storage.getItem(VARIABLES_KEY);
        return value && parseAssignments(value).error === null ? value : "x = 1";
    } catch {
        return "x = 1";
    }
}

export function saveAssignments(storage: KeyValueStorage, assignments: string): void {
    try { storage.setItem(VARIABLES_KEY, assignments); } catch { /* Storage may be disabled or full. */ }
}

export function loadHistory(storage: KeyValueStorage): CalculationRecord[] {
    try {
        const raw = storage.getItem(HISTORY_KEY);
        if (!raw) return [];
        const parsed: unknown = JSON.parse(raw);
        if (!Array.isArray(parsed)) return [];
        return parsed.filter((item): item is CalculationRecord => isRecord(item));
    } catch {
        return [];
    }
}

function isRecord(value: unknown): value is CalculationRecord {
    if (typeof value !== "object" || value === null) return false;
    const record = value as Record<string, unknown>;
    return typeof record.id === "string" && typeof record.expression === "string" && typeof record.assignments === "string" && typeof record.result === "number" && Number.isFinite(record.result) && typeof record.createdAt === "number";
}

export function saveHistory(storage: KeyValueStorage, records: readonly CalculationRecord[]): void {
    try { storage.setItem(HISTORY_KEY, JSON.stringify(records)); } catch { /* Storage may be disabled or full. */ }
}

export function clearHistory(storage: KeyValueStorage): void {
    try { storage.removeItem(HISTORY_KEY); } catch { /* Storage may be disabled. */ }
}
