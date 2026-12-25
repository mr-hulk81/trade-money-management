import { mountPlanner, type DraftStore } from '@trade-money-management/planner-ui';

declare const chrome: { storage: { local: { get(keys: string[]): Promise<Record<string, unknown>>; set(items: Record<string, unknown>): Promise<void> } } };
const key = 'trade-money-management.draft.v1';
const themeKey = 'trade-money-management.theme.v1';
const languageKey = 'trade-money-management.language.v1';
const legacyKey = 'trading-project.draft.v1';
const legacyThemeKey = 'trading-project.theme.v1';
const store: DraftStore = {
  async load() {
    const values = await chrome.storage.local.get([key, legacyKey]);
    const data = values[key] ?? values[legacyKey];
    if (data && typeof data === 'object' && 'schemaVersion' in data && data.schemaVersion === 1 && 'plan' in data) return data.plan;
    return data ?? null;
  },
  async save(plan) { await chrome.storage.local.set({ [key]: { schemaVersion: 1, plan } }); },
  async loadTheme() {
    const values = await chrome.storage.local.get([themeKey, legacyThemeKey]);
    return values[themeKey] ?? values[legacyThemeKey] ?? null;
  },
  async saveTheme(theme) { await chrome.storage.local.set({ [themeKey]: theme }); },
  async loadLanguage() { return (await chrome.storage.local.get([languageKey]))[languageKey] ?? null; },
  async saveLanguage(language) { await chrome.storage.local.set({ [languageKey]: language }); },
};
void mountPlanner(document.querySelector<HTMLElement>('#app')!, store, import.meta.env.VITE_FULL_PLANNER_URL || 'http://localhost:5173');
