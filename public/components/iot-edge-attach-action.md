# EdgeAttachAction

- **id:** `iot-edge-attach-action`
- **layer:** domain
- **category:** Domain
- **filePath:** `modules/domains/iot/edge/EdgeAttachAction.tsx`
- **status:** beta
- **since:** 2026-12

A unit page's More menu with Attach to Edge… or Detach from Edge…, wired to the dialogs and the progress through an EdgeAdapter (useEdgeAttach gives the item and the dialogs for a host's own menu). Without canAttach the item is left out, never disabled.

## Variants

### The unit comes back through the Edge

```tsx
<EdgeAttachAction adapter={adapter} unitId={id} unitName={name} canAttach />
```

### The unit never comes back (20 s window)

```tsx
<EdgeAttachAction adapter={adapter} unitId={id} unitName={name} canAttach confirmWindowSeconds={20} />
```

## Full source

```tsx
<EdgeAttachAction adapter={edgeAdapter} unitId={unit.id} unitName={unit.name} canAttach={can.manage} items={otherMoreItems} onChange={refresh} />
```
