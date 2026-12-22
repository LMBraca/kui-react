# DealCard

- **id:** `crm-deal-card`
- **layer:** domain
- **category:** Domain
- **filePath:** `modules/domains/crm/pipeline/DealCard.tsx`
- **status:** stable
- **since:** 2026-12

One deal: company, value, expected close, owner, next step, partner of a registered deal, tags and the idle mark.

## Variants

### Open deal with next step

```tsx
<DealCard deal={deal} stage={stage} showProbability onOpen={open} />
```

### Idle too long, partner deal

```tsx
<DealCard deal={{ …deal, partner: 'Nordwind Distribution', idleDays: 11 }} stage={{ rottingDays: 10, … }} />
```

## Full source

```tsx
import { DealCard } from '@/modules/domains/crm';
<DealCard deal={deal} stage={stage} />
```
