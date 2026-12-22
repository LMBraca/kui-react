# CrmDashboard

- **id:** `crm-dashboard`
- **layer:** domain
- **category:** Domain
- **filePath:** `modules/domains/crm/dashboard/CrmDashboard.tsx`
- **status:** stable
- **since:** 2026-12

Report cards: KPI row on StatCard with arrowed deltas, ranked BarList cards (funnel, stages, sources) and the lead-response SLA meter.

## Variants

### KPIs, funnel and SLA

```tsx
<CrmDashboard kpis={kpis} cards={[funnel]} sla={{ met: 172, total: 191 }} />
```

### Revenue by source, SLA far below target

```tsx
<CrmDashboard cards={[{ title: 'Revenue by first-touch source', currency: 'EUR', showPercent: true, rows }]} sla={{ met: 31, total: 50 }} />
```

## Full source

```tsx
import { CrmDashboard } from '@/modules/domains/crm';
<CrmDashboard kpis={kpis} cards={cards} sla={{ met: 172, total: 191 }} />
```
