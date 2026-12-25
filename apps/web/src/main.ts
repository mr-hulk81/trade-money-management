import { mountPlanner, type DraftStore } from '@trading-project/planner-ui';
const key = 'trading-project.draft.v1';
const store: DraftStore = {
  async load() {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const data: unknown = JSON.parse(raw);
    if (data && typeof data === 'object' && 'schemaVersion' in data && data.schemaVersion === 1 && 'plan' in data) return data.plan;
    return data;
  },
  async save(plan) { localStorage.setItem(key, JSON.stringify({ schemaVersion: 1, plan })); },
};
void mountPlanner(document.querySelector<HTMLElement>('#app')!, store);
