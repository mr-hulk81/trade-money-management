import { mountPlanner, type DraftStore } from '@trading-project/planner-ui';
declare const chrome: { storage: { local: { get(key: string): Promise<Record<string, unknown>>; set(items: Record<string, unknown>): Promise<void> } } };
const key = 'trading-project.draft.v1';
const themeKey = 'trading-project.theme.v1';
const store: DraftStore = {
  async load() {
    const data = (await chrome.storage.local.get(key))[key];
    if (data && typeof data === 'object' && 'schemaVersion' in data && data.schemaVersion === 1 && 'plan' in data) return data.plan;
    return data ?? null;
  },
  async save(plan) { await chrome.storage.local.set({ [key]: { schemaVersion: 1, plan } }); },
  async loadTheme() { return (await chrome.storage.local.get(themeKey))[themeKey] ?? null; },
  async saveTheme(theme) { await chrome.storage.local.set({ [themeKey]: theme }); },
};
void mountPlanner(document.querySelector<HTMLElement>('#app')!, store, import.meta.env.VITE_FULL_PLANNER_URL || 'http://localhost:5173');
