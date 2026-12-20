// Test helpers for the CRM vertical (imported by *.test.tsx only).
import axe from 'axe-core';

/**
 * Runs axe-core on a rendered part and returns its violations (id + the first failing node), so a test can expect
 * none. jsdom has no layout, so colour contrast is left to the Playwright + axe visual run; `region` is a page-level
 * rule that a part rendered alone cannot meet.
 */
export async function axeViolations(container: Element): Promise<string[]> {
  const result = await axe.run(container, {
    rules: { 'color-contrast': { enabled: false }, region: { enabled: false } },
  });
  return result.violations.map((v) => `${v.id}: ${v.nodes[0]?.html ?? ''}`);
}
