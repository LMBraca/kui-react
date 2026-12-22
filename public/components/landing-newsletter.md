# NewsletterSignup

- **id:** `landing-newsletter`
- **layer:** domain
- **category:** Domain
- **filePath:** `modules/domains/landing/newsletter/NewsletterSignup.tsx`
- **status:** stable
- **since:** 2026-11

An e-mail sign-up with a required consent box and a privacy link; the host sends the address on. A centred page section, or a row for a site footer (layout="footer").

## Variants

### Sign-up

```tsx
<NewsletterSignup title="Stay in the loop" privacyHref="/privacy" onSubscribe={async (email) => subscribe(email)} />
```

### The service refuses (shows the error)

```tsx
<NewsletterSignup onSubscribe={async (email) => subscribe(email)} labels={{ failed: 'That did not work.' }} />
```

### In a site footer (layout="footer")

```tsx
<NewsletterSignup layout="footer" title="Stay in the loop" subtitle="Product news and practical guides, about once a month." privacyHref="/privacy" onSubscribe={async (email) => subscribe(email)} />
```

## Full source

```tsx
import { NewsletterSignup } from '@/modules/domains/landing/newsletter/NewsletterSignup';
<NewsletterSignup onSubscribe={async (email) => subscribe(email)} privacyHref="/privacy" />
```
