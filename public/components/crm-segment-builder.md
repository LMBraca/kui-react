# SegmentBuilder

- **id:** `crm-segment-builder`
- **layer:** domain
- **category:** Domain
- **filePath:** `modules/domains/crm/segment/SegmentBuilder.tsx`
- **status:** stable
- **since:** 2026-12

Condition rows in groups joined with And / Or, the segment in words, Count people, and Save only (no autosave).

## Variants

### Two groups

```tsx
<SegmentBuilder fields={fields} value={segment} onSave={save} onCount={count} />
```

### New segment

```tsx
<SegmentBuilder fields={fields} onSave={save} />
```

## Full source

```tsx
import { SegmentBuilder } from '@/modules/domains/crm';
<SegmentBuilder fields={fields} value={segment} onSave={save} onCount={count} />
```
