/*
 * Every text of the site endpoint views (attaching a unit to a site endpoint, an Edge or a router that announces `edge`, and
 * detaching it; an endpoint's Site tab; an agent child's page bits), in English, grouped by area. `EDGE_MESSAGES_TR` (messages.tr.ts) is
 * the Turkish set. A host passes
 * translations as `EdgeMessagesInput` (a group may be partial) to `EdgeTextProvider` or to a view's `messages` prop, or builds the whole
 * set from its dictionary with `edgeMessagesFrom`. `{name}` placeholders are filled by the view (`fill` in ../format).
 */

export const EDGE_MESSAGES = {
  common: {
    cancel: 'Cancel',
    close: 'Close',
    loading: 'Loading…',
    retry: 'Try again',
    unknownError: 'Something went wrong: {message}',
  },
  kind: {
    endpoint: 'Site endpoint',
    edge: 'Edge',
    router: 'Router',
    unit: 'Unit',
    field: 'Field device',
  },
  badge: {
    direct: 'Direct to the platform',
    viaEdge: 'Via {edge}',
    edgeOffline: 'Site endpoint offline',
    edgeOfflineHint: 'The unit is offline because its site endpoint is offline.',
  },
  action: {
    attach: 'Attach to a site endpoint…',
    detach: 'Detach from the site endpoint…',
    more: 'More',
    moving: 'Moving…',
    progressTitle: 'Connection of {unit}',
  },
  attach: {
    title: 'Attach to a site endpoint',
    subtitle: 'Unit {unit} will reach the cloud through this device.',
    edges: 'Site endpoints of this workspace',
    noEdges: 'There is no site endpoint in this workspace yet: an Edge, or a router that offers the site endpoint role.',
    sameSite: 'Same site as the unit',
    otherSite: 'Another site',
    otherSiteNamed: 'Another site · {site}',
    sameNetwork: 'Seen on the same network',
    units: '{count} units attached',
    unitsOne: '1 unit attached',
    online: 'Online',
    offline: 'Offline',
    offlineHint: 'Offline (you can still choose it)',
    direct: 'Platform directly',
    directHint: 'The unit connects to {platform} over its own internet access.',
    directPlatform: 'the platform',
    current: 'Current connection',
    host: 'Address the unit dials',
    hostHint: 'The site endpoint\'s name or IP address on the unit\'s network.',
    port: 'Port',
    hostRequired: 'Enter the address the unit dials.',
    hostInvalid: 'Enter a host name or an IP address, such as edge-1.local or 192.168.1.20.',
    portInvalid: 'Enter a port from 1 to 65535.',
    edgeRequired: 'Choose a site endpoint.',
    infoTitle: 'What will happen?',
    info: 'The unit restarts its network and reconnects through the site endpoint. If it is not back within {window}, it returns to connecting directly by itself. The site endpoint is told to accept this unit\'s serial.',
    happenAccept: '{edge} adds this unit\'s serial to its accept list.',
    happenReconnect: 'The unit reconnects through {edge}; its settings, firmware and page stay managed from the platform through it.',
    happenRevert: 'If it is not confirmed within {window}, the unit goes back to its previous connection by itself.',
    happenDirect: 'The unit goes back to connecting to the platform directly; it needs its own internet access for that.',
    happenDirectRevert: 'If it cannot reach the platform within {window}, it stays on {edge} by itself.',
    stepEndpoint: 'Endpoint',
    stepTrial: 'Trial',
    stepPermanent: 'Permanent',
    submit: 'Attach to {edge}',
    submitDirect: 'Connect directly',
  },
  detach: {
    title: 'Detach {unit}?',
    body: '{unit} goes back to connecting directly to the platform. It needs its own internet access for that.',
    info: 'This is a trial too: if the unit cannot reach the platform directly within {window}, it stays on its site endpoint.',
    confirm: 'Detach',
  },
  progress: {
    attachTitle: 'Moving {unit} to {edge}',
    detachTitle: 'Moving {unit} back to direct',
    stepAccept: 'Site endpoint told to accept this unit',
    stepEndpoint: 'New endpoint sent',
    stepDirectEndpoint: 'Direct endpoint sent',
    stepWaitEdge: 'Waiting for the unit to come back through the site endpoint',
    stepWaitDirect: 'Waiting for the unit to reach the platform directly',
    stepConfirmed: 'Confirmed',
    stepCurrent: 'In progress',
    revertsIn: 'Goes back by itself in',
    stays: 'Stays on {edge} by itself in',
    window: 'Confirm window',
    attachedTitle: '{unit} is attached to {edge}',
    attachedBody: 'The unit came back through the site endpoint. It now connects as shown below; More now offers Detach.',
    detachedTitle: '{unit} connects directly again',
    detachedBody: 'The unit reached the platform directly. The site endpoint no longer carries it.',
    revertedTitle: 'Could not reach {unit} through {edge}',
    revertedBody: 'The unit did not come back through the site endpoint within {window}, so it went back to connecting directly.',
    revertedDetachTitle: '{unit} could not reach the platform directly',
    revertedDetachBody: 'The unit did not reach the platform directly within {window}, so it stays on {edge}.',
    checkTitle: 'Before you try again, check that:',
    checkResolves: 'the address {host} resolves on the unit\'s network',
    checkEdge: '{edge} is online and on the same network as the unit',
    checkPort: 'port {port} is open between the unit and the site endpoint',
    checkInternet: 'the unit has its own internet access (a SIM, a cable or Wi-Fi to the internet)',
    tryAgain: 'Try again…',
  },
  table: {
    caption: 'Units attached to this site endpoint',
    unit: 'Unit',
    serial: 'Serial',
    state: 'State',
    attached: 'Attached',
    actions: 'Actions',
    connected: 'Connected',
    moving: 'Moving · {time}',
    accepted: 'Accepted, not seen yet',
    detach: 'Detach…',
    detachUnit: 'Detach {unit}',
    empty: 'No unit is attached to this site endpoint. Attach a unit from its own page: More, Attach to a site endpoint.',
  },
  site: {
    tab: 'Site',
    unitsCard: 'Attached units',
    unitsHint: 'mgmt/1 · their own settings, firmware and page',
    fieldCard: 'Field devices',
    fieldHint: 'Managed by the endpoint on their behalf · Modbus, LoRaWAN',
    localCard: 'Local endpoint',
    localOpen: 'Open · LAN only',
    localClosed: 'Off until a unit is attached',
    localUnknown: 'Not reported yet',
    localCert: 'certificate {days} days',
    title: 'Devices managed through this endpoint',
    caption: 'Devices managed through this site endpoint',
    search: 'Search devices',
    device: 'Device',
    kind: 'Kind',
    connection: 'Connection',
    settings: 'Settings',
    firmware: 'Firmware',
    ownPage: 'Own page',
    status: 'Status',
    allKinds: 'All kinds',
    allStatuses: 'All statuses',
    managed: 'Managed',
    viaEndpoint: 'Via the endpoint',
    viaRouter: 'Via the router',
    awaiting: 'Awaiting confirmation {time}',
    fwWave: 'Wave-ready',
    fwNoUpdater: 'No updater',
    open: 'Open',
    notRegistered: 'Not registered',
    online: 'Online',
    offline: 'Offline',
    moving: 'Moving',
    reading: 'Reading',
    lastData: 'Last data {ago}',
    attachUnit: 'Attach a unit',
    empty: 'No device is managed through this endpoint yet.',
    note: 'Units are attached to this endpoint only with "Attach a unit" and a trial; a wrong address reverts by itself. Field devices are managed by the endpoint\'s own device layer: every write passes its permission, class and rate rules.',
  },
  child: {
    managedByRouter: 'Managed by its router',
    managedByEndpoint: 'Managed by its site endpoint',
    via: 'Via',
    trialTitle: 'Change on trial · {time} left',
    trialBody: 'If it is not confirmed, {endpoint} writes the previous value back.',
    trialEnded: 'The trial window has ended.',
    confirm: 'Confirm',
    revert: 'Revert',
    ownPageTitle: 'Own page',
    ownPageBody: 'The interface registered by the router\'s administrator: {address}. The address cannot be changed from the platform.',
    ownPageBodyNoAddress: 'The interface registered by the router\'s administrator. The address cannot be changed from the platform.',
    ownPageNone: 'No page is registered for this device on its router.',
    openRemotely: 'Open remotely',
    firmwareTitle: 'Firmware',
    firmwareNoUpdater: 'The router has no updater for this model. Models with an updater join firmware waves like any other device.',
    firmwareWave: 'This device joins firmware waves through its router.',
    changesTitle: 'Recent changes',
    changesEmpty: 'No change yet.',
    onTrial: 'on trial',
  },
  errors: {
    device_offline: 'The unit is offline. It can be moved once it is connected again.',
    edge_not_found: 'This site endpoint does not exist any more.',
    move_running: 'A move of this unit is already running.',
    not_attached: 'This unit is not attached to a site endpoint.',
    management_unavailable: 'This unit cannot be managed over MQTT, so it cannot be moved.',
    forbidden: 'You are not allowed to do this.',
    no_answer: 'The unit did not answer in time. Try again.',
  },
};

