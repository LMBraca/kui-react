import type { SettingClass, SettingsSchemaNode } from '../types/settings';
import { annotationsOf, classOf, discriminatorOf, localized, nodeKind, schemaKey, titleCase, validateValues, type Path, type ValueIssue } from './settings-schema';

/**
 * The settings form model: what a manifest-driven settings form draws for a device's manifest 2 (next-boilerplate protocol 15 §3), as data.
 * `SettingsForm` draws exactly this (its controls are chosen by the same `nodeKind` and the same scalar rules); the router's panel form
 * (roltek-ui-core `kui-settings-form`, NB phase 88 MQ11.13) draws it too. Both are tested against one fixture set, the contract file
 * `settings-form.fixtures.json` of next-boilerplate (`docs/reference/iot-protocol/contracts/`, phase 88 MQ11.14, D88-44), copied here
 * beside this file with a SHA-256 pin.
 *
 * The model holds the manifest's own words only: a label is the property's `title` in the viewer's language, else its name in words. A
 * renderer may say a known section's settings in its own words (the kit's presets for the firewall, Wi-Fi and LTE do); the fixtures use
 * sections with no preset. The forms only pre-check a value (`checksOf`): the device stays the judge (`setValue` issues, 15 §4.4), and
 * `issueField` says which field and which message a device's issue belongs to.
 */

export type FormWidget =
  | 'text' | 'number' | 'switch' | 'select' | 'json'
  | 'secret' | 'readonly' | 'choice' | 'checkboxes' | 'list' | 'group' | 'variant' | 'table';

export interface FormField {
  /** The value path inside its section, without list indexes (`endpoint.host`, `ssids.ssid`). */
  path: string;
  label: string;
  widget: FormWidget;
  /** The class the viewer needs to change it (inherited from the nearest annotated ancestor; a section's default is `admin`). */
  class: SettingClass;
  required?: true;
  /** `remote: false`: shown as the device reports it, never written from the platform or the panel's cloud path. */
  readOnly?: true;
  /** The viewer's classes do not include `class`: shown, not editable. */
  locked?: true;
  /** `sensitive`: never read back, only set or replaced. */
  writeOnly?: true;
  type?: string;
  unit?: string;
  enum?: unknown[];
  minimum?: number;
  maximum?: number;
  minLength?: number;
  maxLength?: number;
  pattern?: string;
  format?: string;
  minItems?: number;
  maxItems?: number;
  default?: unknown;
  /** `choice`: the fixed values offered, and the branch for a value of one's own (`custom`). */
  choices?: unknown[];
  custom?: { type?: string; minimum?: number; maximum?: number; maxLength?: number };
  /** `group`: its settings; `table`: the settings of one row. */
  fields?: FormField[];
  /** `variant`: the property that tells the kinds apart, and each kind's settings. */
  discriminator?: string;
  variants?: Array<{ value: unknown; label: string; fields: FormField[] }>;
}

export interface FormSection {
  section: string;
  title: string;
  class: SettingClass;
  /** `connectivity`: a change is the device's own trial, kept only when confirmed (15 §4.5). */
  trial: boolean;
  confirmS?: number;
  restarts?: string;
  fields: FormField[];
}

export interface FormModel { sections: FormSection[] }

export interface FormModelOptions {
  locale?: string;
  /** The classes the viewer may change; absent or null: all of them. */
  classes?: readonly SettingClass[] | null;
}

interface ManifestLike { sections: Record<string, { title?: string | Record<string, string> | null; schema: SettingsSchemaNode }> }

const BOUNDS = ['minimum', 'maximum', 'minLength', 'maxLength', 'pattern', 'format', 'minItems', 'maxItems'] as const;

/** A plain setting's control, as `SettingsForm`'s scalar run draws it (without a preset's own choices). */
export function scalarWidgetOf(node: SettingsSchemaNode): FormWidget {
  if (Array.isArray(node.enum)) return 'select';
  if (node.type === 'boolean') return 'switch';
  if (node.type === 'integer' || node.type === 'number') return 'number';
  if (node.type === 'string') return 'text';
  return 'json';
}

/** The control of one setting: `nodeKind`, then the scalar rules; a scalar list with up to 24 choices is checkboxes. */
export function widgetOf(node: SettingsSchemaNode): FormWidget {
  switch (nodeKind(node)) {
    case 'secret': return 'secret';
    case 'fixed': return 'readonly';
    case 'choice': return 'choice';
    case 'scalar-list': return Array.isArray(node.items?.enum) && node.items!.enum!.length <= 24 ? 'checkboxes' : 'list';
    case 'object': return 'group';
    case 'variant': return 'variant';
    case 'object-list': return 'table';
    case 'scalar': return scalarWidgetOf(node);
    default: return 'json';
  }
}

function fieldsOf(node: SettingsSchemaNode, path: Path, inherited: SettingClass, o: FormModelOptions): FormField[] {
  const required = new Set(node.required ?? []);
  const out: FormField[] = [];
  for (const [name, prop] of Object.entries(node.properties ?? {})) {
    if (prop.const !== undefined) continue;
    out.push(fieldOf(name, prop, [...path, name], required.has(name), inherited, o));
  }
  return out;
}

