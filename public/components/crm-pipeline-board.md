# PipelineBoard

- **id:** `crm-pipeline-board`
- **layer:** domain
- **category:** Domain
- **filePath:** `modules/domains/crm/pipeline/PipelineBoard.tsx`
- **status:** stable
- **since:** 2026-12

Deals in stages on the KanbanBoard: drag or Alt + Left / Right, totals and weighted totals per currency, a lost move asks for the reason.

## Variants

### With owner and idle filters

```tsx
<PipelineBoard stages={stages} deals={deals} onDealMove={move} onDealOpen={open} />
```

### Board only

```tsx
<PipelineBoard stages={stages} deals={deals} hideFilters onDealMove={move} />
```

## Full source

```tsx
import { PipelineBoard } from '@/modules/domains/crm';
<PipelineBoard stages={stages} deals={deals} onDealMove={move} />
```
