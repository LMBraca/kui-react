# LeadCard

- **id:** `crm-lead-card`
- **layer:** domain
- **category:** Domain
- **filePath:** `modules/domains/crm/lead/LeadCard.tsx`
- **status:** stable
- **since:** 2026-12

One inbound request: source and campaign, status, score and hot mark, owner, value and products, and the first-response SLA.

## Variants

### Hot, unassigned, SLA running

```tsx
<LeadCard lead={lead} now={serverNow} actions={<><Button>Convert</Button><Button>Disqualify</Button></>} />
```

### Response overdue

```tsx
<LeadCard lead={{ …lead, slaDueAt: '2026-12-17T10:00:00Z' }} now={serverNow} />
```

## Full source

```tsx
import { LeadCard } from '@/modules/domains/crm';
<LeadCard lead={lead} now={serverNow} actions={…} />
```
