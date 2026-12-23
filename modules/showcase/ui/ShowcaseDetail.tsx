'use client';
import { useEffect, useRef, useState } from 'react';
import { Widget } from './Widget';
import { CopyButton } from './CopyButton';
import { PropsEditor } from './PropsEditor';
import { ExternalLinksPopover } from './ExternalLinksPopover';
import { useVariantLayout } from './VariantLayoutContext';
import { cn } from '@/libs/utils/cn';
import { isRtlElement } from '@/modules/ui/_shared/dom';
import { buildShowcaseData, type ShowcaseVariant } from '@/modules/showcase/data/showcase.data';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faHouse, faExpand, faCompress } from '@fortawesome/free-solid-svg-icons';

const categoryStyles: Record<string, string> = {
  Atom:     'bg-info-subtle text-info-fg',
  Molecule: 'bg-primary-subtle text-primary',
  Organism: 'bg-success-subtle text-success-fg',
  App:      'bg-warning-subtle text-warning-fg',
  Domain:   'bg-error-subtle text-error-fg',
  Theme:    'bg-secondary text-primary-fg',
  Library:  'bg-surface-sunken text-text-primary',
};

function SourceBlock({ filePath, sourceCode }: { filePath: string; sourceCode: string }) {
  const [open, setOpen] = useState(false);

  return (
    <div className="mt-6 bg-surface-raised border border-border rounded-xl overflow-hidden">
      <div className="widget-drag-handle flex items-center justify-between gap-3 px-4 py-3 border-b border-border bg-surface-overlay">
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-text-disabled text-xs shrink-0 select-none" aria-hidden="true">⠿</span>
          <span className="text-sm font-semibold text-text-primary">Source</span>
          <span className="font-mono text-xs text-text-secondary bg-surface-sunken px-2 py-0.5 rounded truncate">
            {filePath}
          </span>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <CopyButton code={sourceCode} />
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            aria-label={open ? 'Collapse source' : 'Expand source'}
            className={cn(
              'px-2.5 py-1 text-xs rounded-md font-medium transition-colors',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus',
              'bg-surface-overlay text-text-secondary hover:text-text-primary hover:bg-surface-sunken'
            )}
          >
            {open ? 'Collapse' : 'Expand'}
          </button>
        </div>
      </div>
      {open && (
        <div className="bg-surface-sunken overflow-x-auto">
          <pre className="px-5 py-5 text-sm font-mono text-text-primary leading-relaxed">
            <code>{sourceCode}</code>
          </pre>
        </div>
      )}
    </div>
  );
}

const MIN_PREVIEW_PCT = 20;
const MAX_PREVIEW_PCT = 80;
const DEFAULT_PREVIEW_PCT = 40;

