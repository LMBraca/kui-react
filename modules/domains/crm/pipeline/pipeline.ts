import type { Money } from '../../common/MoneyTypes';
import { sumByCurrency } from '../format';
import type { CrmDeal, CrmStage } from '../types';

export type CrmStageTotals = {
  stageId: string;
  count: number;
  /** Per currency, in the order the currencies first appear. */
  total: Money[];
  /** `total` × the stage's probability. */
  weighted: Money[];
};

/** Count, total and weighted total of every stage (amounts in different currencies are kept apart). */
export function pipelineTotals(stages: CrmStage[], deals: CrmDeal[]): CrmStageTotals[] {
  return stages.map((stage) => {
    const inStage = deals.filter((d) => d.stageId === stage.id);
    const values = inStage.map((d) => d.value);
    return {
      stageId: stage.id,
      count: inStage.length,
      total: sumByCurrency(values),
      weighted: sumByCurrency(values, () => stage.probability / 100),
    };
  });
}

/** The open pipeline's weighted forecast (won and lost stages left out). */
export function weightedForecast(stages: CrmStage[], deals: CrmDeal[]): Money[] {
  const open = new Map(stages.filter((s) => (s.kind ?? 'open') === 'open').map((s) => [s.id, s.probability]));
  const inOpen = deals.filter((d) => open.has(d.stageId));
  return sumByCurrency(inOpen.map((d) => d.value), (i) => (open.get(inOpen[i].stageId) ?? 0) / 100);
}

/** A deal idle longer than its stage's rotting days. */
export function isRotting(deal: CrmDeal, stage: CrmStage | undefined): boolean {
  if (!stage?.rottingDays || deal.idleDays === undefined) return false;
  if ((stage.kind ?? 'open') !== 'open') return false;
  return deal.idleDays >= stage.rottingDays;
}
