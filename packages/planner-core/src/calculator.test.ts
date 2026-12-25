import assert from 'node:assert/strict';
import test from 'node:test';
import { calculatePlan, type PlanInput } from './calculator.ts';

const fixture: PlanInput = {
  direction: 'long', capital: 1000, riskPercent: 1, entryPrice: 100,
  stopPrice: 98, leverage: 1,
  targets: [
    { id: 'one', enabled: true, price: 105, closePercentOfRemaining: 40 },
    { id: 'two', enabled: true, price: 110, closePercentOfRemaining: 50 },
    { id: 'three', enabled: true, price: 115, closePercentOfRemaining: 100 },
  ],
};

test('reference fixture uses percentages of remaining quantity', () => {
  const { errors, result } = calculatePlan(fixture);
  assert.deepEqual(errors, {});
  assert.ok(result);
  assert.equal(result.quantity, 5);
  assert.deepEqual(result.targets.map(target => target.closeQuantity), [2, 1.5, 1.5]);
  assert.deepEqual(result.targets.map(target => target.cumulativeR), [1, 2.5, 4.75]);
  assert.equal(result.targets[2].remainingQuantity, 0);
});

test('invalid stop and target sequence suppress results', () => {
  assert.equal(calculatePlan({ ...fixture, stopPrice: 100 }).result, undefined);
  assert.equal(calculatePlan({ ...fixture, targets: [...fixture.targets, { id: 'four', enabled: true, price: 120, closePercentOfRemaining: 20 }] }).result, undefined);
});

test('short direction, disabled targets, and margin feasibility', () => {
  const short = calculatePlan({
    ...fixture, direction: 'short', stopPrice: 102,
    targets: [
      { id: 'hidden', enabled: false, price: 999, closePercentOfRemaining: 100 },
      { id: 'exit', enabled: true, price: 95, closePercentOfRemaining: 100 },
    ],
  });
  assert.deepEqual(short.errors, {});
  assert.equal(short.result?.targets.length, 1);
  assert.equal(short.result?.targets[0].grossProfit, 25);
  const infeasible = calculatePlan({ ...fixture, capital: 100, riskPercent: 100, leverage: 1 });
  assert.equal(infeasible.result?.infeasibleMargin, true);
});

test('validation returns stable codes for localized messages', () => {
  assert.equal(calculatePlan({ ...fixture, stopPrice: 100 }).errors.stopPrice, 'stopDifferent');
  const afterFullClose = calculatePlan({
    ...fixture,
    targets: [
      { id: 'one', enabled: true, price: 105, closePercentOfRemaining: 100 },
      { id: 'two', enabled: true, price: 110, closePercentOfRemaining: 50 },
    ],
  });
  assert.equal(afterFullClose.errors['targets.1.allocation'], 'earlierTargetCloses');
});
