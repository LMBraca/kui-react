import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { WidgetCard } from '../WidgetCard';

// next-boilerplate editors audit F43: a long title cut with "…" had no tooltip, so the full name could not be read.
afterEach(() => cleanup());

describe('long names keep a tooltip', () => {
  it('a card title and subtitle carry their full text as title', () => {
    const long = 'A very long card title that does not fit on one line of a narrow card at all';
    render(<WidgetCard title={long} card={{ subtitle: 'And a long subtitle under it' }}><div /></WidgetCard>);
    expect(screen.getByRole('heading', { name: long }).getAttribute('title')).toBe(long);
    expect(screen.getByText('And a long subtitle under it').getAttribute('title')).toBe('And a long subtitle under it');
  });
});
