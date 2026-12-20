'use client';
import { useState } from 'react';
import { InlineAlert } from '@/modules/app/InlineAlert';
import { PipelineBoard } from '@/modules/domains/crm/pipeline/PipelineBoard';
import { formatMoneyList } from '@/modules/domains/crm/format';
import { weightedForecast } from '@/modules/domains/crm/pipeline/pipeline';
import type { CrmDeal } from '@/modules/domains/crm/types';
import { DEALS, STAGES } from '../crm.data';

export default function CrmPipelinePage() {
  const [deals, setDeals] = useState<CrmDeal[]>(DEALS);
  const [notice, setNotice] = useState<string | null>(null);
  const stageName = (id: string) => STAGES.find((s) => s.id === id)?.name ?? id;

  return (
    <>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-lg font-semibold text-text-primary">Pipeline: Hardware</h2>
        <p className="text-sm text-text-secondary">Weighted forecast: {formatMoneyList(weightedForecast(STAGES, deals), 'en-US')}</p>
      </div>
      <div role="status">{notice && <InlineAlert variant="success" message={notice} />}</div>
      <PipelineBoard
        stages={STAGES}
        deals={deals}
        locale="en-US"
        onDealMove={(deal, to, _index, extra) => {
          setDeals((all) => all.map((d) => (d.id === deal.id ? { ...d, stageId: to, idleDays: 0 } : d)));
          setNotice(`${deal.title} moved to ${stageName(to)}${extra.lostReason ? ` (reason: ${extra.lostReason})` : ''}.`);
        }}
      />
    </>
  );
}
