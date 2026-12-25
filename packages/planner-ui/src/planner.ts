import { calculatePlan, type PlanInput } from '@trade-money-management/planner-core';
import './style.css';

export type Theme = 'light' | 'dark';

export interface DraftStore {
  load(): Promise<unknown>;
  save(plan: PlanInput): Promise<void>;
  loadTheme(): Promise<unknown>;
  saveTheme(theme: Theme): Promise<void>;
}

const initial = (): PlanInput => ({
  direction: 'long', capital: 1000, riskPercent: 1, entryPrice: 100,
  stopPrice: 98, leverage: 1, targets: [],
});
const fields = ['capital', 'riskPercent', 'entryPrice', 'stopPrice', 'leverage'] as const;
const format = (n: number) => new Intl.NumberFormat(undefined, { maximumFractionDigits: 6 }).format(n);

function isDraft(value: unknown): value is PlanInput {
  if (!value || typeof value !== 'object') return false;
  const p = value as Partial<PlanInput>;
  return (p.direction === 'long' || p.direction === 'short')
    && fields.every(field => typeof p[field] === 'number' || p[field] === null)
    && Array.isArray(p.targets) && p.targets.length <= 5
    && p.targets.every(t => t && typeof t.id === 'string' && typeof t.enabled === 'boolean'
      && (typeof t.price === 'number' || t.price === null) && (typeof t.closePercentOfRemaining === 'number' || t.closePercentOfRemaining === null));
}

