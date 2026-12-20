import { render, screen, within, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { MergeDialog } from './MergeDialog';
import type { CrmMergeField } from '../types';

const fields: CrmMergeField[] = [
  { key: 'name', label: 'Name', left: 'Ayla Demir', right: 'Ayla Demir' },
  { key: 'email', label: 'E-mail', left: 'ayla@example.com', right: 'a.demir@example.org' },
  { key: 'mobile', label: 'Mobile', left: null, right: '+90 555 010 2030' },
];

function renderDialog(onMerge = vi.fn()) {
  render(
    <MergeDialog
      open
      kindLabel="people"
      left={{ id: 'p1', name: 'Ayla Demir (form)' }}
      right={{ id: 'p2', name: 'Ayla Demir (shop)' }}
      fields={fields}
      references={['2 deals', '14 timeline events']}
      onMerge={onMerge}
      onCancel={vi.fn()}
    />,
  );
  return onMerge;
}

describe('MergeDialog', () => {
  it('needs no choice for equal fields and previews the chosen values', async () => {
    const user = userEvent.setup();
    renderDialog();
    const dialog = screen.getByRole('dialog', { name: 'Merge people' });
    expect(within(dialog).getByText('Same in both')).toBeInTheDocument();
    expect(within(dialog).getByText('1 fields differ')).toBeInTheDocument();
    const preview = dialog.querySelector('[data-part="preview"]')!;
    expect(preview).toHaveTextContent('ayla@example.com');
    expect(preview).toHaveTextContent('+90 555 010 2030');

    const email = within(dialog).getByRole('group', { name: 'E-mail' });
    await user.click(within(email).getByRole('radio', { name: /a\.demir@example\.org/ }));
    expect(preview).toHaveTextContent('a.demir@example.org');
    expect(preview).not.toHaveTextContent('ayla@example.com');
  });

  it('merges only after the irreversible-action acknowledgement, with the field choice', async () => {
    const user = userEvent.setup();
    const onMerge = renderDialog();
    const dialog = screen.getByRole('dialog', { name: 'Merge people' });
    await user.click(within(within(dialog).getByRole('group', { name: 'Record that stays' })).getByRole('radio', { name: /Ayla Demir \(shop\)/ }));
    await user.click(within(within(dialog).getByRole('group', { name: 'E-mail' })).getByRole('radio', { name: /ayla@example\.com/ }));
    await user.click(within(dialog).getByRole('button', { name: /Review merge/ }));

    const confirm = await screen.findByRole('dialog', { name: 'Merge records' });
    expect(confirm).toHaveTextContent('Ayla Demir (form) is merged into Ayla Demir (shop)');
    expect(confirm).toHaveTextContent('14 timeline events');
    const merge = within(confirm).getByRole('button', { name: 'Merge' });
    expect(merge).toBeDisabled();
    await user.click(within(confirm).getByRole('checkbox', { name: /cannot be undone/ }));
    await user.click(merge);
    await waitFor(() =>
      expect(onMerge).toHaveBeenCalledWith({
        survivor: 'right',
        choice: { name: 'right', email: 'left', mobile: 'right' },
        values: { name: 'Ayla Demir', email: 'ayla@example.com', mobile: '+90 555 010 2030' },
      }),
    );
  });

  it('going back from the confirmation keeps the choices', async () => {
    const user = userEvent.setup();
    renderDialog();
    let dialog = screen.getByRole('dialog', { name: 'Merge people' });
    await user.click(within(within(dialog).getByRole('group', { name: 'E-mail' })).getByRole('radio', { name: /a\.demir/ }));
    await user.click(within(dialog).getByRole('button', { name: /Review merge/ }));
    const confirm = await screen.findByRole('dialog', { name: 'Merge records' });
    await user.click(within(confirm).getByRole('button', { name: 'Cancel' }));
    dialog = await screen.findByRole('dialog', { name: 'Merge people' });
    expect(within(within(dialog).getByRole('group', { name: 'E-mail' })).getByRole('radio', { name: /a\.demir/ })).toBeChecked();
  });
});
