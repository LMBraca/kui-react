import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { LoraGatewayForm, LoraProtocolBadge, LoraStationSetup } from '.';

/** NB iot_lorawan LWP-20: the Semtech UDP packet forwarder, where a standalone installation takes it. */
const udpGw = { eui: 'AA555A0000000101', protocol: 'SEMTECH_UDP' as const, authType: 'NONE' };
const setup = { lnsUrl: 'wss://10.0.0.91:8887', routerInfoUrl: null, trustAvailable: false, udp: { host: '10.0.0.91', port: 1700 } };

const fill = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label, { exact: false }), { target: { value } });

describe('Semtech UDP gateways', () => {
  it('the form offers the connection choice only where the host takes UDP', () => {
    const { rerender } = render(<LoraGatewayForm onSubmit={() => undefined} clientCertAvailable />);
    expect(screen.queryByLabelText('Connection', { exact: false })).toBeNull();
    rerender(<LoraGatewayForm onSubmit={() => undefined} clientCertAvailable udpAvailable />);
    expect(screen.getByLabelText('Connection', { exact: false })).toBeTruthy();
  });

  it('choosing UDP hides the sign-in, warns that it is unencrypted and hands on the protocol only', () => {
    const onSubmit = vi.fn();
    render(<LoraGatewayForm onSubmit={onSubmit} clientCertAvailable udpAvailable />);
    fill('Name', 'Yard');
    fill('Gateway EUI', 'aa555a0000000101');
    fill('Connection', 'SEMTECH_UDP');
    expect(screen.queryByLabelText('Sign-in', { exact: false })).toBeNull();
    expect(screen.getByText(/has no token and no certificate/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Add gateway' }));
    expect(onSubmit).toHaveBeenLastCalledWith({ name: 'Yard', eui: 'AA555A0000000101', region: 'EU868', protocol: 'SEMTECH_UDP' });
    // back to Basics Station: the sign-in returns and no protocol is sent (the host's default)
    fill('Connection', 'BASICS_STATION');
    expect(screen.getByLabelText('Sign-in', { exact: false })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Add gateway' }));
    expect(onSubmit).toHaveBeenLastCalledWith({ name: 'Yard', eui: 'AA555A0000000101', region: 'EU868' });
  });

  it('the setup card gives the server address, the port and the EUI to check; no token, no files', () => {
    render(<LoraStationSetup gateway={udpGw} setup={setup} onDownload={() => undefined} />);
    expect(screen.getByText('10.0.0.91')).toBeTruthy();
    expect(screen.getByText('1700')).toBeTruthy();
    expect(screen.getByText(/reports the EUI AA555A0000000101/)).toBeTruthy();
    expect(screen.getByText(/not encrypted and has no password/)).toBeTruthy();
    expect(screen.getByText(/UDP port 1700/)).toBeTruthy();
    expect(screen.queryByText(/Token header/)).toBeNull();
    expect(screen.queryByRole('button', { name: /Download/ })).toBeNull();
  });

  it('where the host does not take UDP the card says so', () => {
    render(<LoraStationSetup gateway={udpGw} setup={{ ...setup, udp: null }} />);
    expect(screen.getByText(/does not take Semtech UDP gateways/)).toBeTruthy();
  });

  it('the protocol badge names it', () => {
    render(<LoraProtocolBadge protocol="SEMTECH_UDP" />);
    expect(screen.getByText('Semtech UDP')).toBeTruthy();
  });
});
