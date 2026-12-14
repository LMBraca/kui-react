import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import type { SettingClass, SettingsSchemaNode } from '../types/settings';
import { SETTINGS_MESSAGES } from './messages';
import { issueMessages, SettingsForm } from './SettingsForm';
import { checksOf, formModelOf, issueField, ISSUE_MESSAGE_CODES, type DeviceIssue, type FormField, type FormModel, type IssueField } from './settings-form-model';
import type { ValueIssue } from './settings-schema';

/**
 * The settings-form contract fixtures (next-boilerplate `docs/reference/iot-protocol/contracts/settings-form.fixtures.json`, phase 88
 * MQ11.14, D88-44), copied beside this file. The copy is pinned by its SHA-256, so a change of the contract shows up here; take the new file
 * from next-boilerplate and update the pin. Every fixture is replayed against the form model and against `SettingsForm` itself.
 */
const FILE = join(__dirname, 'contracts', 'settings-form.fixtures.json');
const PINNED = '40cc1ba1cb1f884faba41ab1229c1e0def2dc4711d66ddcde3b55915246ed4ca';

interface Fixture {
  name: string;
  locale: string;
  classes: SettingClass[] | null;
  manifest: { sections: Record<string, { title: Record<string, string>; schema: SettingsSchemaNode }> };
  model: FormModel;
  checks: Array<{ section: string; values: Record<string, unknown>; issues: ValueIssue[] }>;
  issues: Array<{ device: DeviceIssue; field: IssueField }>;
}
const raw = readFileSync(FILE);
const doc = JSON.parse(raw.toString('utf8')) as { contractVersion: number; fixtures: Fixture[] };

describe('settings-form contract fixtures (NB phase 88 MQ11.14)', () => {
  it('is the pinned copy of contract 13 or later', () => {
    expect(createHash('sha256').update(raw).digest('hex')).toBe(PINNED);
    expect(doc.contractVersion).toBeGreaterThanOrEqual(13);
    expect(doc.fixtures.length).toBeGreaterThanOrEqual(3);
  });

  for (const f of doc.fixtures) {
    describe(f.name, () => {
      it('the form model is the fixture\'s', () => {
        expect(formModelOf(f.manifest, { locale: f.locale, classes: f.classes })).toEqual(f.model);
      });

      it('the pre-checks find exactly the fixture\'s issues', () => {
        for (const c of f.checks) expect(checksOf(f.manifest.sections[c.section].schema, c.values), `${c.section} ${JSON.stringify(c.values)}`).toEqual(c.issues);
      });

      it('a device issue maps to the fixture\'s field and message key, and the kit has words for every key it names', () => {
        const words = SETTINGS_MESSAGES.issues as Record<string, string>;
        for (const i of f.issues) {
          expect(issueField(i.device), JSON.stringify(i.device)).toEqual(i.field);
          expect(words[i.field.messageKey.replace(/^issues\./, '')], i.field.messageKey).toBeTypeOf('string');
          // the form's own message for it: the field's label, and the bound when the message names one
          const section = f.manifest.sections[i.field.section!];
          const text = issueMessages(SETTINGS_MESSAGES, i.field.section!, section.schema, [{ path: i.field.path, code: i.device.code, limit: i.field.limit }], 'en').lines[0];
          if (i.field.messageKey === 'issues.other') expect(text).toContain(i.device.code);
          if (i.field.limit !== undefined) expect(text).toContain(String(i.field.limit));
        }
      });

      it('SettingsForm draws every section as the model says: labels, groups, kinds, read-only values, secrets and locks', () => {
        const classes = f.classes ? new Set(f.classes) : null;
        for (const s of f.model.sections) {
          const { container } = render(
            <SettingsForm section={s.section} schema={f.manifest.sections[s.section].schema} values={{}} onChange={() => {}} classes={classes} locale={f.locale} />,
          );
          const form = within(container);
          for (const field of s.fields) drawn(container, form, field);
          cleanup();
        }
      });
    });
  }

  it('the kit has words for every issue code the model maps', () => {
    for (const code of ISSUE_MESSAGE_CODES) expect((SETTINGS_MESSAGES.issues as Record<string, string>)[code], code).toBeTypeOf('string');
  });
});

function drawn(container: HTMLElement, form: ReturnType<typeof within>, field: FormField): void {
  const where = `${field.path} (${field.widget})`;
  // a variant is drawn as its kind picker (the kinds' labels) and the chosen kind's fields; the other widgets show their label
  if (field.widget !== 'variant') expect(form.getAllByText(field.label, { exact: false }).length, where).toBeGreaterThan(0);
  switch (field.widget) {
    case 'group': {
      const group = container.querySelector(`[data-group="${field.path}"]`) as HTMLElement | null;
      expect(group, where).not.toBeNull();
      for (const sub of field.fields ?? []) drawn(group!, within(group!), sub);
      break;
    }
    case 'variant': {
      const variant = container.querySelector(`[data-variant="${field.path}"]`) as HTMLElement | null;
      expect(variant, where).not.toBeNull();
      const options = [...variant!.querySelectorAll('select option')].map((o) => o.textContent);
      expect(options, where).toEqual(field.variants!.map((v) => v.label));
      // the first kind is drawn until another is picked
      for (const sub of field.variants![0].fields) drawn(variant!, within(variant!), sub);
      break;
    }
    case 'readonly': {
      const fixed = [...container.querySelectorAll('[data-fixed]')].find((n) => n.textContent?.includes(field.label));
      expect(fixed, where).toBeDefined();
      break;
    }
    case 'secret': {
      const secret = [...container.querySelectorAll('[data-secret]')].find((n) => n.textContent?.includes(field.label));
      expect(secret, where).toBeDefined();
      break;
    }
    case 'number':
    case 'text':
    case 'select':
    case 'switch': {
      const control = screen.getByLabelText(field.label, { exact: false, selector: 'input, select, textarea, button' });
      if (field.widget === 'number') expect(control, where).toHaveAttribute('type', 'number');
      if (field.widget === 'select') expect(control.tagName === 'SELECT' || control.getAttribute('role') === 'combobox', where).toBe(true);
      if (field.locked) expect(control, where).toBeDisabled();
      else expect(control, where).not.toBeDisabled();
      break;
    }
    default:
      break;
  }
}
