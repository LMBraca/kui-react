# RecordHeader

- **id:** `crm-record-header`
- **layer:** domain
- **category:** Domain
- **filePath:** `modules/domains/crm/record/RecordHeader.tsx`
- **status:** stable
- **since:** 2026-12

Top of a person or company record: photo or logo, name, company types, owner, tags, key facts, header actions, and for staff the "removed by <partner>" mark.

## Variants

### Company with facts and actions

```tsx
<RecordHeader record={company} actions={<><Button>Edit</Button><Button>New deal</Button></>} />
```

### Person removed by a partner (staff view)

```tsx
<RecordHeader record={{ …person, removedByPartner: { partnerName: 'Nordwind Distribution', removedAt: '2026-12-10' } }} onOwnerClick={changeOwner} />
```

## Full source

```tsx
import { RecordHeader } from '@/modules/domains/crm';
<RecordHeader record={company} actions={<Button>Edit</Button>} />
```
