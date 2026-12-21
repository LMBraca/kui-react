import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

// The player's own stylesheet sets the video's object-fit outside any cascade layer; Tailwind's utilities are in a layer, so
// the card's fit class must be important to win (a demo check on 2026-12-21 found "Fill the card" drawing the whole video).
const playerCss = readFileSync(join(process.cwd(), 'node_modules/@kuraykaraaslan/kui-player/dist/styles.css'), 'utf8');
const source = readFileSync(join(__dirname, 'ContentVideoPlayer.tsx'), 'utf8');

describe('content.video fit', () => {
  it('the player sets object-fit on its video outside a layer (the reason for the important class)', () => {
    expect(playerCss).toMatch(/\.kui-video\s*\{[^}]*object-fit:\s*contain/);
  });

  it('both fit classes are important, so the layered utility beats the unlayered player rule', () => {
    const fit = source.match(/const FIT = \{([^}]*)\}/)?.[1] ?? '';
    expect(fit).toContain("cover: '[&_video]:object-cover!'");
    expect(fit).toContain("contain: '[&_video]:object-contain!'");
  });
});
