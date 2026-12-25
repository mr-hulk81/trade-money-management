import { mountPlanner, type DraftStore } from '@trading-project/planner-ui';
const key = 'trading-project.draft.v1';
const themeKey = 'trading-project.theme.v1';
const store: DraftStore = {
  async load() {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const data: unknown = JSON.parse(raw);
    if (data && typeof data === 'object' && 'schemaVersion' in data && data.schemaVersion === 1 && 'plan' in data) return data.plan;
    return data;
  },
  async save(plan) { localStorage.setItem(key, JSON.stringify({ schemaVersion: 1, plan })); },
  async loadTheme() { return localStorage.getItem(themeKey); },
  async saveTheme(theme) { localStorage.setItem(themeKey, theme); },
};
void mountPlanner(document.querySelector<HTMLElement>('#app')!, store);
