'use client';
import { useState } from 'react';
import { CaseChecklist } from '@/modules/domains/crm/case/CaseChecklist';
import { CaseRateCard } from '@/modules/domains/crm/case/CaseRateCard';
import type { CrmCaseItem } from '@/modules/domains/crm/types';
import { CASE_RATE, CASE_RATE_NEW_PARTNER, CODE_CASE_ADDED, CODE_CASE_ITEMS, CODE_CASE_NUMBER, PARTNER_NAME } from '../crm.data';

/** Code cases: what a partner did with each code it bought. The checklist of one case, then the staff's case-rate cards. */
export default function CrmCodeCasesPage() {
  const [items, setItems] = useState<CrmCaseItem[]>(CODE_CASE_ITEMS);

  return (
    <>
      <div>
        <h2 className="text-lg font-semibold text-text-primary">Code cases</h2>
        <p className="text-sm text-text-secondary">
          A partner opens a case for the installation each code went into. Nothing is mandatory; the checklist says what is still missing.
        </p>
      </div>

      <section aria-labelledby="code-case-heading" className="space-y-3">
        <h3 id="code-case-heading" className="text-base font-semibold text-text-primary">
          {CODE_CASE_NUMBER} · {PARTNER_NAME}
        </h3>
        <div className="max-w-xl">
          <CaseChecklist
            items={items}
            headingLevel={4}
            onItemAction={(item) =>
              setItems((all) => all.map((i) => (i.id === item.id ? { ...i, ...CODE_CASE_ADDED[i.id], state: 'done' as const, action: { label: 'Replace' } } : i)))
            }
          />
        </div>
      </section>

      <section aria-labelledby="case-rate-heading" className="space-y-3">
        <h3 id="case-rate-heading" className="text-base font-semibold text-text-primary">Case rate per partner (staff only)</h3>
        <div className="grid gap-4 xl:grid-cols-2">
          <CaseRateCard
            partner={PARTNER_NAME}
            period="Last 12 months"
            figures={CASE_RATE}
            flagsHref="#flags"
            casesHref="#code-cases"
            headingLevel={4}
            locale="en-US"
          />
          <CaseRateCard partner="Brunnwald Kältetechnik GmbH" period="Last 12 months" figures={CASE_RATE_NEW_PARTNER} headingLevel={4} locale="en-US" />
        </div>
      </section>
    </>
  );
}
