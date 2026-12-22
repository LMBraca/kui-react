# CaseRateCard

- **id:** `crm-case-rate-card`
- **layer:** domain
- **category:** Domain
- **filePath:** `modules/domains/crm/case/CaseRateCard.tsx`
- **status:** stable
- **since:** 2026-12

One partner’s codes and cases on StatCard tiles: bought, used, used with a case, cases complete, the case rate with a meter ("—" when nothing is used) and the open flags.

## Variants

### Figures, rate and open flags

```tsx
<CaseRateCard partner="Nordwind Distribution" period="Last 12 months" figures={{ bought: 48, used: 31, withCase: 24, complete: 15, cases: 19, openFlags: 2 }} flagsHref={flags} casesHref={cases} />
```

### No code used yet

```tsx
<CaseRateCard figures={{ bought: 10, used: 0, withCase: 0, complete: 0, openFlags: 0 }} />
```

## Full source

```tsx
import { CaseRateCard } from '@/modules/domains/crm';
<CaseRateCard partner="Nordwind Distribution" figures={figures} flagsHref={flags} casesHref={cases} />
```
