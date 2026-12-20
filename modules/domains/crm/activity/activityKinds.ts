import type { IconDefinition } from '@fortawesome/fontawesome-svg-core';
import {
  faBoxOpen,
  faCalendarCheck,
  faCircleInfo,
  faCreditCard,
  faEnvelope,
  faFileLines,
  faHandshake,
  faHeadset,
  faListCheck,
  faMessage,
  faPhone,
  faShieldHalved,
  faNoteSticky,
  faTruck,
} from '@fortawesome/free-solid-svg-icons';
import type { CrmActivityKind } from '../types';

/** The icon of each timeline kind (one set, Font Awesome Solid). */
export const CRM_ACTIVITY_ICON: Record<CrmActivityKind, IconDefinition> = {
  note: faNoteSticky,
  task: faListCheck,
  call: faPhone,
  meeting: faCalendarCheck,
  email: faEnvelope,
  sms: faMessage,
  stage: faHandshake,
  order: faBoxOpen,
  payment: faCreditCard,
  shipment: faTruck,
  case: faHeadset,
  consent: faShieldHalved,
  form: faFileLines,
  system: faCircleInfo,
};

/** The marker tone of each timeline kind (status tones stay for state: order paid, case, consent). */
export const CRM_ACTIVITY_TONE: Record<CrmActivityKind, 'default' | 'success' | 'warning' | 'error' | 'info'> = {
  note: 'default',
  task: 'info',
  call: 'info',
  meeting: 'info',
  email: 'info',
  sms: 'info',
  stage: 'success',
  order: 'success',
  payment: 'success',
  shipment: 'default',
  case: 'warning',
  consent: 'default',
  form: 'default',
  system: 'default',
};

export type CrmActivityKindLabels = Record<CrmActivityKind, string>;

export const DEFAULT_CRM_ACTIVITY_KIND_LABELS: CrmActivityKindLabels = {
  note: 'Note',
  task: 'Task',
  call: 'Call',
  meeting: 'Meeting',
  email: 'E-mail',
  sms: 'SMS',
  stage: 'Deal',
  order: 'Order',
  payment: 'Payment',
  shipment: 'Shipment',
  case: 'Case',
  consent: 'Consent',
  form: 'Form',
  system: 'System',
};
