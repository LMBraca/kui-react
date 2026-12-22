# MergeDialog

- **id:** `crm-merge-dialog`
- **layer:** domain
- **category:** Domain
- **filePath:** `modules/domains/crm/merge/MergeDialog.tsx`
- **status:** stable
- **since:** 2026-12

Two duplicates side by side: one choice per differing field, the record that stays, a live preview, and an acknowledged irreversible confirm.

## Variants

### Keep the left record

```tsx
<MergeDialog open left={a} right={b} fields={fields} references={moves} onMerge={merge} onCancel={close} />
```

### Keep the right record

```tsx
<MergeDialog open defaultSurvivor="right" left={a} right={b} fields={fields} onMerge={merge} onCancel={close} />
```

## Full source

```tsx
import { MergeDialog } from '@/modules/domains/crm';
<MergeDialog open={open} kindLabel="people" left={a} right={b} fields={fields} onMerge={merge} onCancel={close} />
```
