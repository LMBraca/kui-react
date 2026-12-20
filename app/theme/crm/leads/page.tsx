'use client';
import { useState } from 'react';
import { InlineAlert } from '@/modules/app/InlineAlert';
import { Button } from '@/modules/ui/Button';
import { confirmDialog } from '@/modules/ui/ConfirmDialog';
import { LeadCard } from '@/modules/domains/crm/lead/LeadCard';
import type { CrmLead } from '@/modules/domains/crm/types';
import { DEMO_NOW, DEMO_TZ, LEADS } from '../crm.data';

export default function CrmLeadsPage() {
  const [leads, setLeads] = useState<CrmLead[]>(LEADS);
  const [notice, setNotice] = useState<string | null>(null);
  const set = (lead: CrmLead, status: CrmLead['status'], text: string) => {
    setLeads((all) => all.map((l) => (l.id === lead.id ? { ...l, status } : l)));
    setNotice(text);
  };

  return (
    <>
      <h2 className="text-lg font-semibold text-text-primary">My leads</h2>
      <div role="status">{notice && <InlineAlert variant="success" message={notice} />}</div>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {leads.map((lead) => (
          <LeadCard
            key={lead.id}
            lead={lead}
            now={DEMO_NOW}
            timeZone={DEMO_TZ}
            locale="en-US"
            actions={
              lead.status === 'new' || lead.status === 'contacted' || lead.status === 'qualified' ? (
                <>
                  <Button size="xs" variant="outline" onClick={() => set(lead, 'converted', `${lead.name} became a deal.`)}>Convert</Button>
                  <Button
                    size="xs"
                    variant="ghost"
                    onClick={async () => {
                      const answer = await confirmDialog({
                        title: 'Disqualify lead',
                        message: `${lead.name} leaves the open leads. The source request is told.`,
                        tone: 'warning',
                        input: { kind: 'text', label: 'Reason', required: true },
                        confirmLabel: 'Disqualify',
                      });
                      if (answer) set(lead, 'disqualified', `${lead.name} was disqualified (${answer.value}).`);
                    }}
                  >
                    Disqualify
                  </Button>
                </>
              ) : undefined
            }
          />
        ))}
      </div>
    </>
  );
}
