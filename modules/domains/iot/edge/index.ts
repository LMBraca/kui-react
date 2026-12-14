export { EdgeConnectionBadge, type EdgeConnectionBadgeProps } from './EdgeConnectionBadge';
export { AttachToEdgeDialog, type AttachToEdgeDialogProps } from './AttachToEdgeDialog';
export { AttachToSiteEndpointDrawer, type AttachToSiteEndpointDrawerProps } from './AttachToSiteEndpointDrawer';
export { SiteEndpointView, type SiteEndpointViewProps } from './SiteEndpointView';
export {
  ManagedByEndpointMark, SettingsTrialBanner, AgentChildCards,
  type ManagedByEndpointMarkProps, type SettingsTrialBannerProps, type AgentChildCardsProps,
} from './SiteChildPanels';
export { DetachFromEdgeDialog, type DetachFromEdgeDialogProps } from './DetachFromEdgeDialog';
export { EdgeMoveProgress, type EdgeMoveProgressProps } from './EdgeMoveProgress';
export { EdgeUnitsTable, type EdgeUnitsTableProps } from './EdgeUnitsTable';
export { EdgeAttachAction, useEdgeAttach, type EdgeAttachActionProps, type UseEdgeAttach, type UseEdgeAttachOptions } from './EdgeAttachAction';
// the site endpoint names of the MQ8.7 views (phase 88 MQ11.2: an endpoint is an Edge or a router that announces `edge`)
export {
  EdgeAttachAction as SiteEndpointAttachAction, useEdgeAttach as useSiteEndpointAttach,
  type EdgeAttachActionProps as SiteEndpointAttachActionProps,
} from './EdgeAttachAction';
export { EdgeConnectionBadge as SiteEndpointConnectionBadge } from './EdgeConnectionBadge';
export { DetachFromEdgeDialog as DetachFromSiteEndpointDialog } from './DetachFromEdgeDialog';
export { EdgeMoveProgress as SiteEndpointMoveProgress } from './EdgeMoveProgress';
export { EdgeTextProvider, useEdgeText, edgeErrorText, windowText } from './EdgeText';
export { EdgeApiError, isEdgeApiError, type EdgeAdapter } from './edge-adapter';
export {
  createDemoEdgeAdapter, demoEdgeUnitRows, DEMO_EDGES, DEMO_SITE_ENDPOINTS, demoSiteRows, DEMO_SITE_OVERVIEW, demoSiteChanges, type DemoEdgeOptions,
} from './demo-edge';
export { EDGE_MESSAGES_TR } from './messages.tr';
export { EDGE_MESSAGES, mergeEdgeMessages, flattenEdgeMessages, edgeMessagesFrom, type EdgeMessages, type EdgeMessagesInput } from './messages';
export * from './types';
