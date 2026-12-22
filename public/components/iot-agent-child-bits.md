# ManagedByEndpointMark · SettingsTrialBanner · AgentChildCards

- **id:** `iot-agent-child-bits`
- **layer:** domain
- **category:** Domain
- **filePath:** `modules/domains/iot/edge/SiteChildPanels.tsx`
- **status:** beta
- **since:** 2026-12

A field device's page when its router manages it: the "Managed by its router" mark with a link to the router, the settings trial banner (countdown, what changed, Confirm / Revert when the host offers them) and the side cards (own page with Open remotely, firmware without an updater, recent changes).

## Variants

### A Modbus drive behind a router

```tsx
<AgentChildCards ownPage={{ registered: true, address }} firmware="no_updater" changes={changes} />
```

## Full source

```tsx
<ManagedByEndpointMark agent={agent} endpointHref={href} />
<SettingsTrialBanner trial={trial} endpointName={agent.endpointName} />
<AgentChildCards ownPage={page} onOpenRemotely={open} firmware="no_updater" changes={changes} />
```
