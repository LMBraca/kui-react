import { describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AttachToEdgeDialog } from './AttachToEdgeDialog';
import { AttachToSiteEndpointDrawer } from './AttachToSiteEndpointDrawer';
import { DEMO_SITE_ENDPOINTS, DEMO_SITE_OVERVIEW, demoSiteChanges, demoSiteRows } from './demo-edge';
import { EdgeTextProvider } from './EdgeText';
import { EDGE_MESSAGES, flattenEdgeMessages, type EdgeMessages } from './messages';
import { EDGE_MESSAGES_TR } from './messages.tr';
import { AgentChildCards, ManagedByEndpointMark, SettingsTrialBanner } from './SiteChildPanels';
import { SiteEndpointView } from './SiteEndpointView';
import { sortEdges, type EdgeMove } from './types';

const M = EDGE_MESSAGES;
const T = EDGE_MESSAGES_TR;
const NOW = Date.UTC(2026, 11, 11, 9, 0, 0);

describe('site endpoint texts', () => {
  it('the Turkish set has every key of the English one, none empty, the same placeholders', () => {
    const en = flattenEdgeMessages(M);
    const tr = flattenEdgeMessages(T as EdgeMessages);
    expect(Object.keys(tr).sort()).toEqual(Object.keys(en).sort());
    for (const [k, v] of Object.entries(en)) {
      expect(tr[k].trim(), k).not.toBe('');
      expect((tr[k].match(/\{\w+\}/g) ?? []).sort(), k).toEqual((v.match(/\{\w+\}/g) ?? []).sort());
    }
  });

  it('says "site endpoint" where MQ8.7 said "Edge", keeping the Edge kind label', () => {
    expect(M.action.attach).toBe('Attach to a site endpoint…');
    expect(M.kind.edge).toBe('Edge');
    expect(T.kind.endpoint).toBe('Site uç noktası');
  });
});

describe('AttachToSiteEndpointDrawer', () => {
  it('is AttachToEdgeDialog under its MQ8.7 name', () => {
    expect(AttachToEdgeDialog).toBe(AttachToSiteEndpointDrawer);
  });

  it('lists an endpoint seen on the same network first, with its kind; the direct option is the current connection', async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    render(
      <AttachToSiteEndpointDrawer
        open unitName="DC620-2612-000014" edges={[...DEMO_SITE_ENDPOINTS].reverse()} currentLink={{ via: 'direct' }} platformHost="acme.example.com"
        onSubmit={onSubmit} onCancel={() => {}}
      />,
    );
    const drawer = screen.getByRole('dialog', { name: M.attach.title });
    expect(drawer.querySelector('[data-step="0"]')).not.toBeNull();
    for (const s of [M.attach.stepEndpoint, M.attach.stepTrial, M.attach.stepPermanent]) expect(within(drawer).getByText(s)).toBeTruthy();
    const radios = within(drawer).getAllByRole('radio') as HTMLInputElement[];
    expect(radios.map((r) => r.value)).toEqual(['rt-1', 'edge-1', '__direct__']);
    expect(radios[0].checked).toBe(true);
    expect(radios[2].disabled).toBe(true);
    expect(within(drawer).getByText(M.attach.current)).toBeTruthy();
    expect(within(drawer).getByText(M.kind.router)).toBeTruthy();
    expect(within(drawer).getByText(M.kind.edge)).toBeTruthy();
    expect(within(drawer).getByText(M.attach.sameNetwork)).toBeTruthy();
    expect(within(drawer).getByText('Same site as the unit · 192.168.1.1:8883 · 2 units attached')).toBeTruthy();
    expect(within(drawer).getByText('The unit connects to acme.example.com over its own internet access.')).toBeTruthy();
    const happen = drawer.querySelector('[data-edge-what-happens]')!;
    expect(happen.querySelectorAll('li')).toHaveLength(3);
    expect(happen.textContent).toContain('5 minutes');
    await userEvent.click(within(drawer).getByRole('button', { name: 'Attach to RT420-2612-000001' }));
    expect(onSubmit).toHaveBeenCalledWith({ edgeId: 'rt-1', host: '192.168.1.1', port: 8883 });
  });

  it('on an attached unit, "Platform directly" detaches; the current endpoint cannot be chosen', async () => {
    const onDetach = vi.fn().mockResolvedValue(undefined);
    render(
      <AttachToSiteEndpointDrawer
        open unitName="U" edges={DEMO_SITE_ENDPOINTS} currentLink={{ via: 'edge', edgeId: 'rt-1', edgeName: 'RT420-2612-000001' }}
        onDetach={onDetach} onSubmit={() => {}} onCancel={() => {}}
      />,
    );
    const rt = screen.getByRole('radio', { name: /RT420/ }) as HTMLInputElement;
    expect(rt.disabled).toBe(true);
    await userEvent.click(screen.getByRole('radio', { name: new RegExp(M.attach.direct) }));
    expect(screen.queryByLabelText(new RegExp(M.attach.host))).toBeNull();
    expect(screen.getByText(/it stays on RT420-2612-000001 by itself/)).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: M.attach.submitDirect }));
    expect(onDetach).toHaveBeenCalled();
  });

  it('shows a running move as the Trial step and a confirmed one as Permanent', () => {
    const move: EdgeMove = { direction: 'attach', state: 'moving', edgeId: 'rt-1', edgeName: 'RT420-2612-000001', host: '192.168.1.1', port: 8883, startedAt: NOW, deadline: NOW + 300_000 };
    const { rerender, container } = render(<AttachToSiteEndpointDrawer open unitName="U" edges={DEMO_SITE_ENDPOINTS} move={move} now={NOW} onSubmit={() => {}} onCancel={() => {}} />);
    expect(container.ownerDocument.querySelector('[data-step="1"]')).not.toBeNull();
    expect(screen.getByText('Moving U to RT420-2612-000001')).toBeTruthy();
    expect(screen.queryByRole('radio')).toBeNull();
    rerender(<AttachToSiteEndpointDrawer open unitName="U" edges={DEMO_SITE_ENDPOINTS} move={{ ...move, state: 'attached' }} now={NOW} onSubmit={() => {}} onCancel={() => {}} />);
    expect(container.ownerDocument.querySelector('[data-step="2"]')).not.toBeNull();
    expect(screen.getByText('U is attached to RT420-2612-000001')).toBeTruthy();
  });

  it('sorts same network, then same site, then by name', () => {
    expect(sortEdges([
      { id: 'b', name: 'B', sameSite: true, units: 0, online: true },
      { id: 'a', name: 'A', sameSite: false, units: 0, online: true },
      { id: 'c', name: 'C', sameSite: false, sameNetwork: true, units: 0, online: true },
    ]).map((e) => e.id)).toEqual(['c', 'b', 'a']);
  });
});

