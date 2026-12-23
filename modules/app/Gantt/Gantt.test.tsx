import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { Gantt, type Task } from './index';

const TASKS: Task[] = [
  { id: 'p', name: 'Phase one', start: new Date(2026, 0, 5), end: new Date(2026, 0, 16), isGroup: true },
  { id: 'c', name: 'Design', start: new Date(2026, 0, 5), end: new Date(2026, 0, 9), parentId: 'p', progress: 40 },
];

describe('Gantt right to left', () => {
  it('indents a child row from the start side and keeps the timeline a left-to-right surface', () => {
    const { container } = render(<div dir="rtl"><Gantt tasks={TASKS} /></div>);
    const indent = screen.getByTitle('Design').parentElement as HTMLElement;
    expect(indent.style.paddingInlineStart).toBe('16px');
    expect(indent.style.paddingLeft).toBe('');
    // The time scale and bars never mirror; the task list beside them does (it inherits the page direction).
    expect(container.querySelectorAll('[dir="ltr"]')).toHaveLength(1);
    expect(container.querySelector('.gantt-task-side')?.closest('[dir="ltr"]')).toBeNull();
  });
});
