# DeviceManagementPanel

- **id:** `iot-device-management-panel`
- **layer:** domain
- **category:** Domain
- **filePath:** `modules/domains/iot/mgmt/DeviceManagementPanel.tsx`
- **status:** beta
- **since:** 2026-10

What a device managed over MQTT (mgmt/1) says about itself, read on demand: Status (current values, active alarms, running jobs; a job read again or cancelled behind a confirmation), Logs (page after page, lowest level filter, in the LogViewer) and Diagnostics (label/value rows). A device without mgmt says why.

## Variants

### A managed device

```tsx
<DeviceManagementPanel adapter={adapter} deviceId={deviceId} />
```

### Firmware without every capability

```tsx
<DeviceManagementPanel adapter={adapter} deviceId={deviceId} />
```

## Full source

```tsx
<DeviceManagementPanel adapter={mgmtAdapter} deviceId={deviceId} />
```
