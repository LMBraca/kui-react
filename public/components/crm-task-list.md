# TaskList

- **id:** `crm-task-list`
- **layer:** domain
- **category:** Domain
- **filePath:** `modules/domains/crm/activity/TaskList.tsx`
- **status:** stable
- **since:** 2026-12

Tasks, calls, meetings and e-mails to do in a DataTable: due state against the server clock, done tick, filters, delete through the ConfirmDialog.

## Variants

### Team tasks

```tsx
<TaskList tasks={tasks} now={serverNow} onToggleDone={toggle} onDelete={remove} />
```

### My day (no owner column)

```tsx
<TaskList tasks={myTasks} now={serverNow} hideOwner title="My day" onToggleDone={toggle} />
```

## Full source

```tsx
import { TaskList } from '@/modules/domains/crm';
<TaskList tasks={tasks} now={serverNow} onToggleDone={toggle} onDelete={remove} />
```
