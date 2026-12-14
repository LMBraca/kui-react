'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faChevronDown, faCircleNodes, faCloud } from '@fortawesome/free-solid-svg-icons';
import { Button } from '@/modules/ui/Button';
import { DropdownMenu, type DropdownItem, type DropdownMenuItem } from '@/modules/ui/DropdownMenu';
import { Modal } from '@/modules/ui/Modal';
import { fill } from '../format';
import { AttachToSiteEndpointDrawer } from './AttachToSiteEndpointDrawer';
import { DetachFromEdgeDialog } from './DetachFromEdgeDialog';
import type { EdgeAdapter } from './edge-adapter';
import { EdgeMoveProgress } from './EdgeMoveProgress';
import { edgeErrorText, useEdgeText } from './EdgeText';
import type { EdgeMessagesInput } from './messages';
import { EDGE_CONFIRM_WINDOW_S, type EdgeAttachInput, type EdgeSummary, type EdgeUnitState } from './types';

export type UseEdgeAttachOptions = {
  adapter: EdgeAdapter;
  unitId: string;
  unitName: string;
  /** The viewer may move this unit (and it can be managed). Without it there is no menu item at all. */
  canAttach: boolean;
  /** The platform's address the drawer's "Platform directly" option names. */
  platformHost?: string;
  /** The confirm window the dialogs speak of, in seconds. Default 300. */
  confirmWindowSeconds?: number;
  /** How often a running move is read again. Default 2000 ms. */
  pollMs?: number;
  /** The unit's link or move changed (the host refreshes its badge). */
  onChange?: (state: EdgeUnitState) => void;
  messages?: EdgeMessagesInput;
  locale?: string;
};

export type UseEdgeAttach = {
  /** "Attach to Edge…" / "Detach from Edge…" (or "Moving…", which opens the progress) for a host's own More menu; null without `canAttach`. */
  item: DropdownMenuItem | null;
  /** The dialogs and the progress dialog: render them once, anywhere. */
  dialogs: React.ReactNode;
  state: EdgeUnitState | null;
};

/**
 * The attach / detach flow of one unit, for a host that has its own More menu: merge `item` into it and render `dialogs`. Reads the
 * unit's link through the adapter, opens the attach drawer (the site endpoints load as it opens; the move then runs in the same drawer as
 * its Trial and Permanent steps) or the detach confirmation, starts the move and
 * shows its progress, reading it again every `pollMs` while it runs. `EdgeAttachAction` is the same with its own More button.
 */
