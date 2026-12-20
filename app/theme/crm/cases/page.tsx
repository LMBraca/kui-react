'use client';
import { useState } from 'react';
import { CaseThread } from '@/modules/domains/crm/case/CaseThread';
import type { CrmCase, CrmCaseMessage } from '@/modules/domains/crm/types';
import { CANNED, CASE, CASE_THREAD, DEMO_NOW, DEMO_TZ } from '../crm.data';

export default function CrmCasesPage() {
  const [caseInfo, setCaseInfo] = useState<CrmCase>(CASE);
  const [thread, setThread] = useState<CrmCaseMessage[]>(CASE_THREAD);

  return (
    <>
      <h2 className="text-lg font-semibold text-text-primary">Service case</h2>
      <CaseThread
        caseInfo={caseInfo}
        thread={thread}
        cannedReplies={CANNED}
        now={DEMO_NOW}
        locale="en-US"
        timeZone={DEMO_TZ}
        onSend={({ body, internal }) =>
          setThread((all) => [...all, { id: `m-${all.length + 1}`, author: 'Selin Aydın', from: 'staff', at: new Date().toISOString(), body, internal }])
        }
        onStatusChange={(status) => setCaseInfo((c) => ({ ...c, status }))}
      />
    </>
  );
}
