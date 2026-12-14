import { describe, it, expect, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { IotAdapterProvider } from '../api/IotAdapterProvider';
import { IotApiError, type IotAttributesApi } from '../api/adapter';
import { IOT_MESSAGES } from '../messages';
import type { AttributeEntry } from '../types/device';
import { DeviceAttributeTable } from './DeviceAttributeTable';
import { DeviceDetailView } from './DeviceDetailView';
import { parseAttributeObject, topLevelKeys } from './AttributeAddDrawer';

/*
 * The Attributes tab's drawer (NB, owner 2026-12-14): Add attribute and the pencil open a side drawer with the scope and three ways to
 * add (Single, Multiple, From JSON); all keys of one save go in one request.
 */

const m = IOT_MESSAGES;
const ROWS: AttributeEntry[] = [{ key: 'mode', value: 'eco' }];

function mount(o: { onSaveMany?: (scope: 'SERVER' | 'SHARED', values: Record<string, unknown>) => Promise<void>; defaultScope?: 'SERVER' | 'SHARED' } = {}) {
  const onSaveMany = vi.fn(o.onSaveMany ?? (async () => undefined));
  render(
    <IotAdapterProvider adapter={{}} capabilities={{ canReadAttributes: true, canWriteAttributes: true }} locale="en">
      <DeviceAttributeTable entries={{ SERVER: ROWS, SHARED: [{ key: 'cfg.speed', value: 10 }], CLIENT: [] }} canWrite onSaveMany={onSaveMany} defaultScope={o.defaultScope} />
    </IotAdapterProvider>,
  );
  return onSaveMany;
}

async function openDrawer(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole('button', { name: 'Add attribute' }));
  return screen.findByRole('dialog', { name: 'Add attributes' });
}

describe('parseAttributeObject and topLevelKeys', () => {
  it('splits an object into attributes that keep their JSON type', () => {
    expect(parseAttributeObject('{"konum": "çatı katı", "kat": 3, "on": true, "tags": ["a"], "pos": {"x": 1}}', 'SERVER', m))
      .toEqual({ ok: true, values: { konum: 'çatı katı', kat: 3, on: true, tags: ['a'], pos: { x: 1 } } });
  });

  it('refuses broken JSON, a list, a scalar, an empty object, a key twice, a bad key, null and a value nested too deep', () => {
    const err = (text: string, scope: 'SERVER' | 'SHARED' = 'SERVER') => {
      const r = parseAttributeObject(text, scope, m);
      return r.ok ? null : r.error;
    };
    expect(err('{"a": 1')).toBe(m.attribute.jsonInvalid);
    expect(err('[1, 2]')).toBe(m.attribute.jsonNotObject);
    expect(err('42')).toBe(m.attribute.jsonNotObject);
    expect(err('"text"')).toBe(m.attribute.jsonNotObject);
    expect(err('null')).toBe(m.attribute.jsonNotObject);
    expect(err('{}')).toBe(m.attribute.jsonEmpty);
    expect(err('   ')).toBe(m.attribute.jsonEmpty);
    expect(err('{"a": 1, "b": {"a": 2}, "a": 3}')).toBe('a is in the object twice.');
    expect(err('{"cfg.mode": "eco"}')).toBe(`cfg.mode: ${m.attribute.keyConfigShared}`);
    expect(err('{"cfg.mode": "eco"}', 'SHARED')).toBeNull();
    expect(err('{"_x": 1}')).toBe(`_x: ${m.attribute.keyReserved}`);
    expect(err('{"a": null}')).toBe(`a: ${m.attribute.jsonNull}`);
    expect(err('{"a": [[[[[[[[[1]]]]]]]]]}')).toBe('a: A value may nest at most 8 levels.');
  });

  it('reads the top-level keys only, escaped quotes and nested keys aside', () => {
    expect(topLevelKeys('{"a": "x\\"y", "b": {"c": 1}, "d": [{"e": 2}], "f\\"g": 0}')).toEqual(['a', 'b', 'd', 'f"g']);
  });
});

