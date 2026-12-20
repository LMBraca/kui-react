'use client';
import { useState } from 'react';
import { InlineAlert } from '@/modules/app/InlineAlert';
import { PartnerCustomerList } from '@/modules/domains/crm/partner/PartnerCustomerList';
import type { PartnerCustomer } from '@/modules/domains/crm/types';
import { DEMO_NOW, PARTNER_CUSTOMERS, PARTNER_NAME } from '../crm.data';

export default function CrmPartnerCustomersPage() {
  const [customers, setCustomers] = useState<PartnerCustomer[]>(PARTNER_CUSTOMERS);
  const [notice, setNotice] = useState<string | null>(null);

  return (
    <>
      <div>
        <h2 className="text-lg font-semibold text-text-primary">Partner portal</h2>
        <p className="text-sm text-text-secondary">What {PARTNER_NAME} sees: only the customers it added, with no staff fields.</p>
      </div>
      <div role="status">{notice && <InlineAlert variant="success" message={notice} />}</div>
      <PartnerCustomerList
        customers={customers}
        now={DEMO_NOW}
        locale="en-US"
        onAdd={() => setNotice('The add-customer form opens here (demo).')}
        onRemove={(c) => {
          setCustomers((all) => all.filter((x) => x.id !== c.id));
          setNotice(`${c.name} was removed from your list. The vendor's staff still see it, marked "Removed by ${PARTNER_NAME}".`);
        }}
      />
    </>
  );
}