export type EdgeMessages = typeof EDGE_MESSAGES;
type Deep<T> = { [K in keyof T]?: T[K] extends string ? string : Deep<T[K]> };
export type EdgeMessagesInput = Deep<EdgeMessages>;

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

function merge<T>(base: T, over: unknown): T {
  if (!isObj(over)) return base;
  const out: Record<string, unknown> = { ...(base as Record<string, unknown>) };
  for (const [k, v] of Object.entries(over)) {
    if (v === undefined) continue;
    out[k] = isObj(v) && isObj(out[k]) ? merge(out[k], v) : v;
  }
  return out as T;
}

export function mergeEdgeMessages(...inputs: Array<EdgeMessagesInput | undefined>): EdgeMessages {
  return inputs.reduce<EdgeMessages>((acc, i) => merge(acc, i), EDGE_MESSAGES);
}

/** Every text as `group.key` with its English: a host's dictionary walk. */
export function flattenEdgeMessages(m: EdgeMessages = EDGE_MESSAGES): Record<string, string> {
  const out: Record<string, string> = {};
  const go = (v: unknown, prefix: string) => {
    if (typeof v === 'string') { out[prefix] = v; return; }
    if (isObj(v)) for (const [k, x] of Object.entries(v)) go(x, prefix ? `${prefix}.${k}` : k);
  };
  go(m, '');
  return out;
}

/** The whole set from a host's dictionary: `edgeMessagesFrom((key, en) => t(\`iot_gateway.edge.${key}\`, en))`. */
export function edgeMessagesFrom(translate: (key: string, english: string) => string): EdgeMessages {
  const go = (v: unknown, prefix: string): unknown => {
    if (typeof v === 'string') return translate(prefix, v);
    if (!isObj(v)) return v;
    const out: Record<string, unknown> = {};
    for (const [k, x] of Object.entries(v)) out[k] = go(x, prefix ? `${prefix}.${k}` : k);
    return out;
  };
  return go(EDGE_MESSAGES, '') as EdgeMessages;
}
