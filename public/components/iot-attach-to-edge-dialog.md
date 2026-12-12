# AttachToEdgeDialog

- **id:** `iot-attach-to-edge-dialog`
- **layer:** domain
- **category:** Domain
- **filePath:** `modules/domains/iot/edge/AttachToEdgeDialog.tsx`
- **status:** beta
- **since:** 2026-12

Attach a unit to a site Edge: the Edges as a radio list (same site first, attached units, online or offline; an offline Edge can be chosen), the address the unit dials (prefilled from the Edge's local name, host name or IP checked) and the port (default 8883), and a callout that the trial change undoes itself if the unit is not back within the confirm window.

## Variants

### Open it

```tsx
<AttachToEdgeDialog open unitName="Tank level 4" edges={edges} onSubmit={attach} onCancel={close} />
```

### Inside EdgeAttachAction

```tsx
<EdgeAttachAction adapter={adapter} unitId={id} unitName={name} canAttach />
```

## Full source

```tsx
<AttachToEdgeDialog open={open} unitName={unit.name} edges={edges} onSubmit={({ edgeId, host, port }) => adapter.attach(unit.id, { edgeId, host, port })} onCancel={close} />
```