function fieldOf(name: string, node: SettingsSchemaNode, path: Path, required: boolean, inherited: SettingClass, o: FormModelOptions): FormField {
  const a = annotationsOf(node);
  const cls = classOf(node, inherited);
  const widget = widgetOf(node);
  const f: FormField = { path: schemaKey(path), label: localized(node.title, o.locale) ?? titleCase(name), widget, class: cls };
  if (required) f.required = true;
  if (widget === 'readonly') f.readOnly = true;
  if (o.classes && !o.classes.includes(cls)) f.locked = true;
  if (widget === 'secret') f.writeOnly = true;
  if (node.type) f.type = node.type;
  if (typeof a.unit === 'string') f.unit = a.unit;
  if (Array.isArray(node.enum)) f.enum = [...node.enum];
  for (const b of BOUNDS) if (node[b] !== undefined) (f as unknown as Record<string, unknown>)[b] = node[b];
  if (node.default !== undefined && widget !== 'secret') f.default = structuredClone(node.default);
  if (widget === 'choice') {
    f.choices = (node.oneOf ?? []).filter((b) => b.const !== undefined).map((b) => b.const);
    const free = (node.oneOf ?? []).find((b) => b.const === undefined && !b.enum);
    if (free) {
      f.custom = {};
      if (free.type) f.custom.type = free.type;
      for (const b of ['minimum', 'maximum', 'maxLength'] as const) if (free[b] !== undefined) f.custom[b] = free[b] as number;
    }
  }
  if (widget === 'checkboxes' || widget === 'list') {
    if (Array.isArray(node.items?.enum)) f.enum = [...node.items!.enum!];
    if (node.items?.type) f.type = `${node.items.type}[]`;
  }
  if (widget === 'group') f.fields = fieldsOf(node, path, cls, o);
  if (widget === 'table' && node.items) f.fields = fieldsOf(node.items, path, classOf(node.items, cls), o);
  if (widget === 'variant') {
    const d = discriminatorOf(node);
    if (d) f.discriminator = d;
    f.variants = (node.oneOf ?? []).map((b) => {
      const value = d ? b.properties?.[d]?.const : undefined;
      return { value, label: localized(b.title, o.locale) ?? String(value ?? ''), fields: fieldsOf(b, path, classOf(b, cls), o) };
    });
  }
  return f;
}

/** The form model of a manifest: its sections in manifest order, each with its settings in schema order. */
export function formModelOf(manifest: ManifestLike, o: FormModelOptions = {}): FormModel {
  return {
    sections: Object.entries(manifest.sections).map(([section, s]) => {
      const a = annotationsOf(s.schema);
      const cls = classOf(s.schema);
      const out: FormSection = { section, title: localized(s.title ?? undefined, o.locale) ?? titleCase(section), class: cls, trial: a.connectivity === true, fields: fieldsOf(s.schema, [], cls, o) };
      if (typeof a.confirmS === 'number') out.confirmS = a.confirmS;
      if (typeof a.restarts === 'string') out.restarts = a.restarts;
      return out;
    }),
  };
}

/** The pre-check of a section's values (the same `validateValues` the form runs before it asks the device). */
export const checksOf = (schema: SettingsSchemaNode, values: unknown): ValueIssue[] => validateValues(schema, values);

/** A device's issue on `setValue` (15 §4.4): `{key: "<section>.<path>", code, min?, max?}`. */
export interface DeviceIssue { key?: string; code: string; min?: number; max?: number; message?: string }

/** Where a device's issue is shown: its section, the value path, the kit's message key and the bound the message names. */
export interface IssueField { section: string | null; path: string; messageKey: string; code: string; limit?: number }

/** The codes the kit has its own words for (`SettingsMessages.issues`); any other code is shown as it is (`issues.other`). */
export const ISSUE_MESSAGE_CODES = [
  'required', 'type', 'enum', 'const', 'minimum', 'maximum', 'minLength', 'maxLength', 'pattern', 'format', 'maxItems', 'minItems', 'unknown',
  'rule', 'bad_value', 'remote_forbidden', 'secret_in_clear', 'secret_unavailable',
] as const;

/** A device's word for a bound the kit already says in its own words. */
const DEVICE_ALIASES: Record<string, { code: string; bound: 'min' | 'max' }> = {
  too_long: { code: 'maxLength', bound: 'max' },
  too_short: { code: 'minLength', bound: 'min' },
  too_large: { code: 'maximum', bound: 'max' },
  too_small: { code: 'minimum', bound: 'min' },
};

/**
 * The field and message of a device's issue: the key's first segment is the section, the rest the value path (an object member, a list
 * index); `rule` (a group's cross-field rule, given on each key of the rule) and `bad_value` have their own messages; a device's words for
 * a bound map to the kit's (`too_long` → `maxLength` with `max`); any other code gets `issues.other`, which shows the code.
 */
/** The kit's code for a device's issue code (`too_long` → `maxLength`); any other code as it is. */
export const kitIssueCode = (code: string): string => DEVICE_ALIASES[code]?.code ?? code;

export function issueField(issue: DeviceIssue): IssueField {
  const key = typeof issue.key === 'string' ? issue.key : '';
  const dot = key.indexOf('.');
  const section = dot > 0 ? key.slice(0, dot) : key || null;
  const path = dot > 0 ? key.slice(dot + 1) : '';
  const alias = DEVICE_ALIASES[issue.code];
  const code = alias?.code ?? issue.code;
  const known = (ISSUE_MESSAGE_CODES as readonly string[]).includes(code);
  const out: IssueField = { section, path, messageKey: `issues.${known ? code : 'other'}`, code: issue.code };
  const limit = alias ? issue[alias.bound] : code === 'maximum' || code === 'maxLength' || code === 'maxItems' ? issue.max : code === 'minimum' || code === 'minLength' || code === 'minItems' ? issue.min : undefined;
  if (typeof limit === 'number') out.limit = limit;
  return out;
}
