'use client';
import { useId, useMemo, useRef, useState } from 'react';
import { cn } from '@/libs/utils/cn';
import { KanbanBoard, type KanbanCard, type KanbanColumn } from '@/modules/app/KanbanBoard';
import { Badge } from '@/modules/ui/Badge';
import { Checkbox } from '@/modules/ui/Checkbox';
import { ConfirmDialog } from '@/modules/ui/ConfirmDialog';
import { Select } from '@/modules/ui/Select';
import { fillCrmText, formatMoneyList } from '../format';
import { DealCard, type DealCardMessages } from './DealCard';
import { isRotting, pipelineTotals } from './pipeline';
import type { CrmDeal, CrmStage } from '../types';

export type PipelineBoardMessages = {
  board: string;
  /** `{count}` */
  deals: string;
  /** `{total}` */
  total: string;
  /** `{total}` */
  weighted: string;
  won: string;
  lost: string;
  empty: string;
  owner: string;
  allOwners: string;
  rottingOnly: string;
  lostTitle: string;
  /** `{deal}`, `{stage}` */
  lostMessage: string;
  lostReason: string;
  markLost: string;
  cancel: string;
  /** Screen-reader hint on every card. */
  keyboardHint: string;
  /** `{deal}`, `{from}`, `{to}` */
  moved: string;
};

export const DEFAULT_PIPELINE_BOARD_MESSAGES: PipelineBoardMessages = {
  board: 'Pipeline',
  deals: '{count} deals',
  total: 'Total {total}',
  weighted: 'Weighted {total}',
  won: 'Won',
  lost: 'Lost',
  empty: 'Drop a deal here',
  owner: 'Owner',
  allOwners: 'All owners',
  rottingOnly: 'Idle too long only',
  lostTitle: 'Mark deal lost',
  lostMessage: '{deal} moves to {stage}. Its quote request is closed as lost.',
  lostReason: 'Reason',
  markLost: 'Mark lost',
  cancel: 'Cancel',
  keyboardHint: 'Alt + Left or Right moves the deal to another stage',
  moved: '{deal} moved from {from} to {to}',
};

export type PipelineMoveExtra = { lostReason?: string };

export type PipelineBoardProps = {
  stages: CrmStage[];
  deals: CrmDeal[];
  /**
   * After a drag or Alt + arrow move (optimistic). Return / resolve `false` or throw to put the deal back. A move to a
   * `lost` stage asks for a reason first (ConfirmDialog); cancelling puts the deal back without calling this.
   */
  onDealMove?: (deal: CrmDeal, toStageId: string, index: number, extra: PipelineMoveExtra) => Promise<void | boolean> | void | boolean;
  /** Blocks a drop (a stage's required fields missing). */
  canMove?: (deal: CrmDeal, fromStageId: string, toStageId: string) => boolean;
  /** Click or Enter on a card. */
  onDealOpen?: (deal: CrmDeal) => void;
  /** Order inside a stage carries meaning (default false: deals only move between stages). */
  reorderWithinStage?: boolean;
  /** Hides the owner / rotting filter row. */
  hideFilters?: boolean;
  locale?: string;
  messages?: Partial<PipelineBoardMessages>;
  dealCardMessages?: Partial<DealCardMessages>;
  className?: string;
};

/**
 * PipelineBoard — deals in stages on the app KanbanBoard: drag between stages, or Alt + Left / Right from the
 * keyboard (announced). Each stage shows its count, total and weighted total per currency; won and lost stages are
 * marked. A move to a lost stage asks for the reason in the ConfirmDialog. Filters: owner and "idle too long".
 */
