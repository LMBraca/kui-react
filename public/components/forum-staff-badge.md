# StaffBadge

- **id:** `forum-staff-badge`
- **layer:** domain
- **category:** Domain
- **filePath:** `modules/domains/forum/user/StaffBadge.tsx`
- **status:** stable
- **since:** 2026-11

Verified-employee pill: check icon and "<Org> staff" in white on the organisation colour (a colour dark in both themes), with a soft ring; without one, the pressed primary colour with its own text colour. Shown in the post author column and on ForumUserCard.

## Variants

### Organisations

```tsx
<StaffBadge org="Northwind" colour="oklch(0.491 0.241 292.6)" />
<StaffBadge org="Acme" />
```

### On ForumUserCard

```tsx
<ForumUserCard user={{ username: 'mod_jane', staff: { org: 'Northwind', colour: 'oklch(0.491 0.241 292.6)' } }} />
```

## Full source

```tsx
import { StaffBadge } from '@/modules/domains/forum/user/StaffBadge';
<StaffBadge org="Northwind" colour="oklch(0.491 0.241 292.6)" />
```
