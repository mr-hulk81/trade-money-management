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

export type ValidationErrorCode =
  | 'capitalPositive' | 'riskRange' | 'entryPositive' | 'stopPositive'
  | 'leverageMin' | 'directionRequired' | 'stopDifferent' | 'longStopBelow'
  | 'shortStopAbove' | 'targetsMax' | 'targetPricePositive' | 'targetProfitable'
  | 'targetOrder' | 'allocationRange' | 'earlierTargetCloses';

export interface CalculationOutcome {
  errors: Record<string, ValidationErrorCode>;
  result?: CalculationResult;
}

const positive = (value: number) => Number.isFinite(value) && value > 0;

export function calculatePlan(input: PlanInput): CalculationOutcome {
  const errors: Record<string, ValidationErrorCode> = {};
  if (!positive(input.capital)) errors.capital = 'capitalPositive';
  if (!positive(input.riskPercent) || input.riskPercent > 100) errors.riskPercent = 'riskRange';
  if (!positive(input.entryPrice)) errors.entryPrice = 'entryPositive';
  if (!positive(input.stopPrice)) errors.stopPrice = 'stopPositive';
  if (!Number.isFinite(input.leverage) || input.leverage < 1) errors.leverage = 'leverageMin';
  if (input.direction !== 'long' && input.direction !== 'short') errors.direction = 'directionRequired';
  if (positive(input.entryPrice) && positive(input.stopPrice)) {
    if (input.entryPrice === input.stopPrice) errors.stopPrice = 'stopDifferent';
    else if (input.direction === 'long' && input.stopPrice > input.entryPrice) errors.stopPrice = 'longStopBelow';
    else if (input.direction === 'short' && input.stopPrice < input.entryPrice) errors.stopPrice = 'shortStopAbove';
  }
  const enabled = input.targets.filter(target => target.enabled);
  if (enabled.length > 5 || input.targets.length > 5) errors.targets = 'targetsMax';
  let previousPrice = input.entryPrice;
  let closed = false;
  enabled.forEach((target, index) => {
    const key = `targets.${index}`;
    if (!positive(target.price)) errors[`${key}.price`] = 'targetPricePositive';
    else if (input.direction === 'long' ? target.price <= previousPrice : target.price >= previousPrice) {
      errors[`${key}.price`] = index === 0 ? 'targetProfitable' : 'targetOrder';
    }
    if (!positive(target.closePercentOfRemaining) || target.closePercentOfRemaining > 100) errors[`${key}.allocation`] = 'allocationRange';
    if (closed) errors[`${key}.allocation`] = 'earlierTargetCloses';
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
