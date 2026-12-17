import { describe, expect, it } from 'vitest';
import { fileSafeName } from '../PlacementCard';

// next-boilerplate editors audit F63: a card's CSV / Excel file lost every Turkish letter ("T-p-istasyonlar-").
describe('fileSafeName', () => {
  it('turns marked letters into their plain ones and the dotless ı into i', () => {
    expect(fileSafeName('Tüp istasyonları')).toBe('Tup-istasyonlari');
    expect(fileSafeName('Şöför çağrı İzmir')).toBe('Sofor-cagri-Izmir');
    expect(fileSafeName('Café — résumé')).toBe('Cafe-resume');
  });
  it('keeps dots and dashes, trims dashes at the ends, and never gives an empty name', () => {
    expect(fileSafeName('v1.2 - pumps')).toBe('v1.2-pumps');
    expect(fileSafeName('***')).toBe('data');
  });
});
