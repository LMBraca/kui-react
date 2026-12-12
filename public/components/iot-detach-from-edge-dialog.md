# DetachFromEdgeDialog

- **id:** `iot-detach-from-edge-dialog`
- **layer:** domain
- **category:** Domain
- **filePath:** `modules/domains/iot/edge/DetachFromEdgeDialog.tsx`
- **status:** beta
- **since:** 2026-12

Detach a unit from its Edge (a ConfirmDialog): it goes back to connecting directly and needs its own internet access; a trial too, so if it cannot reach the platform directly within the window it stays on the Edge.

## Variants

### Open it

```tsx
<DetachFromEdgeDialog open unitName="Tank level 1" onConfirm={detach} onCancel={close} />
```

### From the Units tab

```tsx
<EdgeUnitsTable rows={units} onDetach={openDetach} />
```

## Full source

```tsx
<DetachFromEdgeDialog open={open} unitName={unit.name} onConfirm={() => adapter.detach(unit.id)} onCancel={close} />
```
