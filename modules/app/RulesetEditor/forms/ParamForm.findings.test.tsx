/**
 * E9 of the next-boilerplate automation editor's e2e matrix (docs/audits/2026-12-23-automation-editor-matrix.md), fixed
 * 2026-12-24 (it was pinned with `it.fails` first).
 */
import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ParamForm } from './ParamForm';
import { setField } from './field-utils';
import type { ParamSpec } from '../catalog/types';

function Harness({ schema, initial = {} }: { schema: Record<string, ParamSpec>; initial?: Record<string, unknown> }) {
  const [values, setValues] = useState(initial);
  return <ParamForm schema={schema} values={values} onChange={(key, value) => setValues((v) => setField(v, key, value))} />;
}

describe('E9: a value field set to JSON', () => {
  // Was E9: the JSON kind of a value field was a plain textarea: text that did not parse was stored as it was and nothing was
  // said, while the JSON field (`JsonField`) flags it as you type ("Invalid JSON"). The text is still kept as written.
  it('flags text that does not parse, as the JSON field does', async () => {
    const user = userEvent.setup();
    render(<Harness schema={{ v: { type: 'value', label: 'Compare with' } }} initial={{ v: { kind: 'json', v: '' } }} />);
    const area = screen.getByLabelText('Value');
    await user.click(area);
    await user.paste('{oops');
    expect(screen.getByText(/Invalid JSON/)).toBeInTheDocument();
  });
});
