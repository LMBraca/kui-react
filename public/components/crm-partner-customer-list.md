# PartnerCustomerList

- **id:** `crm-partner-customer-list`
- **layer:** domain
- **category:** Domain
- **filePath:** `modules/domains/crm/partner/PartnerCustomerList.tsx`
- **status:** stable
- **since:** 2026-12

The partner portal’s "My customers": partner-scoped rows in a DataTable, no staff fields; removing hides the record for the partner only.

## Variants

### With add and remove

```tsx
<PartnerCustomerList customers={mine} now={serverNow} onAdd={add} onOpen={open} onRemove={hide} />
```

### Empty

```tsx
<PartnerCustomerList customers={[]} onAdd={add} />
```

## Full source

```tsx
import { PartnerCustomerList } from '@/modules/domains/crm';
<PartnerCustomerList customers={mine} now={serverNow} onAdd={add} onRemove={hide} />
```