describe('SiteEndpointView', () => {
  it('summary cards and every column state of a router\'s Site tab', () => {
    render(<SiteEndpointView overview={DEMO_SITE_OVERVIEW} rows={demoSiteRows(NOW)} endpointKind="router" now={NOW} deviceHref={(r) => `/d/${r.deviceId}`} onOpenPage={() => {}} />);
    expect(screen.getByText(M.site.unitsCard)).toBeTruthy();
    expect(screen.getByText(M.site.localOpen)).toBeTruthy();
    expect(screen.getByText('192.168.1.1:8883 · certificate 61 days')).toBeTruthy();
    expect(screen.getByText(M.site.title)).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Pump drive P-3' }).getAttribute('href')).toBe('/d/f-1');
    expect(screen.getByText('dc620-dual · 0.1.0')).toBeTruthy();
    expect(screen.getAllByText(M.kind.unit).length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText(M.site.managed)).toBeTruthy();
    expect(screen.getAllByText(M.site.viaRouter)).toHaveLength(3);
    expect(screen.getByText('Awaiting confirmation 4:12')).toBeTruthy();
    expect(screen.getByText(M.site.fwWave)).toBeTruthy();
    expect(screen.getAllByText(M.site.fwNoUpdater)).toHaveLength(3);
    expect(screen.getByText(M.site.notRegistered)).toBeTruthy();
    expect(document.querySelectorAll('[data-site-open-page]')).toHaveLength(2);
    expect(screen.getAllByText(M.site.reading)).toHaveLength(2);
    expect(screen.getByText(/^Last data 18 min/)).toBeTruthy();
    expect(screen.getByText(M.site.note)).toBeTruthy();
    expect(screen.queryByRole('button', { name: M.site.attachUnit })).toBeNull();
  });

  it('searches, filters by kind, opens a page and attaches; words an Edge\'s field devices "Via the endpoint"', async () => {
    const onOpenPage = vi.fn();
    const onAttach = vi.fn();
    render(<SiteEndpointView overview={{ units: 2, fieldDevices: 3 }} rows={demoSiteRows(NOW)} now={NOW} onOpenPage={onOpenPage} onAttach={onAttach} />);
    expect(screen.getByText(M.site.localUnknown)).toBeTruthy();
    expect(screen.getAllByText(M.site.viaEndpoint)).toHaveLength(3);
    await userEvent.type(screen.getByPlaceholderText(M.site.search), 'Modbus');
    expect(await screen.findByText('Pump drive P-3')).toBeTruthy();
    expect(screen.queryByText('DC620-2612-000001')).toBeNull();
    await userEvent.click(document.querySelector('[data-site-open-page="f-1"]') as HTMLElement);
    expect(onOpenPage).toHaveBeenCalledWith(expect.objectContaining({ deviceId: 'f-1' }));
    await userEvent.click(screen.getByRole('button', { name: M.site.attachUnit }));
    expect(onAttach).toHaveBeenCalled();
  });

  it('in Turkish through the provider', () => {
    render(<EdgeTextProvider messages={T}><SiteEndpointView overview={DEMO_SITE_OVERVIEW} rows={demoSiteRows(NOW)} endpointKind="router" now={NOW} /></EdgeTextProvider>);
    expect(screen.getByText('Bu uç nokta üzerinden yönetilen cihazlar')).toBeTruthy();
    expect(screen.getByText('Onay bekliyor 4:12')).toBeTruthy();
    expect(screen.getAllByText("Router'dan")).toHaveLength(3);
  });
});

