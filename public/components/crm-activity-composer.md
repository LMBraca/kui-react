# ActivityComposer

- **id:** `crm-activity-composer`
- **layer:** domain
- **category:** Domain
- **filePath:** `modules/domains/crm/activity/ActivityComposer.tsx`
- **status:** stable
- **since:** 2026-12

Note, task, call log, e-mail or SMS from a record: the kind is a segmented control (no tab row) and nothing is saved before the action button.

## Variants

### All five kinds, with e-mail templates

```tsx
<ActivityComposer onSubmit={save} emailTo={person.email} smsTo={person.mobile} templates={templates} />
```

### SMS refused by the consent ledger

```tsx
<ActivityComposer onSubmit={save} disabledModes={{ sms: 'This person has said no to service SMS.' }} />
```

## Full source

```tsx
import { ActivityComposer } from '@/modules/domains/crm';
<ActivityComposer onSubmit={save} emailTo={person.email} templates={templates} />
```
