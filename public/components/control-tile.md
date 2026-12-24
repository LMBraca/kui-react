# ControlTile

- **id:** `control-tile`
- **layer:** ui
- **category:** Molecule
- **filePath:** `modules/ui/ControlTile/index.ts`
- **status:** stable
- **since:** 2026-10

Async controls: a frame (`ControlTile`) plus `ControlButton`, `ControlSwitch`, `ControlSlider`, `ControlSetpoint` and `ControlChoice`. Each takes the bound `value` and an `onCommit` that returns a Promise, and shows idle -> pending -> confirmed / mismatch / failed with the previous value restored on failure. The slider writes once on release; the choice moves focus with the arrow keys and writes only on Space, Enter or a click, and keeps an unavailable option visible with its reason. State machine: `useAsyncControl` (libs/hooks). No transport knowledge; all text is overridable through `messages`.

## Depends on

- `toggle`
- `range-slider`
- `button`

## Used by

- `curve-editor`
- `widget-kit`

## Accessibility

- WCAG: AA
- ARIA patterns: switch, slider, radiogroup, status

The status line is an aria-live region; a failure is role="alert". Pending sets aria-busy and disables the input. A bad set-point is a field error (aria-invalid + described-by) and sends nothing.

## Design tokens consumed

- `--surface-raised`
- `--border`
- `--primary`
- `--success`
- `--warning`
- `--error`
- `--text-secondary`

## Variants

### Switch: pending then confirmed

```tsx
<ControlSwitch title="Heater" value={on} onCommit={write} />
```

### Switch: failure rolls back (with Retry)

```tsx
<ControlSwitch title="Heater" value={on} onCommit={() => Promise.reject(new Error('Device offline'))} />
```

### Switch: the device reports a different value (mismatch)

```tsx
<ControlSwitch title="Heater" value={on} reported={deviceState} timeoutMs={2500} onCommit={write} />
```

### Slider: commit on release

```tsx
<ControlSlider title="Fan speed" value={speed} min={0} max={100} step={5} unit="%" onCommit={write} />
```

### Set point: validated entry

```tsx
<ControlSetpoint title="Target temperature" value={t} min={5} max={30} step={0.5} unit="°C" decimals={1} onCommit={write} />
```

### Choice: a list, with an unavailable option and its reason

```tsx
<ControlChoice title="Power mode" value={mode} options={[
  { value: 'quiet', label: 'Quiet', description: 'Fans slow, lower clocks' },
  { value: 'balanced', label: 'Balanced' },
  { value: 'performance', label: 'Performance', disabledReason: 'No trusted CPU temperature here, so this stays off.' },
]} onCommit={write} />
```

### Choice: segmented, asking first

```tsx
<ControlChoice title="Power mode" layout="segmented" confirm="confirm" value={mode} options={modes}
  messages={{ confirmMessage: 'Set the power mode to {value}?' }} onCommit={write} />
```

### Button: none / confirm / typed confirmation

```tsx
<ControlButton label="Reboot" confirm="typed" confirmText="reboot" onCommit={(c) => api.reboot(c)} />
```

### Read-only (no permission)

```tsx
<ControlSwitch title="Heater" value={on} readOnly onCommit={write} />
```

## Full source

```tsx
'use client';
import { ControlSwitch, ControlSlider, ControlSetpoint, ControlButton, ControlChoice } from '@/modules/ui/ControlTile';

<ControlSwitch title="Heater" value={on} onCommit={async (next) => { await api.setHeater(next); }} />
<ControlSlider title="Fan speed" value={speed} min={0} max={100} step={5} unit="%" onCommit={(n) => api.setFan(n)} />
<ControlSetpoint title="Target" value={target} min={5} max={30} unit="°C" onCommit={(n) => api.setTarget(n)} />
<ControlButton label="Reboot" confirm="typed" confirmText="reboot" onCommit={(c) => api.reboot(c)} />
<ControlChoice title="Power mode" value={mode} options={modes} onCommit={(m) => api.setMode(m)} />
```
