export type Direction = 'long' | 'short';

export interface TargetInput {
  id: string;
  enabled: boolean;
  price: number;
  closePercentOfRemaining: number;
}

export interface PlanInput {
  direction: Direction;
  capital: number;
  riskPercent: number;
  entryPrice: number;
  stopPrice: number;
  leverage: number;
  targets: TargetInput[];
}

export interface TargetResult {
  id: string;
  actualRR: number;
  closeQuantity: number;
  closePercentOfOriginal: number;
  grossProfit: number;
  cumulativeGrossProfit: number;
  cumulativeR: number;
  remainingQuantity: number;
}

export interface CalculationResult {
  riskBudget: number;
  stopDistance: number;
  stopDistancePercent: number;
  quantity: number;
  notional: number;
  initialMargin: number;
  estimatedMarginLossAtStopPercent: number;
  infeasibleMargin: boolean;
  marginWarning: boolean;
  targets: TargetResult[];
}

export interface CalculationOutcome {
  errors: Record<string, string>;
  result?: CalculationResult;
}

const positive = (value: number) => Number.isFinite(value) && value > 0;

export function calculatePlan(input: PlanInput): CalculationOutcome {
  const errors: Record<string, string> = {};
  if (!positive(input.capital)) errors.capital = 'Capital must be greater than zero.';
  if (!positive(input.riskPercent) || input.riskPercent > 100) errors.riskPercent = 'Risk must be greater than 0% and at most 100%.';
  if (!positive(input.entryPrice)) errors.entryPrice = 'Entry must be greater than zero.';
  if (!positive(input.stopPrice)) errors.stopPrice = 'Stop must be greater than zero.';
  if (!Number.isFinite(input.leverage) || input.leverage < 1) errors.leverage = 'Leverage must be at least 1.';
  if (input.direction !== 'long' && input.direction !== 'short') errors.direction = 'Choose long or short.';
  if (positive(input.entryPrice) && positive(input.stopPrice)) {
    if (input.entryPrice === input.stopPrice) errors.stopPrice = 'Stop must differ from entry.';
    else if (input.direction === 'long' && input.stopPrice > input.entryPrice) errors.stopPrice = 'Long stop must be below entry.';
    else if (input.direction === 'short' && input.stopPrice < input.entryPrice) errors.stopPrice = 'Short stop must be above entry.';
  }
  const enabled = input.targets.filter(target => target.enabled);
  if (enabled.length > 5 || input.targets.length > 5) errors.targets = 'Use at most five targets.';
  let previousPrice = input.entryPrice;
  let closed = false;
  enabled.forEach((target, index) => {
    const key = `targets.${index}`;
    if (!positive(target.price)) errors[`${key}.price`] = 'Target price must be greater than zero.';
    else if (input.direction === 'long' ? target.price <= previousPrice : target.price >= previousPrice) {
      errors[`${key}.price`] = index === 0 ? 'Target must be on the profitable side of entry.' : 'Targets must follow price order.';
    }
    if (!positive(target.closePercentOfRemaining) || target.closePercentOfRemaining > 100) errors[`${key}.allocation`] = 'Close percentage must be greater than 0% and at most 100%.';
    if (closed) errors[`${key}.allocation`] = 'A previous target already closes the remaining position.';
    if (target.closePercentOfRemaining === 100) closed = true;
    previousPrice = target.price;
  });
  if (Object.keys(errors).length) return { errors };

  const stopDistance = Math.abs(input.entryPrice - input.stopPrice);
  const riskBudget = input.capital * input.riskPercent / 100;
  const quantity = riskBudget / stopDistance;
  const notional = quantity * input.entryPrice;
  const initialMargin = notional / input.leverage;
  let remainingQuantity = quantity;
  let cumulativeGrossProfit = 0;
  const direction = input.direction === 'long' ? 1 : -1;
  const targets = enabled.map(target => {
    const rewardPerUnit = direction * (target.price - input.entryPrice);
    const closeQuantity = remainingQuantity * target.closePercentOfRemaining / 100;
    const grossProfit = closeQuantity * rewardPerUnit;
    remainingQuantity = target.closePercentOfRemaining === 100 ? 0 : remainingQuantity - closeQuantity;
    cumulativeGrossProfit += grossProfit;
    return {
      id: target.id,
      actualRR: rewardPerUnit / stopDistance,
      closeQuantity,
      closePercentOfOriginal: closeQuantity / quantity * 100,
      grossProfit,
      cumulativeGrossProfit,
      cumulativeR: cumulativeGrossProfit / riskBudget,
      remainingQuantity,
    };
  });
  const estimatedMarginLossAtStopPercent = riskBudget / initialMargin * 100;
  return {
    errors,
    result: {
      riskBudget, stopDistance, stopDistancePercent: stopDistance / input.entryPrice * 100,
      quantity, notional, initialMargin, estimatedMarginLossAtStopPercent,
      infeasibleMargin: initialMargin > input.capital,
      marginWarning: estimatedMarginLossAtStopPercent >= 80,
      targets,
    },
  };
}
