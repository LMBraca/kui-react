'use client';
import { useState } from 'react';
import { CurveEditor, type CurvePoint } from '@/modules/ui/Chart';
import type { ShowcaseComponent } from '../showcase.types';

/** A mock slow write: resolves after 700 ms. */
const slow = () => new Promise<void>((resolve) => setTimeout(resolve, 700));

const RESPONSE: CurvePoint[] = [
  { x: 30, y: 25 },
  { x: 50, y: 40 },
  { x: 65, y: 60 },
  { x: 80, y: 85 },
];

function FreeDemo() {
  const [v, setV] = useState(RESPONSE);
  return (
    <div className="w-full max-w-xl">
      <CurveEditor
        title="Response curve"
        value={v}
        onCommit={async (next) => { await slow(); setV(next); }}
        xDomain={[20, 100]}
        yDomain={[20, 100]}
        minPoints={2}
        maxPoints={8}
        monotonic
        marker={{ x: 57, label: 'Now 57' }}
        verticalLines={[{ x: 40, label: 'low' }, { x: 70, label: 'high' }]}
        xLabel="Input"
        yLabel="Output"
        xFormat={(n) => `${n}°`}
        yFormat={(n) => `${n}%`}
      />
    </div>
  );
}

/** A device that takes exactly four points and reports a curve that differs (drawn dashed). */
function FixedDemo() {
  const [v, setV] = useState(RESPONSE);
  return (
    <div className="w-full max-w-xl">
      <CurveEditor
        title="Fixed four points, stepped"
        value={v}
        reported={[{ x: 30, y: 25 }, { x: 50, y: 35 }, { x: 65, y: 60 }, { x: 80, y: 85 }]}
        onCommit={async (next) => { await slow(); setV(next); }}
        xDomain={[20, 100]}
        yDomain={[20, 100]}
        minPoints={4}
        maxPoints={4}
        monotonic
        interpolation="step"
        timeoutMs={2500}
        xFormat={(n) => `${n}°`}
        yFormat={(n) => `${n}%`}
      />
    </div>
  );
}

export function buildCurveEditorData(): ShowcaseComponent[] {
  return [
    {
      id: 'curve-editor',
      title: 'CurveEditor',
      category: 'Molecule',
      abbr: 'Cw',
      since: '2026-12',
      status: 'beta',
      description:
        'An editable curve of points over two numeric axes, in the ControlTile frame. Drag a point, move it with the keys, or type its numbers in the paired list, which is the single-pointer way WCAG 2.2 SC 2.5.7 asks for. A drag writes once on release; keys write once when idle or when focus leaves; Escape cancels. Points keep their order, stay `minXGap` apart and, with `monotonic`, never fall as x rises. A read-back that differs is drawn dashed with a legend. With `onChange` in place of `onCommit` it is a draft editor: each gesture goes to the host, nothing is written, and the frame shows no Sending or Done, so the host can send the whole curve with its own Apply. `requiredMarkers` draws fixed minimums as hollow markers. A key or drag move held by a limit calls `onClamp` with what held it (the domain, a neighbour or the least gap), so the host can say where it stopped and why; a held drag also draws a tick at that edge. All text comes from `messages` and every number from `xFormat` / `yFormat`. SVG; part of the Chart library (`@/modules/ui/Chart`), logic in `curve-logic.ts`.',
      filePath: 'modules/ui/Chart/CurveEditor.tsx',
      relatedTo: ['chart', 'control-tile', 'range-slider'],
      composes: ['control-tile', 'chart', 'use-async-control'],
      designTokens: ['--primary', '--text-primary', '--text-secondary', '--border-focus', '--surface-raised', '--warning'],
      whenToUse: 'A setting that is a curve the user shapes: points over a numeric input and output, written to something slow.',
      whenNotToUse: 'One number (ControlSlider) or a range (RangeSlider). A chart that is only read (LineChart).',
      a11y: {
        wcagLevel: 'AA',
        ariaPatterns: ['slider', 'group', 'table', 'status'],
        keyboardInteractions: [
          { keys: 'Tab / Shift+Tab', action: 'Next or previous point, then the number list' },
          { keys: 'Left / Right', action: 'x by one step, held between the neighbours' },
          { keys: 'Up / Down', action: 'y by one step, held in the domain (and between the neighbours when monotonic)' },
          { keys: 'Shift+arrow', action: 'Five steps' },
          { keys: 'PageUp / PageDown', action: 'y by ten steps' },
          { keys: 'Home / End', action: 'Lowest or highest y allowed for this point' },
          { keys: 'Delete / Backspace', action: 'Remove the point while above minPoints; focus moves to a neighbour' },
          { keys: 'Insert', action: 'Add a point in the widest gap and focus it' },
          { keys: 'Escape', action: 'Cancel the gesture and return to the last written curve' },
        ],
        notes: 'Each point is role="slider" with aria-valuenow as its x, its neighbours as the bounds, and aria-valuetext naming both values and its position; ARIA sliders are one-dimensional, so the number list is the fallback. Point targets are 24 px. Read-only keeps points focusable and readable, and shows the reason as text. A clamped move says nothing by itself: `onClamp` hands it to the host, which announces it in its own words. Honours prefers-reduced-motion and forced colours.',
      },
      sourceCode: `'use client';
import { CurveEditor } from '@/modules/ui/Chart';

<CurveEditor
  title="Response curve"
  value={points}
  onCommit={async (next) => { await api.setCurve(next); }}
  xDomain={[20, 100]} yDomain={[20, 100]}
  minPoints={2} maxPoints={8} monotonic
  marker={{ x: reading, label: \`Now \${reading}\` }}
  verticalLines={[{ x: 40, label: 'low' }, { x: 70, label: 'high' }]}
  xFormat={(n) => \`\${n}°\`} yFormat={(n) => \`\${n}%\`}
/>`,
      variants: [
        {
          title: 'Add, move and remove, with a live marker and limit lines',
          layout: 'stack' as const,
          preview: <FreeDemo />,
          code: `<CurveEditor title="Response curve" value={points} onCommit={write} xDomain={[20, 100]} yDomain={[20, 100]}
  minPoints={2} maxPoints={8} monotonic marker={{ x: 57, label: 'Now 57' }}
  verticalLines={[{ x: 40, label: 'low' }, { x: 70, label: 'high' }]} xLabel="Input" yLabel="Output" />`,
        },
        {
          title: 'A fixed count, stepped, with a read-back that differs',
          layout: 'stack' as const,
          preview: <FixedDemo />,
          code: `<CurveEditor title="Fixed four points, stepped" value={points} reported={readBack} onCommit={write}
  xDomain={[20, 100]} yDomain={[20, 100]} minPoints={4} maxPoints={4} monotonic interpolation="step" />`,
        },
      ],
    },
  ];
}
