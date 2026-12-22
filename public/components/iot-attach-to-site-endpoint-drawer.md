# AttachToSiteEndpointDrawer

- **id:** `iot-attach-to-site-endpoint-drawer`
- **layer:** domain
- **category:** Domain
- **filePath:** `modules/domains/iot/edge/AttachToSiteEndpointDrawer.tsx`
- **status:** beta
- **since:** 2026-12

Attach a unit to a site endpoint in a drawer, Endpoint → Trial → Permanent: the endpoints as radio cards (Router / Edge, site, address, attached units, Seen on the same network) and Platform directly, the address and port, and What will happen (accept list, reconnect, the revert after the window). The move then runs in the same drawer. AttachToEdgeDialog is its MQ8.7 name.

## Variants

### Open it

```tsx
<AttachToSiteEndpointDrawer open unitName="DC620-2612-000014" edges={endpoints} currentLink={{ via: 'direct' }} onSubmit={attach} onCancel={close} />
```

## Full source

```tsx
<AttachToSiteEndpointDrawer open={open} unitName={unit.serial} edges={endpoints} currentLink={state.link} move={state.move} onSubmit={attach} onDetach={detach} onCancel={close} />
```
