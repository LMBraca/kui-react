# WriteValueForm

- **id:** `iot-write-value-form`
- **layer:** domain
- **category:** Domain
- **filePath:** `modules/domains/iot/settings/WriteValueForm.tsx`
- **status:** beta
- **since:** 2026-11

"Write a value" for a device that manages itself over mgmt/1: its writable points (remote: true) and the scalar settings of its sections, searchable by key, with the current value when known. A point goes through the point writer, a setting is a desired change of its section (dry run, rev, the device's trial for a connectivity section), the same two paths the Settings tab and the RPC route use. Secrets and device-only values are left out; what the viewer may not write is disabled with the reason.

## Variants

### In the command panel (the first choice)

```tsx
<RpcSendPanel commands={commands} canSendRaw writeValue={<WriteValueForm deviceId={id} adapter={adapter} />} onSend={send} />
```

### A viewer who may only operate

```tsx
<WriteValueForm deviceId={id} adapter={adapter} />
```

## Full source

```tsx
<RpcConsoleView deviceId={id} writeValue={({ onWritten }) => <WriteValueForm deviceId={id} adapter={settingsAdapter} readPoints={readStatusPoints} settingsHref={(s) => settingsUrl(s)} onWritten={onWritten} />} />
```
