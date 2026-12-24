/**
 * I8 of the next-boilerplate IoT customer-path e2e matrix (docs/audits/2026-12-23-iot-customer-path-matrix.md), fixed
 * 2026-12-24 in ui/TabGroup.tsx (a tab button is `type="button"`).
 */
import { describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { IotAdapterProvider } from '../api/IotAdapterProvider';
import { IOT_MESSAGES } from '../messages';
import { DeviceAttributeTable } from './DeviceAttributeTable';

describe('I8: Add attributes, Multiple', () => {
  // Was I8: choosing Multiple submitted the drawer's form (the tab button had no type), so its empty row showed "A key is
  // required." before anything was typed.
  it('shows no error on fresh rows before Save', async () => {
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
