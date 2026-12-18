// The settings' names stay one vocabulary (next-boilerplate widget settings audit W1–W4, 2026-12-18). Stored keys are never renamed to
// tidy them (a rename migrates every board in three kits); instead the divergence there is today is written down here, and a new template
// cannot add to it. See DESIGN.md, "Naming a setting".
import { describe, expect, it } from 'vitest';
import { BUILTIN_KINDS } from '../templates';

/** Keys that are a different control in different kinds (W1). Frozen: a key may leave this list, never join it. */
const TYPE_DIVERGENT: Readonly<Record<string, readonly string[]>> = {
  background: ['color', 'select'],
  columns: ['repeater', 'select'],
  legend: ['boolean', 'select'],
  pointSize: ['number', 'select'],
  scale: ['number', 'select'],
  ticks: ['boolean', 'number'],
  zoom: ['boolean', 'number'],
};

/** Two keys for one idea (W2): the second of each pair is the one a new template uses. Frozen in the same way. */
const SYNONYMS: ReadonlyArray<readonly [legacy: string, preferred: string]> = [
  ['roundedCaps', 'roundedEnds'],
  ['openExternalInNewTab', 'openInNewTab'],
  ['thingIdColumn', 'thingsIdColumn'],
  ['thingXColumn', 'thingsXColumn'],
  ['thingYColumn', 'thingsYColumn'],
  ['tickMarks', 'ticks'],
  ['showRange', 'showMinMax'],
  ['barRadius', 'radius'],
  ['borderRadius', 'radius'],
  ['animation', 'animate'],
];

const fields = BUILTIN_KINDS.flatMap((k) => Object.entries(k.template.fields).map(([key, f]) => ({ kind: k.type, key, f })));

describe('one vocabulary for the settings (W1–W4)', () => {
  it('no key is a different control in different kinds, beyond the frozen list', () => {
    const types = new Map<string, Set<string>>();
    for (const { key, f } of fields) types.set(key, (types.get(key) ?? new Set()).add(f.type));
    const divergent = Object.fromEntries([...types].filter(([, t]) => t.size > 1).map(([k, t]) => [k, [...t].sort()]));
    for (const [key, t] of Object.entries(divergent)) expect(TYPE_DIVERGENT[key], `${key} is ${t.join(' / ')} in different kinds`).toEqual(t);
  });

  it('a legacy synonym is used only where it already was', () => {
    const legacyIn = new Map(SYNONYMS.map(([legacy]) => [legacy, fields.filter((x) => x.key === legacy).map((x) => x.kind).sort()]));
    expect(Object.fromEntries(legacyIn)).toMatchInlineSnapshot(`
      {
        "animation": [
          "gauge",
          "scada.scene",
          "scada.symbol",
        ],
        "barRadius": [
          "chart.bar",
          "chart.histogram",
        ],
        "borderRadius": [
          "control.button",
        ],
        "openExternalInNewTab": [
          "content.links",
        ],
        "roundedCaps": [
          "gauge",
        ],
        "showRange": [
          "control.setpoint",
        ],
        "thingIdColumn": [
          "viewer.model",
        ],
        "thingXColumn": [
          "viewer.model",
        ],
        "thingYColumn": [
          "viewer.model",
        ],
        "tickMarks": [
          "control.slider",
        ],
      }
    `);
  });

  // The ids the audit found with two titles or tabs for the same content; other ids are reused for different content per kind ("Slice
  // colours", "Switch colours") and keep their own titles.
  it('the shared group ids have one title and one tab in every kind (W4)', () => {
    const shared = new Set(['axis', 'value', 'colour', 'cells', 'description', 'lines']);
    const seen = new Map<string, { label: string; tab: string | undefined; kind: string }>();
    const problems: string[] = [];
    for (const k of BUILTIN_KINDS) {
      for (const g of k.template.groups.filter((x) => shared.has(x.id))) {
        const first = seen.get(g.id);
        if (!first) seen.set(g.id, { label: g.label, tab: g.tab, kind: k.type });
        else if (first.label !== g.label || first.tab !== g.tab) problems.push(`${g.id}: "${g.label}" (${g.tab}) in ${k.type}, "${first.label}" (${first.tab}) in ${first.kind}`);
      }
    }
    expect(problems).toEqual([]);
  });
});