export async function mountPlanner(root: HTMLElement, store: DraftStore, fullPlannerUrl?: string): Promise<void> {
  let plan = initial();
  let storageMessage = '';
  const systemTheme = window.matchMedia('(prefers-color-scheme: dark)');
  let savedTheme: Theme | null = null;
  try {
    const value = await store.loadTheme();
    if (value === 'light' || value === 'dark') savedTheme = value;
  } catch { storageMessage = 'Theme preference could not be loaded.'; }
  let theme: Theme = savedTheme ?? (systemTheme.matches ? 'dark' : 'light');
  document.documentElement.dataset.theme = theme;
  try {
    const saved = await store.load();
    if (isDraft(saved)) {
      plan = { ...saved, targets: saved.targets.map(t => ({ ...t, price: t.price ?? NaN, closePercentOfRemaining: t.closePercentOfRemaining ?? NaN })) };
      for (const field of fields) plan[field] = plan[field] ?? NaN;
    }
    else if (saved != null) storageMessage = 'Saved draft is invalid; showing a new draft.';
  } catch { storageMessage = 'Storage unavailable. Changes may not be saved.'; }
  root.innerHTML = `<main class="planner"><header class="planner-header"><h1>Trade Money Management</h1><button type="button" id="theme-toggle">Dark mode</button></header><p>Gross estimates before fees, funding, slippage, and gaps.</p>
    <form novalidate><div class="fields">
    <label>Direction<select name="direction"><option value="long">Long</option><option value="short">Short</option></select></label>
    <label>Capital (quote)<input name="capital" type="number" step="any"></label>
    <label>Risk (%)<input name="riskPercent" type="number" step="any"></label>
    <label>Entry price<input name="entryPrice" type="number" step="any"></label>
    <label>Stop price<input name="stopPrice" type="number" step="any"></label>
    <label>Leverage (×)<input name="leverage" type="number" step="any"></label></div>
    <h2>Targets</h2><button type="button" id="add-target">Add target</button><div id="targets"></div></form>
    <p id="storage-message" role="status"></p><h2>Results</h2><div id="results" aria-live="polite"></div><footer id="full-link"></footer></main>`;
  const form = root.querySelector('form')!;
  const targets = root.querySelector<HTMLElement>('#targets')!;
  const results = root.querySelector<HTMLElement>('#results')!;
  const status = root.querySelector<HTMLElement>('#storage-message')!;
  const themeToggle = root.querySelector<HTMLButtonElement>('#theme-toggle')!;
  status.textContent = storageMessage;
  function applyTheme(nextTheme: Theme) {
    theme = nextTheme;
    document.documentElement.dataset.theme = theme;
    themeToggle.textContent = theme === 'dark' ? 'Light mode' : 'Dark mode';
    themeToggle.setAttribute('aria-label', `Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`);
  }
  applyTheme(theme);
  themeToggle.addEventListener('click', async () => {
    savedTheme = theme === 'dark' ? 'light' : 'dark';
    applyTheme(savedTheme);
    try { await store.saveTheme(savedTheme); }
    catch { status.textContent = 'Theme preference could not be saved.'; }
  });
  systemTheme.addEventListener('change', event => {
    if (!savedTheme) applyTheme(event.matches ? 'dark' : 'light');
  });
  for (const field of fields) (form.elements.namedItem(field) as HTMLInputElement).value = Number.isFinite(plan[field]) ? String(plan[field]) : '';
  (form.elements.namedItem('direction') as HTMLSelectElement).value = plan.direction;
  if (fullPlannerUrl) {
    const link = document.createElement('a');
    link.href = fullPlannerUrl; link.rel = 'noopener noreferrer'; link.target = '_blank';
    link.textContent = 'Open full planner'; root.querySelector('#full-link')!.append(link);
  }
  let timer: ReturnType<typeof setTimeout>;
  function persist() {
    clearTimeout(timer);
    timer = setTimeout(async () => {
      try { await store.save(plan); status.textContent = ''; }
      catch { status.textContent = 'Storage unavailable. Changes may not be saved.'; }
    }, 250);
  }
  function renderResults() {
    const outcome = calculatePlan(plan);
    results.replaceChildren();
    if (Object.keys(outcome.errors).length) {
      const list = document.createElement('ul'); list.className = 'errors';
      for (const message of Object.values(outcome.errors)) {
        const item = document.createElement('li'); item.textContent = message; list.append(item);
      }
      results.append(list); return;
    }
    const r = outcome.result!;
    const lines = [`Risk budget: ${format(r.riskBudget)} quote`, `Quantity: ${format(r.quantity)} base units`,
      `Notional: ${format(r.notional)} quote`, `Initial margin: ${format(r.initialMargin)} quote`];
    if (r.infeasibleMargin) lines.push('Infeasible: initial margin exceeds capital.');
    if (r.marginWarning) lines.push('Stop loss is at least 80% of initial margin; this is not a liquidation estimate.');
    r.targets.forEach((t, i) => lines.push(`Target ${i + 1}: close ${format(t.closeQuantity)} base units; gross profit ${format(t.grossProfit)} quote; cumulative ${format(t.cumulativeR)}R`));
    for (const line of lines) { const p = document.createElement('p'); p.textContent = line; results.append(p); }
  }
  function renderTargets() {
    targets.replaceChildren();
    plan.targets.forEach((target, i) => {
      const row = document.createElement('div'); row.className = 'target';
      const enabled = document.createElement('input'); enabled.type = 'checkbox'; enabled.checked = target.enabled;
      enabled.setAttribute('aria-label', `Enable target ${i + 1}`);
      const price = document.createElement('input'); price.type = 'number'; price.step = 'any'; price.value = Number.isFinite(target.price) ? String(target.price) : '';
      price.setAttribute('aria-label', `Target ${i + 1} price`);
      const allocation = document.createElement('input'); allocation.type = 'number'; allocation.step = 'any'; allocation.value = Number.isFinite(target.closePercentOfRemaining) ? String(target.closePercentOfRemaining) : '';
      allocation.setAttribute('aria-label', `Target ${i + 1} percent of remaining`);
      const remove = document.createElement('button'); remove.type = 'button'; remove.textContent = 'Remove';
      enabled.onchange = () => { target.enabled = enabled.checked; persist(); renderResults(); };
      price.oninput = () => { target.price = price.value === '' ? NaN : Number(price.value); persist(); renderResults(); };
      allocation.oninput = () => { target.closePercentOfRemaining = allocation.value === '' ? NaN : Number(allocation.value); persist(); renderResults(); };
      remove.onclick = () => { plan.targets.splice(i, 1); renderTargets(); persist(); renderResults(); };
      row.append(enabled, price, allocation, remove); targets.append(row);
    });
  }
  form.oninput = event => {
    const input = event.target as HTMLInputElement;
    if (fields.includes(input.name as typeof fields[number])) {
      (plan as unknown as Record<string, number>)[input.name] = input.value === '' ? NaN : Number(input.value);
      persist(); renderResults();
    }
  };
  (form.elements.namedItem('direction') as HTMLSelectElement).onchange = event => {
    plan.direction = (event.target as HTMLSelectElement).value as PlanInput['direction'];
    persist(); renderResults();
  };
  root.querySelector('#add-target')!.addEventListener('click', () => {
    if (plan.targets.length >= 5) return;
    plan.targets.push({ id: crypto.randomUUID(), enabled: true, price: plan.entryPrice, closePercentOfRemaining: 100 });
    renderTargets(); persist(); renderResults();
  });
  renderTargets(); renderResults();
}
