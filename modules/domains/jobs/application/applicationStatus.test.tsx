import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { ApplicationStatusEnum } from '../types';
import { ApplicationStatusBadge } from './ApplicationStatusBadge';

describe('application statuses', () => {
  it('runs from pending through hired, then the two ends', () => {
    expect(ApplicationStatusEnum.options).toEqual(['PENDING', 'REVIEWING', 'SHORTLISTED', 'INTERVIEW', 'OFFERED', 'HIRED', 'REJECTED', 'WITHDRAWN']);
  });

  it('labels every status, hired included', () => {
    for (const s of ApplicationStatusEnum.options) {
      const { unmount } = render(<ApplicationStatusBadge status={s} />);
      expect(screen.getByText(/\w/)).toBeTruthy();
      unmount();
    }
    render(<ApplicationStatusBadge status="HIRED" />);
    expect(screen.getByText('Hired')).toBeTruthy();
  });
});
