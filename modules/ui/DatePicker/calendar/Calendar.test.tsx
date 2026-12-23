import { describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { Calendar } from './Calendar';
import { enLocale } from '../locale/en';
import { handleCalendarKey } from '../hooks/useKeyboardNav';

const MID = new Date(2026, 5, 15);
const focused = () => screen.getAllByRole('gridcell').find((c) => c.getAttribute('tabindex') === '0')!;

describe('Calendar arrow keys', () => {
  it('ArrowRight is the next day and ArrowLeft the previous one left to right', () => {
    render(<Calendar month={MID} selected={MID} onSelect={vi.fn()} locale={enLocale} />);
    fireEvent.keyDown(screen.getByRole('grid'), { key: 'ArrowRight' });
    expect(focused()).toHaveTextContent('16');
    fireEvent.keyDown(screen.getByRole('grid'), { key: 'ArrowLeft' });
    fireEvent.keyDown(screen.getByRole('grid'), { key: 'ArrowLeft' });
    expect(focused()).toHaveTextContent('14');
  });

  it('right to left the week rows mirror: ArrowLeft is the next day, ArrowRight the previous one', () => {
    render(<div dir="rtl"><Calendar month={MID} selected={MID} onSelect={vi.fn()} locale={enLocale} /></div>);
    fireEvent.keyDown(screen.getByRole('grid'), { key: 'ArrowLeft' });
    expect(focused()).toHaveTextContent('16');
    fireEvent.keyDown(screen.getByRole('grid'), { key: 'ArrowRight' });
    fireEvent.keyDown(screen.getByRole('grid'), { key: 'ArrowRight' });
    expect(focused()).toHaveTextContent('14');
  });

  it('handleCalendarKey swaps only the horizontal arrows with rtl', () => {
    const at = (key: string) => handleCalendarKey({ key }, { current: MID, weekStartsOn: 1, rtl: true })!.focus.getDate();
    expect(at('ArrowLeft')).toBe(16);
    expect(at('ArrowRight')).toBe(14);
    expect(at('ArrowDown')).toBe(22);
  });
});
