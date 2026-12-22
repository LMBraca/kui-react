# DueCalendar

- **id:** `crm-due-calendar`
- **layer:** domain
- **category:** Domain
- **filePath:** `modules/domains/crm/activity/DueCalendar.tsx`
- **status:** stable
- **since:** 2026-12

Due dates per person or for the team on the app Calendar, coloured by state with a legend; drag to reschedule when the host allows it.

## Variants

### Team month, drag to reschedule

```tsx
<DueCalendar tasks={tasks} now={serverNow} people={team} onReschedule={move} />
```

### Agenda, read only

```tsx
<DueCalendar tasks={tasks} now={serverNow} defaultView="agenda" />
```

## Full source

```tsx
import { DueCalendar } from '@/modules/domains/crm';
<DueCalendar tasks={tasks} now={serverNow} people={team} onReschedule={move} />
```
