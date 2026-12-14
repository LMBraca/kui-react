import { describe, it, expect, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { IotAdapterProvider } from '../api/IotAdapterProvider';
import { IotApiError, type IotTelemetryApi, type ManualTelemetryReading, type TelemetryLatest } from '../api/adapter';
import { DeviceTelemetryView } from './DeviceTelemetryView';
import { telemetryKeyProblem } from './TelemetryAddDrawer';

vi.mock('@/modules/ui/Chart/charts/LineChart', () => ({ LineChart: () => <div data-testid="chart" /> }));

const NOW = new Date('2026-12-14T12:00:00Z').getTime();
const LATEST: TelemetryLatest[] = [{ key: 'temperature', ts: NOW - 60_000, value: 21.5 }];

function mount(o: { write?: IotTelemetryApi['write']; canWrite: boolean; latest?: TelemetryLatest[] }) {
  const notify = vi.fn();
  const telemetry: IotTelemetryApi = {
    latest: vi.fn(async () => o.latest ?? LATEST),
    series: vi.fn(async () => ({})),
    ...(o.write ? { write: vi.fn(o.write) } : {}),
  };
  render(
    <IotAdapterProvider adapter={{ telemetry }} capabilities={{ canReadTelemetry: true, canWriteTelemetry: o.canWrite }} notify={notify}>
      <DeviceTelemetryView deviceId="d1" now={NOW} locale="en" />
    </IotAdapterProvider>,
  );
  return { telemetry, notify };
}

describe('telemetryKeyProblem (the host\'s key rules)', () => {
  it('takes a plain key and refuses a bad, a too long, a reserved and the raw key', () => {
    expect(telemetryKeyProblem('lat')).toBeNull();
    expect(telemetryKeyProblem('site.temp-1')).toBeNull();
    expect(telemetryKeyProblem('')).toBe('addKeyBad');
    expect(telemetryKeyProblem('a b')).toBe('addKeyBad');
    expect(telemetryKeyProblem('x'.repeat(65))).toBe('addKeyBad');
    for (const k of ['_hidden', 'fw_version', 'current_fw_title', 'cfg.net', 'raw', 'uart.raw']) expect(telemetryKeyProblem(k)).toBe('addKeyReserved');
  });
});

describe('Add reading (NB 2026-12-14)', () => {
  it('no button without the capability, or without the adapter\'s write', async () => {
    mount({ write: async () => ({ ts: NOW, keys: [], duplicate: false }), canWrite: false });
    await screen.findByText('temperature');
    expect(screen.queryByRole('button', { name: 'Add reading' })).not.toBeInTheDocument();
  });

  it('shows on a device with no telemetry yet; saves the rows as one reading at now, then reads the table again', async () => {
    const user = userEvent.setup();
    const { telemetry, notify } = mount({ write: async (_d, r) => ({ ts: NOW, keys: Object.keys(r.values).sort(), duplicate: false }), canWrite: true, latest: [] });
    await screen.findByText('This device has not sent any telemetry yet.');
    const reads = (telemetry.latest as ReturnType<typeof vi.fn>).mock.calls.length;
    await user.click(screen.getByRole('button', { name: 'Add reading' }));
    const drawer = await screen.findByRole('dialog', { name: 'Add a reading by hand' });
    await user.type(within(drawer).getAllByLabelText('Key')[0]!, 'lat');
    await user.type(within(drawer).getAllByLabelText('Value')[0]!, '41,0082');
    await user.click(within(drawer).getByRole('button', { name: 'Add key' }));
    await user.type(within(drawer).getAllByLabelText('Key')[1]!, 'lng');
    await user.type(within(drawer).getAllByLabelText('Value')[1]!, '28.9784');
    await user.click(within(drawer).getByRole('button', { name: 'Add key' }));
    await user.type(within(drawer).getAllByLabelText('Key')[2]!, 'note');
    await user.selectOptions(within(drawer).getAllByLabelText('Type')[2]!, 'text');
    await user.type(within(drawer).getAllByLabelText('Value')[2]!, 'set by hand');
    await user.click(within(drawer).getByRole('button', { name: 'Save reading' }));
    await waitFor(() => expect(telemetry.write).toHaveBeenCalledTimes(1));
    expect(telemetry.write).toHaveBeenCalledWith('d1', { values: { lat: 41.0082, lng: 28.9784, note: 'set by hand' } });
    expect(notify).toHaveBeenCalledWith({ tone: 'success', message: 'The reading was saved (3 keys).' });
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Add a reading by hand' })).not.toBeInTheDocument());
    await waitFor(() => expect((telemetry.latest as ReturnType<typeof vi.fn>).mock.calls.length).toBeGreaterThan(reads));
  });

  it('refuses in the drawer: a reserved key, a key twice, a value that is no number, a time in the future; nothing is sent', async () => {
    const user = userEvent.setup();
    const { telemetry } = mount({ write: async () => ({ ts: NOW, keys: [], duplicate: false }), canWrite: true });
    await screen.findByText('temperature');
    await user.click(screen.getByRole('button', { name: 'Add reading' }));
    const drawer = await screen.findByRole('dialog', { name: 'Add a reading by hand' });
    await user.type(within(drawer).getAllByLabelText('Key')[0]!, 'fw_version');
    await user.type(within(drawer).getAllByLabelText('Value')[0]!, 'abc');
    await user.click(within(drawer).getByRole('button', { name: 'Add key' }));
    await user.type(within(drawer).getAllByLabelText('Key')[1]!, 'lat');
    await user.type(within(drawer).getAllByLabelText('Value')[1]!, '1');
    await user.click(within(drawer).getByRole('button', { name: 'Add key' }));
    await user.type(within(drawer).getAllByLabelText('Key')[2]!, 'lat');
    await user.type(within(drawer).getAllByLabelText('Value')[2]!, '2');
    await user.type(within(drawer).getByLabelText('Time'), '2030-01-01T00:00');
    await user.click(within(drawer).getByRole('button', { name: 'Save reading' }));
    expect(await within(drawer).findByText('This key is reserved for attributes or the device.')).toBeInTheDocument();
    expect(within(drawer).getByText('Enter a number.')).toBeInTheDocument();
    expect(within(drawer).getByText('This key is already in the reading.')).toBeInTheDocument();
    expect(within(drawer).getByText('The time cannot be in the future.')).toBeInTheDocument();
    expect(telemetry.write).not.toHaveBeenCalled();
  });

  it('a time sends its epoch ms; the host\'s refusal names its rule and the draft stays; a duplicate says so', async () => {
    const user = userEvent.setup();
    let answer: (r: ManualTelemetryReading) => Promise<{ ts: number; keys: string[]; duplicate: boolean }> = async () => {
      throw new IotApiError('validation', 'refused', { details: { reason: 'too_old' } });
    };
    const { telemetry, notify } = mount({ write: (_d, r) => answer(r), canWrite: true });
    await screen.findByText('temperature');
    await user.click(screen.getByRole('button', { name: 'Add reading' }));
    const drawer = await screen.findByRole('dialog', { name: 'Add a reading by hand' });
    await user.type(within(drawer).getAllByLabelText('Key')[0]!, 'lat');
    await user.type(within(drawer).getAllByLabelText('Value')[0]!, '41');
    await user.type(within(drawer).getByLabelText('Time'), '2026-12-01T08:30');
    await user.click(within(drawer).getByRole('button', { name: 'Save reading' }));
    expect(await within(drawer).findByText('This time is older than the plan keeps readings.')).toBeInTheDocument();
    expect((telemetry.write as ReturnType<typeof vi.fn>).mock.calls[0]![1]).toEqual({ values: { lat: 41 }, ts: new Date('2026-12-01T08:30').getTime() });
    answer = async () => { throw new IotApiError('validation', 'refused', { details: { reason: 'key_limit' } }); };
    await user.click(within(drawer).getByRole('button', { name: 'Save reading' }));
    expect(await within(drawer).findByText(/as many keys as the plan allows/)).toBeInTheDocument();
    answer = async () => { throw new Error('boom'); };
    await user.click(within(drawer).getByRole('button', { name: 'Save reading' }));
    expect(await within(drawer).findByText('Could not save the reading.')).toBeInTheDocument();
    answer = async () => ({ ts: NOW, keys: ['lat'], duplicate: true });
    await user.click(within(drawer).getByRole('button', { name: 'Save reading' }));
    await waitFor(() => expect(notify).toHaveBeenCalledWith({ tone: 'info', message: 'This reading was already stored.' }));
  });
});
