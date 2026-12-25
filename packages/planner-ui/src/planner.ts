import { calculatePlan, type PlanInput } from '@trade-money-management/planner-core';
import { translate, type Language, type MessageKey } from './i18n';
import './style.css';

export type { Language } from './i18n';
export type Theme = 'light' | 'dark';

export interface DraftStore {
  load(): Promise<unknown>;
  save(plan: PlanInput): Promise<void>;
  loadTheme(): Promise<unknown>;
  saveTheme(theme: Theme): Promise<void>;
  loadLanguage(): Promise<unknown>;
  saveLanguage(language: Language): Promise<void>;
}

const initial = (): PlanInput => ({
  direction: 'long', capital: 1000, riskPercent: 1, entryPrice: 100,
  stopPrice: 98, leverage: 1, targets: [],
});
const fields = ['capital', 'riskPercent', 'entryPrice', 'stopPrice', 'leverage'] as const;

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
  let statusKey: MessageKey | null = null;
  let language: Language = navigator.language.toLowerCase().startsWith('fa') ? 'fa' : 'en';
  try {
    const saved = await store.loadLanguage();
    if (saved === 'en' || saved === 'fa') language = saved;
  } catch { statusKey = 'languageLoadError'; }
  document.documentElement.lang = language;
  document.documentElement.dir = language === 'fa' ? 'rtl' : 'ltr';

  const systemTheme = window.matchMedia('(prefers-color-scheme: dark)');
  let savedTheme: Theme | null = null;
  try {
    const value = await store.loadTheme();
    if (value === 'light' || value === 'dark') savedTheme = value;
  } catch { statusKey = 'themeLoadError'; }
  let theme: Theme = savedTheme ?? (systemTheme.matches ? 'dark' : 'light');
  document.documentElement.dataset.theme = theme;
  try {
    const saved = await store.load();
    if (isDraft(saved)) {
      plan = { ...saved, targets: saved.targets.map(t => ({ ...t, price: t.price ?? NaN, closePercentOfRemaining: t.closePercentOfRemaining ?? NaN })) };
      for (const field of fields) plan[field] = plan[field] ?? NaN;
    } else if (saved != null) statusKey = 'savedDraftInvalid';
  } catch { statusKey = 'storageUnavailable'; }

  root.innerHTML = `<main class="planner">
    <header class="planner-header"><h1 data-i18n="title"></h1><div class="header-actions">
      <button type="button" id="language-toggle"></button><button type="button" id="theme-toggle"></button>
    </div></header>
    <p data-i18n="description"></p>
    <form novalidate><div class="fields">
      <label><span data-i18n="direction"></span><select name="direction"><option value="long"></option><option value="short"></option></select></label>
      <label><span data-i18n="capital"></span><input name="capital" type="number" step="any"></label>
      <label><span data-i18n="risk"></span><input name="riskPercent" type="number" step="any"></label>
      <label><span data-i18n="entryPrice"></span><input name="entryPrice" type="number" step="any"></label>
      <label><span data-i18n="stopPrice"></span><input name="stopPrice" type="number" step="any"></label>
      <label><span data-i18n="leverage"></span><input name="leverage" type="number" step="any"></label>
    </div><h2 data-i18n="targets"></h2><button type="button" id="add-target" data-i18n="addTarget"></button>
    <div id="targets"></div></form>
    <p id="storage-message" role="status"></p><h2 data-i18n="results"></h2>
    <div id="results" aria-live="polite"></div><footer id="full-link"></footer>
  </main>`;
  const form = root.querySelector('form')!;
  const targets = root.querySelector<HTMLElement>('#targets')!;
  const results = root.querySelector<HTMLElement>('#results')!;
  const status = root.querySelector<HTMLElement>('#storage-message')!;
  const themeToggle = root.querySelector<HTMLButtonElement>('#theme-toggle')!;
  const languageToggle = root.querySelector<HTMLButtonElement>('#language-toggle')!;
  const t = (key: MessageKey) => translate(language, key);
  const format = (n: number) => new Intl.NumberFormat(language === 'fa' ? 'fa-IR' : 'en-US', { maximumFractionDigits: 6 }).format(n);
  const showStatus = () => { status.textContent = statusKey ? t(statusKey) : ''; };
  let fullLink: HTMLAnchorElement | null = null;
  if (fullPlannerUrl) {
    fullLink = document.createElement('a');
    fullLink.href = fullPlannerUrl; fullLink.rel = 'noopener noreferrer'; fullLink.target = '_blank';
    root.querySelector('#full-link')!.append(fullLink);
  }
  for (const field of fields) (form.elements.namedItem(field) as HTMLInputElement).value = Number.isFinite(plan[field]) ? String(plan[field]) : '';
  (form.elements.namedItem('direction') as HTMLSelectElement).value = plan.direction;

  function applyTheme(nextTheme: Theme) {
    theme = nextTheme;
    document.documentElement.dataset.theme = theme;
    themeToggle.textContent = t(theme === 'dark' ? 'lightMode' : 'darkMode');
    themeToggle.setAttribute('aria-label', t(theme === 'dark' ? 'switchToLight' : 'switchToDark'));
  }
  function renderResults() {
    const outcome = calculatePlan(plan);
    results.replaceChildren();
    if (Object.keys(outcome.errors).length) {
      const list = document.createElement('ul'); list.className = 'errors';
      for (const code of Object.values(outcome.errors)) {
        const item = document.createElement('li'); item.textContent = t(code); list.append(item);
      }
      results.append(list); return;
    }
    const r = outcome.result!;
    const lines = [
      `${t('riskBudget')}: ${format(r.riskBudget)} ${t('quoteUnit')}`,
      `${t('quantity')}: ${format(r.quantity)} ${t('baseUnits')}`,
      `${t('notional')}: ${format(r.notional)} ${t('quoteUnit')}`,
      `${t('initialMargin')}: ${format(r.initialMargin)} ${t('quoteUnit')}`,
    ];
    if (r.infeasibleMargin) lines.push(t('infeasibleMargin'));
    if (r.marginWarning) lines.push(t('marginWarning'));
    r.targets.forEach((target, i) => lines.push(
      `${t('target')} ${format(i + 1)}: ${t('close')} ${format(target.closeQuantity)} ${t('baseUnits')}; ` +
      `${t('grossProfit')} ${format(target.grossProfit)} ${t('quoteUnit')}; ${t('cumulative')} ${format(target.cumulativeR)}R`,
    ));
    for (const line of lines) { const p = document.createElement('p'); p.textContent = line; results.append(p); }
  }
  function renderTargets() {
    targets.replaceChildren();
    plan.targets.forEach((target, i) => {
      const row = document.createElement('div'); row.className = 'target';
      const number = format(i + 1);
      const enabled = document.createElement('input'); enabled.type = 'checkbox'; enabled.checked = target.enabled;
      enabled.setAttribute('aria-label', `${t('enableTarget')} ${number}`);
      const price = document.createElement('input'); price.type = 'number'; price.step = 'any'; price.value = Number.isFinite(target.price) ? String(target.price) : '';
      price.setAttribute('aria-label', `${t('targetPrice')} ${number}`);
      const allocation = document.createElement('input'); allocation.type = 'number'; allocation.step = 'any'; allocation.value = Number.isFinite(target.closePercentOfRemaining) ? String(target.closePercentOfRemaining) : '';
      allocation.setAttribute('aria-label', `${t('target')} ${number}: ${t('allocationOfRemaining')}`);
      const remove = document.createElement('button'); remove.type = 'button'; remove.textContent = t('remove');
      enabled.onchange = () => { target.enabled = enabled.checked; persist(); renderResults(); };
      price.oninput = () => { target.price = price.value === '' ? NaN : Number(price.value); persist(); renderResults(); };
      allocation.oninput = () => { target.closePercentOfRemaining = allocation.value === '' ? NaN : Number(allocation.value); persist(); renderResults(); };
      remove.onclick = () => { plan.targets.splice(i, 1); renderTargets(); persist(); renderResults(); };
      row.append(enabled, price, allocation, remove); targets.append(row);
    });
  }
  function applyLanguage(nextLanguage: Language) {
    language = nextLanguage;
    document.documentElement.lang = language;
    document.documentElement.dir = language === 'fa' ? 'rtl' : 'ltr';
    document.title = t('title');
    root.querySelectorAll<HTMLElement>('[data-i18n]').forEach(element => {
      element.textContent = t(element.dataset.i18n as MessageKey);
    });
    (form.querySelector('option[value="long"]') as HTMLOptionElement).textContent = t('long');
    (form.querySelector('option[value="short"]') as HTMLOptionElement).textContent = t('short');
    languageToggle.textContent = language === 'en' ? 'فارسی' : 'English';
    languageToggle.setAttribute('aria-label', t(language === 'en' ? 'switchToPersian' : 'switchToEnglish'));
    if (fullLink) fullLink.textContent = t('openFullPlanner');
    applyTheme(theme);
    showStatus();
    renderTargets();
    renderResults();
  }
  let timer: ReturnType<typeof setTimeout>;
  function persist() {
    clearTimeout(timer);
    timer = setTimeout(async () => {
      try { await store.save(plan); statusKey = null; showStatus(); }
      catch { statusKey = 'storageUnavailable'; showStatus(); }
    }, 250);
  }
  themeToggle.addEventListener('click', async () => {
    savedTheme = theme === 'dark' ? 'light' : 'dark';
    applyTheme(savedTheme);
    try { await store.saveTheme(savedTheme); }
    catch { statusKey = 'themeSaveError'; showStatus(); }
  });
  languageToggle.addEventListener('click', async () => {
    applyLanguage(language === 'en' ? 'fa' : 'en');
    try { await store.saveLanguage(language); }
    catch { statusKey = 'languageSaveError'; showStatus(); }
  });
  systemTheme.addEventListener('change', event => {
    if (!savedTheme) applyTheme(event.matches ? 'dark' : 'light');
  });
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
  applyLanguage(language);
}
