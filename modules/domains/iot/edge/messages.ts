/*
 * Every text of the Edge views (attaching a unit to a site Edge and detaching it), in English, grouped by area. A host passes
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
  badge: {
    direct: 'Direct to the platform',
    viaEdge: 'Via Edge · {edge}',
    edgeOffline: 'Edge offline',
    edgeOfflineHint: 'The unit is offline because its Edge is offline.',
  },
  action: {
    attach: 'Attach to Edge…',
    detach: 'Detach from Edge…',
    more: 'More',
    moving: 'Moving…',
    progressTitle: 'Connection of {unit}',
  },
  attach: {
    title: 'Attach {unit} to an Edge',
    edges: 'Edge',
    noEdges: 'There is no Edge in this workspace yet. Add an Edge on the site first.',
    sameSite: 'Same site as the unit',
    otherSite: 'Another site',
    otherSiteNamed: 'Another site · {site}',
    units: '{count} units attached',
    unitsOne: '1 unit attached',
    online: 'Online',
    offline: 'Offline',
    offlineHint: 'Offline (you can still choose it)',
    host: 'Address the unit dials',
    hostHint: 'The Edge\'s name or IP address on the unit\'s network.',
    port: 'Port',
    hostRequired: 'Enter the address the unit dials.',
    hostInvalid: 'Enter a host name or an IP address, such as edge-1.local or 192.168.1.20.',
    portInvalid: 'Enter a port from 1 to 65535.',
    edgeRequired: 'Choose an Edge.',
    infoTitle: 'This is a trial change',
    info: 'The unit restarts its network and reconnects through the Edge. If it is not back within {window}, it returns to connecting directly by itself. The Edge is told to accept this unit\'s serial.',
    submit: 'Attach to {edge}',
  },
  detach: {
    title: 'Detach {unit}?',
    body: '{unit} goes back to connecting directly to the platform. It needs its own internet access for that.',
    info: 'This is a trial too: if the unit cannot reach the platform directly within {window}, it stays on the Edge.',
    confirm: 'Detach',
  },
  progress: {
    attachTitle: 'Moving {unit} to {edge}',
    detachTitle: 'Moving {unit} back to direct',
    stepAccept: 'Edge told to accept this unit',
    stepEndpoint: 'New endpoint sent',
    stepDirectEndpoint: 'Direct endpoint sent',
    stepWaitEdge: 'Waiting for the unit to come back through the Edge',
    stepWaitDirect: 'Waiting for the unit to reach the platform directly',
    stepConfirmed: 'Confirmed',
    stepCurrent: 'In progress',
    revertsIn: 'Goes back by itself in',
    stays: 'Stays on {edge} by itself in',
    window: 'Confirm window',
    attachedTitle: '{unit} is attached to {edge}',
    attachedBody: 'The unit came back through the Edge. It now connects as shown below; More now offers Detach from Edge.',
    detachedTitle: '{unit} connects directly again',
    detachedBody: 'The unit reached the platform directly. The Edge no longer carries it.',
    revertedTitle: 'Could not reach {unit} through {edge}',
    revertedBody: 'The unit did not come back through the Edge within {window}, so it went back to connecting directly.',
    revertedDetachTitle: '{unit} could not reach the platform directly',
    revertedDetachBody: 'The unit did not reach the platform directly within {window}, so it stays on {edge}.',
    checkTitle: 'Before you try again, check that:',
    checkResolves: 'the address {host} resolves on the unit\'s network',
    checkEdge: '{edge} is online and on the same network as the unit',
    checkPort: 'port {port} is open between the unit and the Edge',
    checkInternet: 'the unit has its own internet access (a SIM, a cable or Wi-Fi to the internet)',
    tryAgain: 'Try again…',
  },
  table: {
    caption: 'Units attached to this Edge',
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
    empty: 'No unit is attached to this Edge. Attach a unit from its own page: More, Attach to Edge.',
  },
  errors: {
    device_offline: 'The unit is offline. It can be moved once it is connected again.',
    edge_not_found: 'This Edge does not exist any more.',
    move_running: 'A move of this unit is already running.',
    not_attached: 'This unit is not attached to an Edge.',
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
