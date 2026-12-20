import { describe, it, expect, afterEach } from 'vitest';
import { render, cleanup } from '@testing-library/react';
import { HeroSection } from './HeroSection';

afterEach(cleanup);

describe('HeroSection', () => {
  it('fetches the hero picture first and never lazily (it is the first screen\'s LCP)', () => {
    const { container } = render(<HeroSection hero={{ headline: 'Run your plant', image: '/hero.webp' }} />);
    const img = container.querySelector('img');
    expect(img).not.toBeNull();
    expect(img).toHaveAttribute('fetchpriority', 'high');
    expect(img).toHaveAttribute('loading', 'eager');
  });

  it('draws no picture without an image', () => {
    const { container } = render(<HeroSection hero={{ headline: 'Run your plant' }} />);
    expect(container.querySelector('img')).toBeNull();
  });
});
