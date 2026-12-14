'use client';
import { AttachToSiteEndpointDrawer, type AttachToSiteEndpointDrawerProps } from './AttachToSiteEndpointDrawer';

/**
 * AttachToEdgeDialog — the MQ8.7 name of `AttachToSiteEndpointDrawer` (phase 88 MQ11.2: an endpoint is an Edge or a router that
 * announces `edge`; the attach is a drawer in three steps). Kept so hosts written for MQ8.7 keep their imports; the props are a superset.
 */
export const AttachToEdgeDialog = AttachToSiteEndpointDrawer;
export type AttachToEdgeDialogProps = AttachToSiteEndpointDrawerProps;