function VariantBlock({ variant, index }: { variant: ShowcaseVariant; index: number }) {
  const hasCode = !!variant.code;
  const stack = variant.layout === 'stack';
  const containerRef = useRef<HTMLDivElement>(null);
  const draggingRef = useRef(false);
  const [previewPct, setPreviewPct] = useState(DEFAULT_PREVIEW_PCT);
  const [isWide, setIsWide] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(min-width: 640px)');
    const update = () => setIsWide(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);

  useEffect(() => {
    if (!isFullscreen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsFullscreen(false);
    };
    document.addEventListener('keydown', onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [isFullscreen]);

  const canResize = hasCode && !stack && isWide && !isFullscreen;
  const showCodePane = hasCode && !isFullscreen;

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!canResize) return;
    e.preventDefault();
    draggingRef.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current || !containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    // the preview is the start pane: measured from the right edge right to left
    const fromStart = isRtlElement(containerRef.current) ? rect.right - e.clientX : e.clientX - rect.left;
    const pct = (fromStart / rect.width) * 100;
    setPreviewPct(Math.min(MAX_PREVIEW_PCT, Math.max(MIN_PREVIEW_PCT, pct)));
  };
  const onPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return;
    draggingRef.current = false;
    try { e.currentTarget.releasePointerCapture(e.pointerId); } catch {}
  };
  const onKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (!canResize) return;
    // the divider moves the way the arrow points: right to left, ArrowLeft widens the preview (the start pane)
    const rtl = isRtlElement(e.currentTarget);
    const shrink = rtl ? 'ArrowRight' : 'ArrowLeft';
    const grow = rtl ? 'ArrowLeft' : 'ArrowRight';
    if (e.key === shrink) {
      e.preventDefault();
      setPreviewPct((v) => Math.max(MIN_PREVIEW_PCT, v - 2));
    } else if (e.key === grow) {
      e.preventDefault();
      setPreviewPct((v) => Math.min(MAX_PREVIEW_PCT, v + 2));
    } else if (e.key === 'Home') {
      e.preventDefault();
      setPreviewPct(MIN_PREVIEW_PCT);
    } else if (e.key === 'End') {
      e.preventDefault();
      setPreviewPct(MAX_PREVIEW_PCT);
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      setPreviewPct(DEFAULT_PREVIEW_PCT);
    }
  };

  const fullscreenBtn = (
    <button
      type="button"
      onClick={() => setIsFullscreen((v) => !v)}
      aria-pressed={isFullscreen}
      aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
      title={isFullscreen ? 'Exit fullscreen (Esc)' : 'Enter fullscreen'}
      className={cn(
        'px-2.5 py-1 text-xs rounded-md font-medium transition-colors inline-flex items-center justify-center',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus',
        'bg-surface-overlay text-text-secondary hover:text-text-primary hover:bg-surface-sunken'
      )}
    >
      <FontAwesomeIcon icon={isFullscreen ? faCompress : faExpand} aria-hidden="true" />
    </button>
  );

  return (
    <div
      data-variant-index={index}
      className={cn(
        'bg-surface-raised border border-border rounded-xl overflow-hidden',
        isFullscreen && 'fixed inset-0 z-50 rounded-none border-0 flex flex-col'
      )}
    >
      <Widget
        title={variant.title}
        className={isFullscreen ? 'h-full' : undefined}
        headerRight={
          <>
            {hasCode && <CopyButton code={variant.code!} />}
            {fullscreenBtn}
          </>
        }
      >
        <div
          ref={containerRef}
          className={cn(
            'flex',
            stack ? 'flex-col' : 'flex-col sm:flex-row',
            isFullscreen && 'h-full min-h-0'
          )}
        >
          <div
            className={cn(
              'flex flex-col',
              showCodePane && !stack && 'border-b border-border sm:border-b-0',
              !showCodePane && 'w-full',
              isFullscreen && 'flex-1 min-h-0'
            )}
            style={canResize ? { width: `${previewPct}%` } : undefined}
          >
            <div className="px-3 py-1.5 border-b border-border bg-surface-overlay">
              <span className="text-xs font-medium text-text-secondary uppercase tracking-wider">Preview</span>
            </div>
            <div
              className={cn(
                'flex items-start justify-center px-6 py-8',
                stack ? 'min-h-40' : 'flex-1 min-h-28',
                isFullscreen && 'flex-1 min-h-0',
                variant.previewClassName
              )}
              style={{
                backgroundImage: 'radial-gradient(circle, var(--border) 1px, transparent 1px)',
                backgroundSize: '16px 16px',
              }}
            >
              <div
                className={cn(
                  'w-full',
                  !stack && 'flex flex-wrap gap-2 items-center justify-center',
                  variant.previewInnerClassName
                )}
              >
                {variant.preview}
              </div>
            </div>
          </div>

          {showCodePane && !stack && (
            <div
              role="separator"
              aria-orientation="vertical"
              aria-label="Resize preview and code panes"
              aria-valuemin={MIN_PREVIEW_PCT}
              aria-valuemax={MAX_PREVIEW_PCT}
              aria-valuenow={Math.round(previewPct)}
              tabIndex={0}
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerUp}
              onPointerCancel={onPointerUp}
              onKeyDown={onKeyDown}
              onDoubleClick={() => setPreviewPct(DEFAULT_PREVIEW_PCT)}
              title="Drag to resize · Double-click to reset"
              className={cn(
                'hidden sm:flex relative shrink-0 w-1.5 group',
                'cursor-col-resize touch-none select-none',
                'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus'
              )}
            >
              <span
                aria-hidden="true"
                className="absolute inset-y-0 left-1/2 -translate-x-1/2 w-px bg-border group-hover:bg-border-focus group-active:bg-border-focus transition-colors"
              />
              <span
                aria-hidden="true"
                className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 h-8 w-1 rounded-full bg-border-strong opacity-0 group-hover:opacity-100 group-active:opacity-100 transition-opacity"
              />
            </div>
          )}

          {showCodePane && (
            <div
              className={cn(
                'flex flex-col bg-surface-sunken overflow-x-auto',
                !stack && 'flex-1 min-w-0'
              )}
            >
              <div className="px-3 py-1.5 border-b border-border bg-surface-overlay">
                <span className="text-xs font-medium text-text-secondary uppercase tracking-wider">Code</span>
              </div>
              <pre className="flex-1 px-4 py-5 text-sm font-mono text-text-primary leading-relaxed whitespace-pre-wrap">
                <code>{variant.code}</code>
              </pre>
            </div>
          )}
        </div>
      </Widget>
    </div>
  );
}

export function ShowcaseDetail({ slug }: { slug: string }) {
  const data = buildShowcaseData();
  const dataMap = Object.fromEntries(data.map((c) => [c.id, c]));
  const selected = dataMap[slug];
  const { variantLayout } = useVariantLayout();

  if (!selected) {
    return (
      <div className="flex flex-col items-center justify-center py-24 text-center">
        <FontAwesomeIcon icon={faHouse} className="text-4xl text-text-disabled mb-4" aria-hidden="true" />
        <h2 className="text-xl font-semibold text-text-primary mb-1">Showcase coming soon</h2>
        <p className="text-sm text-text-secondary">No preview has been added for this component yet.</p>
      </div>
    );
  }

  return (
    <>
      <div className="mb-2">
        <div className="flex flex-wrap items-center gap-3 mb-1">
          <h2 className="text-2xl font-bold text-text-primary leading-tight">
            {selected.title}
          </h2>
          <span
            className={cn(
              'inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium',
              categoryStyles[selected.category]
            )}
          >
            {selected.category}
          </span>
          {selected.external && (
            <ExternalLinksPopover external={selected.external} title={selected.title} />
          )}
        </div>
        <p className="text-sm text-text-secondary max-w-2xl">{selected.description}</p>
      </div>

      {selected.playground && (
        <PropsEditor key={selected.id} {...selected.playground} />
      )}

      <div
        data-variant-layout={variantLayout}
        className={cn(
          'grid gap-4',
          variantLayout === 'grid'
            ? 'grid-cols-1 xl:grid-cols-2'
            : 'grid-cols-1'
        )}
      >
        {selected.variants.map((variant: ShowcaseVariant, index: number) => (
          <div
            key={variant.title}
            className={variantLayout === 'grid' && variant.layout === 'stack' ? 'xl:col-span-2' : ''}
          >
            <VariantBlock
              index={index}
              variant={variantLayout === 'side' || variantLayout === 'stack'
                ? { ...variant, layout: variantLayout }
                : variant}
            />
          </div>
        ))}
      </div>

      <SourceBlock filePath={selected.filePath} sourceCode={selected.sourceCode} />
    </>
  );
}
