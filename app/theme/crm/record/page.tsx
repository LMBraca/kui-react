'use client';
import { useState } from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faCodeMerge, faPen, faPlus } from '@fortawesome/free-solid-svg-icons';
import { InlineAlert } from '@/modules/app/InlineAlert';
import { Button } from '@/modules/ui/Button';
import { RecordHeader } from '@/modules/domains/crm/record/RecordHeader';
import { ActivityComposer, type ActivityComposerValue } from '@/modules/domains/crm/activity/ActivityComposer';
import { ActivityTimeline } from '@/modules/domains/crm/activity/ActivityTimeline';
import { ConsentList } from '@/modules/domains/crm/consent/ConsentList';
import { MergeDialog } from '@/modules/domains/crm/merge/MergeDialog';
import { hasConsent } from '@/modules/domains/crm/consent/consent';
import type { CrmActivity, CrmConsentRow } from '@/modules/domains/crm/types';
import {
  ACTIVITIES, CONSENT, DEMO_NOW, DEMO_TZ, MERGE_FIELDS, MERGE_PAIR, MERGE_REFERENCES, RECORD, TEMPLATES,
} from '../crm.data';

const KIND_OF: Record<ActivityComposerValue['mode'], CrmActivity['kind']> = { note: 'note', task: 'task', call: 'call', email: 'email', sms: 'sms' };

export default function CrmRecordPage() {
  const [activities, setActivities] = useState<CrmActivity[]>(ACTIVITIES);
  const [consent, setConsent] = useState<CrmConsentRow[]>(CONSENT);
  const [merging, setMerging] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const smsBlocked = !hasConsent(consent, 'sms', 'service');

  function add(value: ActivityComposerValue) {
    const title =
      value.mode === 'note' ? 'Note'
        : value.mode === 'sms' ? `SMS to ${value.to}`
          : value.mode === 'email' ? `E-mail: ${value.subject}`
            : value.subject;
    setActivities((all) => [
      { id: `new-${all.length}`, kind: KIND_OF[value.mode], at: new Date().toISOString(), title, body: value.body || undefined, actor: 'Selin Aydın', ...(value.mode === 'call' ? { outcome: value.outcome } : {}) },
      ...all,
    ]);
    setNotice(`${title} saved on the timeline.`);
  }

  return (
    <>
      <RecordHeader
        record={RECORD}
        locale="en-US"
        actions={
          <>
            <Button size="sm" variant="outline" iconLeft={<FontAwesomeIcon icon={faPen} className="h-3.5 w-3.5" aria-hidden="true" />}>Edit</Button>
            <Button size="sm" variant="outline" onClick={() => setMerging(true)} iconLeft={<FontAwesomeIcon icon={faCodeMerge} className="h-3.5 w-3.5" aria-hidden="true" />}>
              Merge duplicates
            </Button>
            <Button size="sm" iconLeft={<FontAwesomeIcon icon={faPlus} className="h-3.5 w-3.5" aria-hidden="true" />}>New deal</Button>
          </>
        }
      />
      <div role="status">{notice && <InlineAlert variant="success" message={notice} />}</div>
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <ActivityComposer
          onSubmit={add}
          emailTo="jonas@lindenhof.example"
          smsTo="+31 6 0000 0000"
          templates={TEMPLATES}
          disabledModes={smsBlocked ? { sms: 'This person has said no to service SMS.' } : undefined}
        />
        <div className="rounded-xl border border-border bg-surface-raised p-4">
          <ActivityTimeline activities={activities} locale="en-US" timeZone={DEMO_TZ} />
        </div>
      </div>
      <ConsentList
        rows={consent}
        showIys
        locale="en-US"
        timeZone={DEMO_TZ}
        onRecord={(entry) => {
          setConsent((rows) => [
            ...rows,
            { id: `cr-${rows.length + 1}`, channel: entry.channel, purpose: entry.purpose, granted: entry.granted, source: 'staff', at: DEMO_NOW, text: entry.note, by: 'Selin Aydın' },
          ]);
          setNotice('Consent recorded in the ledger.');
        }}
        onExport={() => setNotice('The consent history was exported as proof (demo).')}
      />
      <MergeDialog
        open={merging}
        kindLabel="people"
        left={MERGE_PAIR.left}
        right={MERGE_PAIR.right}
        fields={MERGE_FIELDS}
        references={MERGE_REFERENCES}
        onMerge={({ survivor }) => {
          setMerging(false);
          setNotice(`Merged into ${survivor === 'left' ? MERGE_PAIR.left.name : MERGE_PAIR.right.name}.`);
        }}
        onCancel={() => setMerging(false)}
      />
    </>
  );
}
