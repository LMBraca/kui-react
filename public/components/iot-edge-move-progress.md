# EdgeMoveProgress

- **id:** `iot-edge-move-progress`
- **layer:** domain
- **category:** Domain
- **filePath:** `modules/domains/iot/edge/EdgeMoveProgress.tsx`
- **status:** beta
- **since:** 2026-12

One card for a unit moving onto an Edge or back to direct: the steps, a countdown to the revert deadline and a bar over the confirm window while moving; done with the new badge; or reverted, with what to check and Try again….

## Variants

### Moving onto an Edge

```tsx
<EdgeMoveProgress move={move} unitName="Tank level 4" />
```

### Attached

```tsx
<EdgeMoveProgress move={{ ...move, state: 'attached' }} unitName="Tank level 4" onClose={close} />
```

### Reverted to direct

```tsx
<EdgeMoveProgress move={{ ...move, state: 'reverted' }} unitName="Tank level 4" onTryAgain={reopen} onClose={close} />
```

### Detaching (back to direct)

```tsx
<EdgeMoveProgress move={{ ...move, direction: 'detach' }} unitName="Tank level 4" />
```

## Full source

```tsx
<EdgeMoveProgress move={state.move} unitName={unit.name} link={state.link} onTryAgain={reopen} onClose={close} />
```