export function useEdgeAttach({
  adapter, unitId, unitName, canAttach, platformHost, confirmWindowSeconds = EDGE_CONFIRM_WINDOW_S, pollMs = 2000, onChange, messages, locale,
}: UseEdgeAttachOptions): UseEdgeAttach {
  const { m, locale: lang } = useEdgeText(messages, locale);
  const [state, setState] = useState<EdgeUnitState | null>(null);
  const [dialog, setDialog] = useState<'attach' | 'detach' | 'progress' | null>(null);
  const [edges, setEdges] = useState<{ list: EdgeSummary[]; loading: boolean; error: string | null }>({ list: [], loading: false, error: null });
  const [again, setAgain] = useState<Partial<EdgeAttachInput>>({});
  // the attach drawer shows the running move as its Trial / Permanent steps
  const [drawerMove, setDrawerMove] = useState(false);

  // the latest onChange without making it a dependency (an inline callback would restart the reads on every render)
  const onChangeRef = useRef(onChange);
  useEffect(() => { onChangeRef.current = onChange; }, [onChange]);
  const take = useCallback((s: EdgeUnitState) => { setState(s); onChangeRef.current?.(s); }, []);

  useEffect(() => {
    if (!canAttach) return;
    const ac = new AbortController();
    adapter.getMove(unitId, ac.signal).then((s) => { if (!ac.signal.aborted) take(s); }, () => { /* no item until the link is known */ });
    return () => ac.abort();
  }, [adapter, unitId, canAttach, take]);

  // a running move is read again until it ends (each answer is a new state, which schedules the next read)
  const moving = state?.move?.state === 'moving';
  useEffect(() => {
    if (!moving || !canAttach) return;
    const ac = new AbortController();
    const id = setTimeout(() => {
      adapter.getMove(unitId, ac.signal).then((s) => { if (!ac.signal.aborted) take(s); }, () => {
        if (!ac.signal.aborted) setState((x) => (x ? { ...x } : x));
      });
    }, pollMs);
    return () => { clearTimeout(id); ac.abort(); };
  }, [moving, state, adapter, unitId, canAttach, pollMs, take]);

  const openAttach = useCallback((prefill: Partial<EdgeAttachInput> = {}) => {
    setAgain(prefill);
    setDrawerMove(false);
    setEdges({ list: [], loading: true, error: null });
    setDialog('attach');
    adapter.listEdges(unitId).then(
      (list) => setEdges({ list, loading: false, error: null }),
      (e) => setEdges({ list: [], loading: false, error: edgeErrorText(m, e) }),
    );
  }, [adapter, unitId, m]);

  const submitAttach = async (input: EdgeAttachInput) => {
    const move = await adapter.attach(unitId, input);
    take({ link: state?.link ?? { via: 'direct' }, move });
    setDrawerMove(true);
  };
  const confirmDetach = async () => {
    const move = await adapter.detach(unitId);
    take({ link: state?.link ?? { via: 'direct' }, move });
    setDialog('progress');
  };

  const move = state?.move ?? null;
  let item: DropdownMenuItem | null = null;
  if (canAttach && state) {
    const onEdge = state.link.via === 'edge';
    item = moving
      ? {
          id: 'edge-attach', label: m.action.moving, icon: <FontAwesomeIcon icon={faCircleNodes} aria-hidden="true" />,
          onClick: () => { if (state.move?.direction === 'attach') { setDrawerMove(true); setDialog('attach'); } else setDialog('progress'); },
        }
      : onEdge
        ? { id: 'edge-attach', label: m.action.detach, icon: <FontAwesomeIcon icon={faCloud} aria-hidden="true" />, onClick: () => setDialog('detach') }
        : { id: 'edge-attach', label: m.action.attach, icon: <FontAwesomeIcon icon={faCircleNodes} aria-hidden="true" />, onClick: () => openAttach() };
  }

  const close = () => setDialog(null);
  const dialogs = canAttach ? (
    <>
      <AttachToSiteEndpointDrawer
        open={dialog === 'attach'}
        unitName={unitName}
        edges={edges.list}
        loading={edges.loading}
        loadError={edges.error}
        confirmWindowSeconds={confirmWindowSeconds}
        defaultEdgeId={again.edgeId}
        defaultHost={again.host}
        defaultPort={again.port}
        onSubmit={submitAttach}
        onCancel={close}
        currentLink={state?.link}
        platformHost={platformHost}
        move={drawerMove ? move : null}
        moveLink={state?.link}
        onTryAgain={move?.direction === 'attach' ? () => openAttach({ edgeId: move.edgeId, host: move.host, port: move.port }) : undefined}
        messages={m}
        locale={lang}
      />
      <DetachFromEdgeDialog
        open={dialog === 'detach'}
        unitName={unitName}
        confirmWindowSeconds={confirmWindowSeconds}
        onConfirm={confirmDetach}
        onCancel={close}
        messages={m}
        locale={lang}
      />
      <Modal open={dialog === 'progress' && !!move} onClose={close} title={fill(m.action.progressTitle, { unit: unitName })} closeLabel={m.common.close} size="lg">
        {move && (
          <EdgeMoveProgress
            embedded
            move={move}
            unitName={unitName}
            link={move.state === 'moving' ? undefined : state?.link}
            onClose={close}
            onTryAgain={move.direction === 'attach'
              ? () => openAttach({ edgeId: move.edgeId, host: move.host, port: move.port })
              : () => setDialog('detach')}
            messages={m}
            locale={lang}
          />
        )}
      </Modal>
    </>
  ) : null;

  return { item, dialogs, state };
}

export type EdgeAttachActionProps = UseEdgeAttachOptions & {
  /** The host's other More entries; the Edge item joins them (by `order` / `group`, see `DropdownMenuItem`). */
  items?: DropdownItem[];
  /** The More button; default an outline "More" button. */
  trigger?: React.ReactNode;
  align?: 'left' | 'right';
};

/**
 * EdgeAttachAction — a unit page's More menu with "Attach to a site endpoint…" (a direct unit) or "Detach from the site endpoint…" (a
 * unit behind an Edge or a router), wired to `AttachToSiteEndpointDrawer`, `DetachFromEdgeDialog` and `EdgeMoveProgress` through an `EdgeAdapter`. Without `canAttach` the item is
 * left out (hidden, never disabled); with no other entry either, nothing is drawn.
 */
export function EdgeAttachAction({ items = [], trigger, align = 'right', ...opts }: EdgeAttachActionProps) {
  const { m } = useEdgeText(opts.messages, opts.locale);
  const { item, dialogs } = useEdgeAttach(opts);
  const all: DropdownItem[] = item ? [...items, item] : items;
  if (!all.some((i) => i.type !== 'separator' && i.type !== 'heading' && !i.hidden)) return null;
  return (
    <>
      <DropdownMenu
        align={align}
        items={all}
        trigger={trigger ?? (
          <Button variant="outline" size="sm" iconRight={<FontAwesomeIcon icon={faChevronDown} className="h-3 w-3" aria-hidden="true" />} data-edge-more>
            {m.action.more}
          </Button>
        )}
      />
      {dialogs}
    </>
  );
}
