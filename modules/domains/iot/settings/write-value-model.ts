import type { DeviceSettings, DeviceSettingsSchema, SettingClass, SettingsSchemaNode } from '../types/settings';
import { annotationsOf, classOf, localized, nodeKind, pathOf, titleCase, validateValues, valueAt, type ValueIssue } from './settings-schema';

/**
 * The "Write a value" model (NB phase 88, owner 2026-12-14; protocol 15 §7, D88-7, D88-33): one value of a device that manages itself
 * over mgmt/1, picked from its own profile and written through one of the two paths that already exist, never a third:
 *
 *  - a **point** of the manifest 2 (`points`) whose schema says `remote: true`: a point write (`DeviceSettingsAdapter.writePoints`, the
 *    same check and the same `setValue { values }` the RPC route hands over to the point writer);
 *  - a **setting** (a scalar inside a section): a normal desired change of its section (`DeviceSettingsAdapter.write`, the Settings tab's
 *    write: persistent, with the section's rev, the device's trial and confirmation for a connectivity section).
 *
 * Only scalars are offered (a switch, a choice, a number, a text): lists, tables, variants and choices with a value of one's own stay on
 * the Settings tab. A secret (`sensitive`) and a value only the device sets (`remote: false`) are left out. A target the viewer may not
 * write is kept, with the reason (`blocked`), so the form can say why. Pure.
 */

export type WriteWidget = 'switch' | 'select' | 'number' | 'text';

/** Why the viewer cannot write a target: their classes, a workspace policy on the section, the firmware's support window, no point API. */
export type WriteBlock = 'class' | 'section_denied' | 'not_writable' | 'points_unavailable';

export interface WriteTarget {
  kind: 'point' | 'setting';
  /** The point key, or `<section>.<path>` for a setting (the key the raw `setValue` would name). */
  key: string;
  /** A setting's section and value path inside it. */
  section?: string;
  path?: string;
  label: string;
  /** A setting's section title. */
  sectionTitle?: string;
  widget: WriteWidget;
  class: SettingClass;
  node: SettingsSchemaNode;
  type?: string;
  enum?: unknown[];
  minimum?: number;
  maximum?: number;
  step?: number;
  unit?: string;
  minLength?: number;
  maxLength?: number;
  pattern?: string;
  /** A setting of a `connectivity` section: the device tries the change and keeps it only when it reaches the cloud again. */
  trial?: boolean;
  /** The value as last known (a setting's reported value, a point's status reading). */
  current?: unknown;
  blocked?: WriteBlock;
}

export interface WriteTargetOptions {
  locale?: string;
  /** The host can write points (`DeviceSettingsAdapter.writePoints`). */
  canWritePoints?: boolean;
  /** The points' current values (the device's status), when read. */
  points?: Record<string, unknown> | null;
}

/** The control of a scalar node, or null for anything the form does not offer. */
export function writeWidgetOf(node: SettingsSchemaNode): WriteWidget | null {
  if (Array.isArray(node.enum)) return 'select';
  if (node.type === 'boolean') return 'switch';
  if (node.type === 'integer' || node.type === 'number') return 'number';
  if (node.type === 'string') return 'text';
  return null;
}

function fieldsOfNode(node: SettingsSchemaNode, target: Omit<WriteTarget, 'widget' | 'node' | 'label' | 'class' | 'key'>, label: string, cls: SettingClass, key: string): WriteTarget | null {
  const widget = writeWidgetOf(node);
  if (!widget) return null;
  const a = annotationsOf(node);
  const t: WriteTarget = { ...target, key, label, widget, class: cls, node };
  if (node.type) t.type = node.type;
  if (Array.isArray(node.enum)) t.enum = [...node.enum];
  for (const b of ['minimum', 'maximum', 'minLength', 'maxLength', 'pattern'] as const) if (node[b] !== undefined) (t as unknown as Record<string, unknown>)[b] = node[b];
  const multipleOf = (node as { multipleOf?: unknown }).multipleOf;
  if (typeof multipleOf === 'number' && multipleOf > 0) t.step = multipleOf;
  else if (node.type === 'integer') t.step = 1;
  if (typeof a.unit === 'string') t.unit = a.unit;
  return t;
}

