# CaseThread

- **id:** `crm-case-thread`
- **layer:** domain
- **category:** Domain
- **filePath:** `modules/domains/crm/case/CaseThread.tsx`
- **status:** stable
- **since:** 2026-12

A service case on ChatThread: status, priority, order and serial, SLA, internal notes, canned replies, reply / note switch, status on Apply.

## Variants

### Staff, with composer

```tsx
<CaseThread caseInfo={caseInfo} thread={messages} cannedReplies={canned} now={serverNow} onSend={send} onStatusChange={setStatus} />
```

### Read only, resolved

```tsx
<CaseThread caseInfo={{ …caseInfo, status: 'resolved' }} thread={messages} />
```

## Full source

```tsx
import { CaseThread } from '@/modules/domains/crm';
<CaseThread caseInfo={caseInfo} thread={messages} onSend={send} onStatusChange={setStatus} />
```
