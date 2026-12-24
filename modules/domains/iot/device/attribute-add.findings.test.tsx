/**
 * I8 of the next-boilerplate IoT customer-path e2e matrix (docs/audits/2026-12-23-iot-customer-path-matrix.md), pinned with
 * `it.fails`: green while the defect is there, red the day it is fixed; then turn `it.fails` into `it`.
 */
import { describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { IotAdapterProvider } from '../api/IotAdapterProvider';
import { IOT_MESSAGES } from '../messages';
import { DeviceAttributeTable } from './DeviceAttributeTable';

describe('I8: Add attributes, Multiple', () => {
  // BUG (AttributeAddDrawer.tsx through ui/TabGroup.tsx, medium): choosing Multiple submits the drawer's form (the tab button
  // has no type), so its empty row shows "A key is required." before anything was typed.
  it.fails('shows no error on fresh rows before Save', async () => {
    const user = userEvent.setup();
    const onSaveMany = vi.fn(async () => undefined);
    render(
      <IotAdapterProvider adapter={{}} capabilities={{ canReadAttributes: true, canWriteAttributes: true }} locale="en">
        <DeviceAttributeTable entries={{ SERVER: [], SHARED: [], CLIENT: [] }} canWrite onSaveMany={onSaveMany} />
      </IotAdapterProvider>,
    );
    await user.click(screen.getByRole('button', { name: 'Add attribute' }));
    const drawer = await screen.findByRole('dialog', { name: 'Add attributes' });
    await user.click(within(drawer).getByRole('tab', { name: IOT_MESSAGES.attribute.modeMultiple }));
    await user.click(within(drawer).getByRole('button', { name: IOT_MESSAGES.attribute.addKey }));
    expect(within(drawer).queryByText(IOT_MESSAGES.attribute.keyRequired)).toBeNull();
    expect(onSaveMany).not.toHaveBeenCalled();
  });
});