/** Every value of `schema` the form offers, points first (manifest order), then each section's scalars (schema order, nested groups walked). */
export function writeTargetsOf(schema: DeviceSettingsSchema, settings: DeviceSettings | null, o: WriteTargetOptions = {}): WriteTarget[] {
  const classes = settings?.viewer ? new Set(settings.viewer.classes) : null;
  const denied = new Set(settings?.viewer?.deniedSections ?? []);
  const out: WriteTarget[] = [];
  for (const [key, p] of Object.entries(schema.points ?? {})) {
    const a = annotationsOf(p.schema);
    if (a.remote !== true || a.sensitive) continue;
    const cls = classOf(p.schema);
    const label = localized(p.title, o.locale) ?? localized(p.schema.title, o.locale) ?? key;
    const t = fieldsOfNode(p.schema, { kind: 'point' }, label, cls, key);
    if (!t) continue;
    if (p.unit && !t.unit) t.unit = p.unit;
    if (o.points && Object.hasOwn(o.points, key)) t.current = o.points[key];
    if (!o.canWritePoints) t.blocked = 'points_unavailable';
    else if (classes && !classes.has(cls)) t.blocked = 'class';
    out.push(t);
  }
  for (const [section, s] of Object.entries(schema.sections)) {
    const sectionTitle = localized(s.title ?? undefined, o.locale) ?? titleCase(section);
    const trial = annotationsOf(s.schema).connectivity === true;
    const reported = settings?.sections.find((x) => x.section === section)?.reported ?? null;
    const walk = (node: SettingsSchemaNode, path: string[], inherited: SettingClass) => {
      for (const [name, prop] of Object.entries(node.properties ?? {})) {
        if (prop.const !== undefined) continue;
        const kind = nodeKind(prop);
        const cls = classOf(prop, inherited);
        if (kind === 'object') { walk(prop, [...path, name], cls); continue; }
        if (kind !== 'scalar') continue; // secrets, device-only values, lists, variants, choices: the Settings tab
        const p = [...path, name].join('.');
        const label = localized(prop.title, o.locale) ?? titleCase(name);
        const t = fieldsOfNode(prop, { kind: 'setting', section, path: p, sectionTitle, ...(trial ? { trial: true } : {}) }, label, cls, `${section}.${p}`);
        if (!t) continue;
        const v = reported ? valueAt(reported, pathOf(p)) : undefined;
        if (v !== undefined) t.current = v;
        if (settings && !settings.writable) t.blocked = 'not_writable';
        else if (denied.has(section)) t.blocked = 'section_denied';
        else if (classes && !classes.has(cls)) t.blocked = 'class';
        out.push(t);
      }
    };
    walk(s.schema, [], classOf(s.schema));
  }
  return out;
}

/** The targets whose key, label or section title holds `query` (case and accents of the viewer's typing aside). */
export function searchWriteTargets(targets: readonly WriteTarget[], query: string): WriteTarget[] {
  const q = query.trim().toLocaleLowerCase();
  if (!q) return [...targets];
  return targets.filter((t) => [t.key, t.label, t.sectionTitle ?? ''].some((s) => s.toLocaleLowerCase().includes(q)));
}

/** What the person typed as the value the target takes: a number from a number field, a boolean from a switch, an enum's own value. */
export function writeValueOf(t: WriteTarget, raw: unknown): unknown {
  if (t.widget === 'switch') return raw === true || raw === 'true';
  if (t.widget === 'number') {
    if (typeof raw === 'number') return raw;
    const s = String(raw ?? '').trim().replace(',', '.');
    return s === '' ? undefined : Number(s);
  }
  if (t.widget === 'select') return t.enum?.find((e) => String(e) === String(raw)) ?? raw;
  return typeof raw === 'string' ? raw : raw === undefined || raw === null ? '' : String(raw);
}

/** The form's pre-check of one value against the target's schema node (the device and the host stay the judges). */
export function writeValueIssues(t: WriteTarget, value: unknown): ValueIssue[] {
  if (value === undefined || (typeof value === 'number' && Number.isNaN(value))) return [{ path: '', code: value === undefined ? 'required' : 'type' }];
  return validateValues(t.node, value);
}

/** A setting's section document with the one value changed (the rest as it is: the section is written whole, as the Settings tab does). */
export function sectionWithValue(doc: Record<string, unknown>, path: string, value: unknown): Record<string, unknown> {
  const out = structuredClone(doc);
  const segs = path.split('.');
  let at: Record<string, unknown> = out;
  for (const s of segs.slice(0, -1)) {
    const next = at[s];
    at[s] = next && typeof next === 'object' && !Array.isArray(next) ? { ...(next as Record<string, unknown>) } : {};
    at = at[s] as Record<string, unknown>;
  }
  at[segs[segs.length - 1]!] = value;
  return out;
}
