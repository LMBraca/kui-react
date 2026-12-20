import { describe, it, expect } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { DataTable } from './DataTable';
import type { Column } from './types';

type Row = { id: string; name: string };
const ROWS: Row[] = [{ id: '1', name: 'Acme' }];
const COLUMNS: Column<Row>[] = [{ key: 'name', header: 'Name' }];

describe('DataTable search box', () => {
  it('has an accessible name of its own, "Search" by default; the placeholder stays a hint', () => {
    render(<DataTable mode="static" rows={ROWS} columns={COLUMNS} searchPlaceholder="Name or code" />);
    const box = screen.getByRole('searchbox', { name: 'Search' });
    expect(box).toHaveAttribute('placeholder', 'Name or code');
  });

  it('takes the name from the messages', () => {
    render(<DataTable mode="static" rows={ROWS} columns={COLUMNS} messages={{ search: 'Ara' }} />);
    expect(screen.getByRole('searchbox', { name: 'Ara' })).toHaveAttribute('placeholder', 'Search…');
  });

  it('names the search\'s clear button from the messages, "Clear search" by default, at least 24 px (next-boilerplate editors sweep 2026-12-19)', () => {
    const { unmount } = render(<DataTable mode="static" rows={ROWS} columns={COLUMNS} />);
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'ac' } });
    const clear = screen.getByRole('button', { name: 'Clear search' });
    expect(clear.className.split(/\s+/)).toEqual(expect.arrayContaining(['min-h-6', 'min-w-6']));
    unmount();
    render(<DataTable mode="static" rows={ROWS} columns={COLUMNS} messages={{ searchClear: 'Aramayı temizle' }} />);
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'ac' } });
    expect(screen.getByRole('button', { name: 'Aramayı temizle' })).toBeTruthy();
  });
});

