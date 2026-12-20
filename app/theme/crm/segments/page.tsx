'use client';
import { useState } from 'react';
import { InlineAlert } from '@/modules/app/InlineAlert';
import { SegmentBuilder } from '@/modules/domains/crm/segment/SegmentBuilder';
import type { CrmSegment } from '@/modules/domains/crm/types';
import { SEGMENT, SEGMENT_FIELDS } from '../crm.data';

export default function CrmSegmentsPage() {
  const [segment, setSegment] = useState<CrmSegment>(SEGMENT);
  const [notice, setNotice] = useState<string | null>(null);

  return (
    <>
      <div>
        <h2 className="text-lg font-semibold text-text-primary">Segment: gateway warranty ends soon</h2>
        <p className="text-sm text-text-secondary">Dynamic: computed when used. Usable as an audience for member-area campaigns and downloads.</p>
      </div>
      <div role="status">{notice && <InlineAlert variant="success" message={notice} />}</div>
      <div className="rounded-xl border border-border bg-surface-base p-5">
        <SegmentBuilder
          fields={SEGMENT_FIELDS}
          value={segment}
          onSave={(next) => { setSegment(next); setNotice('Segment saved.'); }}
          onCount={(draft) => Promise.resolve(18 + draft.groups.reduce((n, g) => n + g.conditions.length, 0) * 7)}
        />
      </div>
    </>
  );
}