describe('agent child page bits', () => {
  it('the mark links the router', () => {
    render(<ManagedByEndpointMark agent={{ endpointId: 'rt-1', endpointName: 'RT420-2612-000001', endpointKind: 'router' }} endpointHref="/d/rt-1" />);
    expect(screen.getByText(M.child.managedByRouter)).toBeTruthy();
    expect(screen.getByRole('link', { name: 'RT420-2612-000001' }).getAttribute('href')).toBe('/d/rt-1');
  });

  it('the trial banner counts down and offers Confirm / Revert only when given', async () => {
    const onConfirm = vi.fn().mockResolvedValue(undefined);
    const { rerender } = render(<SettingsTrialBanner trial={{ deadline: NOW + 161_000, summary: 'Target pressure 4.0 → 4.2 bar' }} endpointName="RT420" now={NOW} />);
    expect(screen.getByText('Change on trial · 2:41 left')).toBeTruthy();
    expect(screen.getByText(/Target pressure 4.0 → 4.2 bar\. If it is not confirmed, RT420 writes the previous value back\./)).toBeTruthy();
    expect(screen.queryByRole('button')).toBeNull();
    rerender(<SettingsTrialBanner trial={{ deadline: NOW + 161_000 }} endpointName="RT420" now={NOW} onConfirm={onConfirm} onRevert={() => {}} />);
    await userEvent.click(screen.getByRole('button', { name: M.child.confirm }));
    expect(onConfirm).toHaveBeenCalled();
    expect(screen.getByRole('button', { name: M.child.revert })).toBeTruthy();
    rerender(<SettingsTrialBanner trial={{ deadline: NOW - 1 }} endpointName="RT420" now={NOW} onConfirm={onConfirm} />);
    expect(screen.getByText(M.child.trialEnded)).toBeTruthy();
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('the side cards: own page with Open remotely, no updater, recent changes', async () => {
    const open = vi.fn();
    render(<AgentChildCards ownPage={{ registered: true, address: 'http · 192.168.1.50:80' }} onOpenRemotely={open} firmware="no_updater" changes={demoSiteChanges(NOW)} now={NOW} />);
    expect(screen.getByText(/registered by the router's administrator: http · 192.168.1.50:80/)).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: M.child.openRemotely }));
    expect(open).toHaveBeenCalled();
    expect(screen.getByText(M.child.firmwareNoUpdater)).toBeTruthy();
    expect(screen.getByText(M.child.onTrial)).toBeTruthy();
    expect(document.querySelectorAll('[data-site-change]')).toHaveLength(3);
  });

  it('no registered page: says so, no button', () => {
    render(<AgentChildCards ownPage={{ registered: false }} onOpenRemotely={() => {}} firmware="none" changes={[]} />);
    expect(screen.getByText(M.child.ownPageNone)).toBeTruthy();
    expect(screen.queryByRole('button')).toBeNull();
    expect(screen.queryByText(M.child.firmwareTitle)).toBeNull();
    expect(screen.getByText(M.child.changesEmpty)).toBeTruthy();
  });
});
