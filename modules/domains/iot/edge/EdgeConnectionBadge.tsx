'use client';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faCircleNodes, faCloud } from '@fortawesome/free-solid-svg-icons';
import { cn } from '@/libs/utils/cn';
import { Badge } from '@/modules/ui/Badge';
import { fill } from '../format';
import { useEdgeText } from './EdgeText';
import type { EdgeMessagesInput } from './messages';
import type { EdgeLink } from './types';

export type EdgeConnectionBadgeProps = {
  link: EdgeLink;
  /** The unit is offline now. With an Edge that is offline too, the badge says why ("Edge offline"). */
  unitOnline?: boolean;
  size?: 'sm' | 'md';
  messages?: EdgeMessagesInput;
  locale?: string;
  className?: string;
};

/**
 * EdgeConnectionBadge — how a unit reaches the platform: "Direct to the platform" (neutral) or "Via Edge · <name>" (secondary, violet).
 * A unit that is offline because its Edge is offline also shows "Edge offline", so nobody looks for the fault on the unit.
 */
export function EdgeConnectionBadge({ link, unitOnline, size = 'md', messages, locale, className }: EdgeConnectionBadgeProps) {
  const { m } = useEdgeText(messages, locale);
  if (link.via === 'direct') {
    return (
      <Badge variant="neutral" size={size} className={cn('gap-1.5', className)} data-edge-link="direct">
        <FontAwesomeIcon icon={faCloud} className="h-3 w-3" aria-hidden="true" />
        {m.badge.direct}
      </Badge>
    );
  }
  const edgeDown = link.edgeOnline === false && unitOnline !== true;
  return (
    <span className={cn('inline-flex flex-wrap items-center gap-1.5', className)} data-edge-link="edge" data-edge-offline={edgeDown || undefined}>
      {/* the secondary (violet) tone; a step toward the primary text keeps 4.5:1 in light and dark */}
      <Badge size={size} className="gap-1.5 bg-secondary/15 text-[color-mix(in_srgb,var(--secondary)_70%,var(--text-primary))]">
        <FontAwesomeIcon icon={faCircleNodes} className="h-3 w-3" aria-hidden="true" />
        {fill(m.badge.viaEdge, { edge: link.edgeName })}
      </Badge>
      {edgeDown && (
        <Badge variant="warning" size={size} dot title={m.badge.edgeOfflineHint}>
          {m.badge.edgeOffline}
          <span className="sr-only">{`: ${m.badge.edgeOfflineHint}`}</span>
        </Badge>
      )}
    </span>
  );
}