describe('the attributes drawer', () => {
  it('Single: saves one key and a text value in one request, the scope preselected from the open tab', async () => {
    const user = userEvent.setup();
    const onSaveMany = mount();
    const drawer = await openDrawer(user);
    expect(within(drawer).getByLabelText('Scope')).toHaveValue('SERVER');
    await user.type(within(drawer).getByLabelText('Key'), 'site');
    await user.type(within(drawer).getByLabelText('Value'), 'roof');
    await user.click(within(drawer).getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(onSaveMany).toHaveBeenCalledWith('SERVER', { site: 'roof' }));
    expect(onSaveMany).toHaveBeenCalledOnce();
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Add attributes' })).toBeNull());
  });

  it('Multiple: rows of key and value, a removed row, a key twice refused, all keys in one request', async () => {
    const user = userEvent.setup();
    const onSaveMany = mount();
    const drawer = await openDrawer(user);
    await user.click(within(drawer).getByRole('tab', { name: 'Multiple' }));
    const panel = within(drawer).getByRole('tabpanel', { name: 'Multiple' });
    await user.click(within(panel).getByRole('button', { name: 'Add key' }));
    await user.click(within(panel).getByRole('button', { name: 'Add key' }));
    const keys = () => within(panel).getAllByLabelText('Key');
    const values = () => within(panel).getAllByLabelText('Value');
    await user.type(keys()[0]!, 'lat');
    await user.type(values()[0]!, '41.0082');
    await user.type(keys()[1]!, 'lat');
    await user.type(values()[1]!, '28.97');
    await user.type(keys()[2]!, 'note');
    await user.type(values()[2]!, 'çatı katı');
    await user.click(within(drawer).getByRole('button', { name: 'Save' }));
    expect(within(panel).getByText(m.attribute.keyTwice)).toBeInTheDocument();
    expect(onSaveMany).not.toHaveBeenCalled();
    await user.clear(keys()[1]!);
    await user.type(keys()[1]!, 'lng');
    // a bad value in one row stops the whole save
    await user.clear(values()[2]!);
    await user.type(values()[2]!, '{{"broken": 1');
    await user.click(within(drawer).getByRole('button', { name: 'Save' }));
    expect(within(panel).getByText(/Not a valid value/)).toBeInTheDocument();
    expect(onSaveMany).not.toHaveBeenCalled();
    await user.click(within(panel).getByRole('button', { name: 'Remove row 3' }));
    await user.click(within(drawer).getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(onSaveMany).toHaveBeenCalledWith('SERVER', { lat: 41.0082, lng: 28.97 }));
    expect(onSaveMany).toHaveBeenCalledOnce();
  });

  it('From JSON: refuses a list, then saves each top-level field as one attribute in the chosen scope', async () => {
    const user = userEvent.setup();
    const onSaveMany = mount();
    const drawer = await openDrawer(user);
    await user.selectOptions(within(drawer).getByLabelText('Scope'), 'SHARED');
    await user.click(within(drawer).getByRole('tab', { name: 'From JSON' }));
    const box = within(drawer).getByLabelText('JSON object');
    await user.click(box);
    await user.paste('[1, 2]');
    await user.click(within(drawer).getByRole('button', { name: 'Save' }));
    expect(within(drawer).getByText(m.attribute.jsonNotObject)).toBeInTheDocument();
    await user.clear(box);
    await user.paste('{"konum": "çatı katı", "kat": 3, "cfg.mode": "eco"}');
    await user.click(within(drawer).getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(onSaveMany).toHaveBeenCalledWith('SHARED', { konum: 'çatı katı', kat: 3, 'cfg.mode': 'eco' }));
    // the saved scope's tab is the one shown afterwards
    expect(await screen.findByRole('tab', { name: /Shared/, selected: true })).toBeInTheDocument();
  });

  it('asks once before keys the scope holds are replaced; Cancel sends nothing', async () => {
    const user = userEvent.setup();
    const onSaveMany = mount();
    const drawer = await openDrawer(user);
    await user.click(within(drawer).getByRole('tab', { name: 'From JSON' }));
    await user.click(within(drawer).getByLabelText('JSON object'));
    await user.paste('{"mode": "eco2", "extra": 1}');
    await user.click(within(drawer).getByRole('button', { name: 'Save' }));
    const ask = await screen.findByRole('dialog', { name: 'mode already has a value. Replace it?' });
    await user.click(within(ask).getByRole('button', { name: 'Cancel' }));
    expect(onSaveMany).not.toHaveBeenCalled();
    await user.click(within(drawer).getByRole('button', { name: 'Save' }));
    await user.click(within(await screen.findByRole('dialog', { name: 'mode already has a value. Replace it?' })).getByRole('button', { name: 'Replace' }));
    await waitFor(() => expect(onSaveMany).toHaveBeenCalledWith('SERVER', { mode: 'eco2', extra: 1 }));
  });

  it('the pencil opens Single mode with the key read only and the value prefilled; the host\'s refusal stays in the drawer', async () => {
    const user = userEvent.setup();
    const onSaveMany = mount({
      defaultScope: 'SHARED',
      onSaveMany: async () => { throw new IotApiError('conflict', 'cfg.* of this device is managed by its settings.'); },
    });
    await user.click(await screen.findByRole('button', { name: 'Edit cfg.speed' }));
    const drawer = await screen.findByRole('dialog', { name: 'Edit cfg.speed' });
    expect(within(drawer).queryByRole('tab')).toBeNull();
    expect(within(drawer).getByLabelText('Scope')).toBeDisabled();
    expect(within(drawer).getByLabelText(/^Key/)).toHaveValue('cfg.speed');
    expect(within(drawer).getByLabelText(/^Key/)).toHaveAttribute('readonly');
    const value = within(drawer).getByLabelText('Value');
    expect(value).toHaveValue('10');
    await user.clear(value);
    await user.type(value, '12');
    await user.click(within(drawer).getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(onSaveMany).toHaveBeenCalledWith('SHARED', { 'cfg.speed': 12 }));
    // no "replace?" question for the key being edited; the refusal is said in the drawer, which keeps the draft
    expect(await within(drawer).findByText('cfg.* of this device is managed by its settings.')).toBeInTheDocument();
    expect(value).toHaveValue('12');
  });

  it('a host with the one-key onSave only offers Single mode', async () => {
    const user = userEvent.setup();
    const onSave = vi.fn().mockResolvedValue(undefined);
    render(
      <IotAdapterProvider adapter={{}} capabilities={{}} locale="en">
        <DeviceAttributeTable entries={{ SERVER: [], SHARED: [], CLIENT: [] }} canWrite onSave={onSave} />
      </IotAdapterProvider>,
    );
    const drawer = await openDrawer(user);
    expect(within(drawer).queryByRole('tab')).toBeNull();
    await user.type(within(drawer).getByLabelText('Key'), 'floor');
    await user.type(within(drawer).getByLabelText('Value'), '3');
    await user.click(within(drawer).getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(onSave).toHaveBeenCalledWith('SERVER', 'floor', 3));
  });

  it('DeviceDetailView sends one drawer save as one attributes.save with every key, and says how many were saved', async () => {
    const user = userEvent.setup();
    const notify = vi.fn();
    const attributes: IotAttributesApi = { list: vi.fn(async () => []), save: vi.fn(async () => undefined), remove: vi.fn(async () => undefined) };
    render(
      <IotAdapterProvider
        adapter={{
          devices: { list: vi.fn(), get: vi.fn(async () => ({ deviceId: 'd1', name: 'Pump', deviceProfileId: 'p1', status: 'ACTIVE' as const, isGateway: false, online: true })) } as never,
          attributes,
        }}
        capabilities={{ canReadAttributes: true, canWriteAttributes: true }}
        notify={notify}
        locale="en"
      >
        <DeviceDetailView deviceId="d1" tab="attributes" />
      </IotAdapterProvider>,
    );
    await user.click(await screen.findByRole('button', { name: 'Add attribute' }));
    const drawer = await screen.findByRole('dialog', { name: 'Add attributes' });
    await user.click(within(drawer).getByRole('tab', { name: 'From JSON' }));
    await user.click(within(drawer).getByLabelText('JSON object'));
    await user.paste('{"a": 1, "b": "x"}');
    await user.click(within(drawer).getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(attributes.save).toHaveBeenCalledWith('d1', 'SERVER', { a: 1, b: 'x' }));
    expect(attributes.save).toHaveBeenCalledOnce();
    await waitFor(() => expect(notify).toHaveBeenCalledWith({ tone: 'success', message: '2 attributes saved' }));
  });
});
