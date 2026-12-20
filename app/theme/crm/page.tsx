import type { Metadata } from 'next';
import { THEME_TITLES } from '@/libs/config/showcase.config';
import { CrmDashboard } from '@/modules/domains/crm/dashboard/CrmDashboard';
import { DASHBOARD_CARDS, KPIS, SLA } from './crm.data';

export const metadata: Metadata = {
  title: { absolute: THEME_TITLES['crm'] },
};

export default function CrmReportsPage() {
  return <CrmDashboard kpis={KPIS} cards={DASHBOARD_CARDS} sla={SLA} locale="en-US" />;
}
