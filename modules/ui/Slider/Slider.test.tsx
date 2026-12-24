import { describe, it, expect } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { Slider } from './index';

const SLIDES = ['One', 'Two', 'Three'];

function track(): HTMLElement {
  return screen.getByRole('region').firstElementChild as HTMLElement;
}

function drag(el: HTMLElement, from: number, to: number) {
  fireEvent.pointerDown(el, { pointerId: 1, clientX: from, button: 0, pointerType: 'mouse' });
  fireEvent.pointerMove(el, { pointerId: 1, clientX: to, pointerType: 'mouse' });
  fireEvent.pointerUp(el, { pointerId: 1, clientX: to, pointerType: 'mouse' });
}

// Synthetic events share a timestamp, so a drag reads as a hard flick and runs to the last slide.
const active = () => screen.getAllByRole('group', { hidden: true }).find((g) => g.getAttribute('aria-hidden') === 'false');

describe('Slider', () => {
  it('moves the track by the slide index through a direction sign', () => {
    render(<Slider slides={SLIDES} loop={false} />);
    fireEvent.click(screen.getByRole('button', { name: 'Next slide' }));
    expect(track().style.transform).toBe('translateX(calc(var(--kui-slide-sign, 1) * -100%))');
    expect(track().className).toContain('rtl:[--kui-slide-sign:-1]');
  });

  it('left to right a drag to the left goes forward', () => {
    render(<Slider slides={SLIDES} loop={false} />);
    drag(track(), 300, 200);
    expect(active()).toHaveAttribute('aria-label', 'Slide 3 of 3');
  });

  it('right to left a drag to the right goes forward', () => {
    render(<div dir="rtl"><Slider slides={SLIDES} loop={false} /></div>);
    drag(track(), 200, 300);
    expect(active()).toHaveAttribute('aria-label', 'Slide 3 of 3');
  });

  it('right to left a drag to the left at the first slide stays there', () => {
    render(<div dir="rtl"><Slider slides={SLIDES} loop={false} /></div>);
    drag(track(), 300, 100);
    expect(active()).toHaveAttribute('aria-label', 'Slide 1 of 3');
  });
});
