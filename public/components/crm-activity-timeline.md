# ActivityTimeline

- **id:** `crm-activity-timeline`
- **layer:** domain
- **category:** Domain
- **filePath:** `modules/domains/crm/activity/ActivityTimeline.tsx`
- **status:** stable
- **since:** 2026-12

One timeline per customer on the ui Timeline: activities and events other plugins write, filtered by kind with toggle buttons.

## Variants

### With the kind filter

```tsx
<ActivityTimeline activities={activities} timeZone={viewerZone} />
```

### Calls only, load older

```tsx
<ActivityTimeline activities={activities} defaultSelectedKinds={['call']} hasMore onLoadMore={loadOlder} />
```

## Full source

```tsx
import { ActivityTimeline } from '@/modules/domains/crm';
<ActivityTimeline activities={activities} />
```
