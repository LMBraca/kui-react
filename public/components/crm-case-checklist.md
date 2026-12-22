# CaseChecklist

- **id:** `crm-case-checklist`
- **layer:** domain
- **category:** Domain
- **filePath:** `modules/domains/crm/case/CaseChecklist.tsx`
- **status:** stable
- **since:** 2026-12

What a case holds and misses: done / missing / optional rows with counts, hints and an Add action, a completeness bar, and "Case complete" or "Case open, Missing: …".

## Variants

### Case open (Add marks an item done)

```tsx
<CaseChecklist items={items} onItemAction={add} />
```

### Case complete

```tsx
<CaseChecklist items={items} />
```

## Full source

```tsx
import { CaseChecklist } from '@/modules/domains/crm';
<CaseChecklist items={items} onItemAction={add} />
```
