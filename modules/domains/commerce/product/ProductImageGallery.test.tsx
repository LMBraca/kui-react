import { describe, it, expect, afterEach } from 'vitest';
import { render, screen, cleanup, fireEvent } from '@testing-library/react';
import { ProductImageGallery } from './ProductImageGallery';

afterEach(cleanup);
const IMAGES = Array.from({ length: 7 }, (_, i) => ({ src: `/p${i + 1}.jpg`, alt: `Photo ${i + 1}` }));
const track = (container: HTMLElement) =>
  container.querySelector<HTMLElement>('[aria-label="Product images"] .transition-transform')!;

describe('ProductImageGallery', () => {
  it('Next slides the thumbnail strip toward the start (left, left to right)', () => {
    const { container } = render(<ProductImageGallery images={IMAGES} thumbsVisible={5} />);
    expect(track(container).style.transform).toMatch(/^translateX\(calc\(-0 \*/);
    fireEvent.click(screen.getByRole('button', { name: 'Next thumbnails' }));
    expect(track(container).style.transform).toMatch(/^translateX\(calc\(-1 \*/);
  });

  it('right to left the strip starts at the right, so Next slides it the other way', () => {
    const { container } = render(<div dir="rtl"><ProductImageGallery images={IMAGES} thumbsVisible={5} /></div>);
    fireEvent.click(screen.getByRole('button', { name: 'Next thumbnails' }));
    fireEvent.click(screen.getByRole('button', { name: 'Next thumbnails' }));
    expect(track(container).style.transform).toMatch(/^translateX\(calc\(2 \*/);
    fireEvent.click(screen.getByRole('button', { name: 'Previous thumbnails' }));
    expect(track(container).style.transform).toMatch(/^translateX\(calc\(1 \*/);
  });
});
