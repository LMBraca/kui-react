# EdgeUnitsTable

- **id:** `iot-edge-units-table`
- **layer:** domain
- **category:** Domain
- **filePath:** `modules/domains/iot/edge/EdgeUnitsTable.tsx`
- **status:** beta
- **since:** 2026-12

An Edge page's Units tab: each attached unit (a link), its serial, its state (Connected, Moving · m:ss, Accepted, not seen yet), when it was attached, and Detach…. Scrolls sideways on a phone.

## Variants

### Three states

```tsx
<EdgeUnitsTable rows={units} unitHref={href} onDetach={openDetach} />
```

### No unit yet

```tsx
<EdgeUnitsTable rows={[]} />
```

## Full source

```tsx
<EdgeUnitsTable rows={units} unitHref={(r) => `/iot/devices/${r.unitId}`} renderLink={(href, label) => <Link href={href}>{label}</Link>} onDetach={openDetach} />
```
