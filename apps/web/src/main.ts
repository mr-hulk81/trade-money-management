import { mountPlanner, type DraftStore } from '@trade-money-management/planner-ui';

const key = 'trade-money-management.draft.v1';
const themeKey = 'trade-money-management.theme.v1';
const languageKey = 'trade-money-management.language.v1';
const legacyKey = 'trading-project.draft.v1';
const legacyThemeKey = 'trading-project.theme.v1';
const store: DraftStore = {
  async load() {
    const raw = localStorage.getItem(key) ?? localStorage.getItem(legacyKey);
    if (!raw) return null;
    const data: unknown = JSON.parse(raw);
    if (data && typeof data === 'object' && 'schemaVersion' in data && data.schemaVersion === 1 && 'plan' in data) return data.plan;
    return data;
  },
  async save(plan) { localStorage.setItem(key, JSON.stringify({ schemaVersion: 1, plan })); },
  async loadTheme() { return localStorage.getItem(themeKey) ?? localStorage.getItem(legacyThemeKey); },
  async saveTheme(theme) { localStorage.setItem(themeKey, theme); },
  async loadLanguage() { return localStorage.getItem(languageKey); },
  async saveLanguage(language) { localStorage.setItem(languageKey, language); },
};
void mountPlanner(document.querySelector<HTMLElement>('#app')!, store);
