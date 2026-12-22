# SiteEndpointView

- **id:** `iot-site-endpoint-view`
- **layer:** domain
- **category:** Domain
- **filePath:** `modules/domains/iot/edge/SiteEndpointView.tsx`
- **status:** beta
- **since:** 2026-12

A site endpoint's Site tab (an Edge or a router that announces edge): attached units, field devices it manages for them and its local endpoint as cards, then one DataTable of everything managed through it: device with its model line, kind, connection, settings (Managed, Via the router, Awaiting confirmation with the countdown), firmware, own page and status; search, Kind and Status filters, sortable columns, columns, selection and pages.

## Variants

### A router with units and field devices

```tsx
<SiteEndpointView overview={overview} rows={rows} endpointKind="router" />
```

### In Turkish

```tsx
<EdgeTextProvider messages={EDGE_MESSAGES_TR} locale="tr"><SiteEndpointView … /></EdgeTextProvider>
```

## Full source

```tsx
<SiteEndpointView overview={site.overview} rows={site.rows} endpointKind="router" deviceHref={(r) => `/iot/devices/${r.deviceId}`} onOpenPage={openRemote} onDetach={openDetach} />
```