export function PipelineBoard({
  stages,
  deals,
  onDealMove,
  canMove,
  onDealOpen,
  reorderWithinStage = false,
  hideFilters = false,
  locale = 'en-US',
  messages,
  dealCardMessages,
  className,
}: PipelineBoardProps) {
  const m = { ...DEFAULT_PIPELINE_BOARD_MESSAGES, ...messages };
  const uid = useId();
  const [owner, setOwner] = useState('');
  const [rottingOnly, setRottingOnly] = useState(false);
  const [lostAsk, setLostAsk] = useState<{ deal: CrmDeal; stage: CrmStage } | null>(null);
  const resolver = useRef<((reason: string | null) => void) | null>(null);

  const stageById = useMemo(() => new Map(stages.map((s) => [s.id, s])), [stages]);
  const owners = useMemo(
    () => Array.from(new Map(deals.filter((d) => d.owner).map((d) => [d.owner!.id, d.owner!.name]))),
    [deals],
  );

  const shown = deals.filter(
    (d) => (!owner || d.owner?.id === owner) && (!rottingOnly || isRotting(d, stageById.get(d.stageId))),
  );
  const totals = pipelineTotals(stages, shown);

  const columns: KanbanColumn<CrmDeal>[] = stages.map((stage, i) => {
    const t = totals[i];
    const kind = stage.kind ?? 'open';
    return {
      id: stage.id,
      title: kind === 'open' ? `${stage.name} · ${stage.probability} %` : stage.name,
      badge: kind === 'won' ? <Badge variant="success" size="sm">{m.won}</Badge> : kind === 'lost' ? <Badge variant="error" size="sm">{m.lost}</Badge> : undefined,
      summary: (
        <span className="flex flex-col gap-0.5 text-xs" data-part="stage-totals">
          <span className="text-text-secondary">{fillCrmText(m.deals, { count: t.count })}</span>
          <span className="font-medium text-text-primary">{fillCrmText(m.total, { total: formatMoneyList(t.total, locale) })}</span>
          {kind === 'open' && (
            <span className="text-text-secondary">{fillCrmText(m.weighted, { total: formatMoneyList(t.weighted, locale) })}</span>
          )}
        </span>
      ),
    };
  });

  const cards: KanbanCard<CrmDeal>[] = shown.map((d) => ({ id: d.id, columnId: d.stageId, title: d.title, data: d }));

  function askLost(deal: CrmDeal, stage: CrmStage): Promise<string | null> {
    return new Promise((resolve) => {
      resolver.current = resolve;
      setLostAsk({ deal, stage });
    });
  }

  function settleLost(reason: string | null) {
    resolver.current?.(reason);
    resolver.current = null;
    setLostAsk(null);
  }

  async function handleMove(card: KanbanCard<CrmDeal>, _from: string, to: string, index: number) {
    const deal = card.data!;
    const stage = stageById.get(to);
    let extra: PipelineMoveExtra = {};
    if (stage && (stage.kind ?? 'open') === 'lost' && deal.stageId !== to) {
      const reason = await askLost(deal, stage);
      if (reason === null) return false;
      extra = { lostReason: reason };
    }
    if (!onDealMove) return undefined;
    return onDealMove(deal, to, index, extra);
  }

  return (
    <section aria-label={m.board} className={cn('crm-pipeline-board space-y-3', className)}>
      {!hideFilters && (owners.length > 1 || stages.some((s) => s.rottingDays)) && (
        <div className="flex flex-wrap items-end gap-4" data-part="filters">
          {owners.length > 1 && (
            <Select
              id={`${uid}-owner`}
              label={m.owner}
              value={owner}
              onChange={(e) => setOwner(e.target.value)}
              options={[{ value: '', label: m.allOwners }, ...owners.map(([value, label]) => ({ value, label }))]}
              className="w-56"
            />
          )}
          {stages.some((s) => s.rottingDays) && (
            <Checkbox
              id={`${uid}-rotting`}
              label={m.rottingOnly}
              checked={rottingOnly}
              onChange={(e) => setRottingOnly(e.target.checked)}
              className="pb-2"
            />
          )}
        </div>
      )}
      <KanbanBoard<CrmDeal>
        ariaLabel={m.board}
        columns={columns}
        cards={cards}
        reorderWithinColumn={reorderWithinStage}
        collapsible
        canMove={canMove ? (c, from, to) => canMove(c.data!, from, to) : undefined}
        onCardMove={handleMove}
        onCardClick={onDealOpen ? (c) => onDealOpen(c.data!) : undefined}
        renderCard={(c) => (
          <DealCard deal={c.data!} stage={stageById.get(c.columnId)} locale={locale} messages={dealCardMessages} />
        )}
        messages={{
          emptyColumn: m.empty,
          cardKeyboardHint: m.keyboardHint,
          moveAnnouncement: (deal, from, to) => fillCrmText(m.moved, { deal, from, to }),
        }}
      />
      <ConfirmDialog
        open={lostAsk !== null}
        tone="warning"
        title={m.lostTitle}
        message={lostAsk ? fillCrmText(m.lostMessage, { deal: lostAsk.deal.title, stage: lostAsk.stage.name }) : undefined}
        input={{ kind: 'text', label: m.lostReason, required: true }}
        confirmLabel={m.markLost}
        cancelLabel={m.cancel}
        onConfirm={({ value }) => settleLost(value)}
        onCancel={() => settleLost(null)}
      />
    </section>
  );
}

