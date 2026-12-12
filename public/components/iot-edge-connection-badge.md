# EdgeConnectionBadge

- **id:** `iot-edge-connection-badge`
- **layer:** domain
- **category:** Domain
- **filePath:** `modules/domains/iot/edge/EdgeConnectionBadge.tsx`
- **status:** beta
- **since:** 2026-12

How a unit reaches the platform: "Direct to the platform" (neutral) or "Via Edge · <name>" (secondary, violet). A unit that is offline because its Edge is offline also says "Edge offline".

## Variants

### Direct and via an Edge

```tsx
<EdgeConnectionBadge link={{ via: 'edge', edgeId, edgeName }} />
```

### Offline because the Edge is

```tsx
<EdgeConnectionBadge link={{ via: 'edge', edgeId, edgeName, edgeOnline: false }} unitOnline={false} />
```

## Full source

```tsx
<EdgeConnectionBadge link={unit.link} unitOnline={unit.online} />
```
