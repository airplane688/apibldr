import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowUpRight,
  ChevronRight,
  Focus,
  Minus,
  Network,
  Plus,
  Search,
  Layers,
  Radio,
  Route,
  Braces,
  Box,
} from 'lucide-react';
import { isObject, text, type ApiDocument } from '../domain/document';
import {
  graphChildren,
  graphNode,
  graphReference,
  type GraphNode,
  type GraphTarget,
} from '../domain/graph';
import { cn } from '../lib/utils';
import { Disclosure, Hint, Notice } from './form';
import { Button } from './ui/button';
import { Input } from './ui/input';

const pageSize = 6;
const nodeWidth = 240;
const nodeHeight = 112;
const columnStep = 312;
const rowStep = 132;
const inset = 32;
const nodeIcon = (kind: string) =>
  kind === 'API'
    ? Network
    : kind === 'Path'
      ? Route
      : kind === 'Channel'
        ? Radio
        : kind === 'Schema' || kind === 'Property'
          ? Braces
          : kind === 'Operation'
            ? Layers
            : Box;
export default function ApiGraph({
  document,
  dirty,
  onOpen,
  onSource,
}: {
  document: ApiDocument;
  dirty: boolean;
  onOpen: (target: GraphTarget) => void;
  onSource: () => void;
}) {
  const [trail, setTrail] = useState(['#']);
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(0);
  const [zoom, setZoom] = useState(1);
  const levelState = useRef(
    new Map<
      string,
      { query: string; page: number; left: number; top: number; zoom: number }
    >(),
  );
  const pendingPan = useRef<{ restore?: { left: number; top: number } } | null>(
    null,
  );
  const viewport = useRef<HTMLDivElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const selectedNode = useRef<HTMLButtonElement>(null);
  const drag = useRef<{
    x: number;
    y: number;
    left: number;
    top: number;
  } | null>(null);
  const crumbs = trail
    .map((id) => graphNode(document, id))
    .filter((node): node is GraphNode => Boolean(node));
  const current = crumbs.at(-1) ?? graphNode(document)!;
  const connections = useMemo(
    () => graphChildren(document, current),
    [document, current.id],
  );
  const filtered = connections.filter((node) =>
    `${node.label} ${node.kind} ${node.summary}`
      .toLowerCase()
      .includes(query.trim().toLowerCase()),
  );
  const activePage = Math.min(
    page,
    Math.max(0, Math.ceil(filtered.length / pageSize) - 1),
  );
  const visible = filtered.slice(
    activePage * pageSize,
    (activePage + 1) * pageSize,
  );
  const height = Math.max(420, visible.length * rowStep + inset * 2);
  const width = columnStep * crumbs.length + nodeWidth + inset * 2;
  // Keep the route in the first visible screen even when its connections scroll.
  const parentY = 210 - nodeHeight / 2;
  const currentX = inset + (crumbs.length - 1) * columnStep;
  const childX = inset + crumbs.length * columnStep;
  const nodes = [
    ...crumbs.map((node, index) => ({
      node,
      x: inset + index * columnStep,
      y: parentY,
      context: true,
      selected: node.id === current.id,
    })),
    ...visible
      .filter((node) => !crumbs.some((crumb) => crumb.id === node.id))
      .map((node) => ({
        node,
        x: childX,
        y: inset + visible.indexOf(node) * rowStep,
        context: false,
        selected: false,
      })),
  ];
  const reducedMotion = () =>
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  useLayoutEffect(() => {
    const pending = pendingPan.current;
    const canvas = viewport.current;
    if (!pending || !canvas) return;
    pendingPan.current = null;
    const position = pending.restore ?? {
      left: Math.max(
        0,
        (childX + nodeWidth + inset) * zoom - canvas.clientWidth,
      ),
      top: Math.max(
        0,
        (parentY + nodeHeight / 2) * zoom - canvas.clientHeight / 2,
      ),
    };
    if (canvas.scrollTo)
      canvas.scrollTo({
        ...position,
        behavior: reducedMotion() ? 'instant' : 'smooth',
      });
    requestAnimationFrame(() =>
      selectedNode.current?.focus({ preventScroll: true }),
    );
  }, [current.id, childX, parentY, zoom]);
  const reference = graphReference(document, current);
  const value = isObject(current.value) ? current.value : {};
  const preview = useMemo(
    () => JSON.stringify(current.value, null, 2) ?? '',
    [document, current.id],
  );
  function visit(node: GraphNode) {
    if (node.id === current.id) {
      heading.current?.focus({ preventScroll: true });
      return;
    }
    levelState.current.set(current.id, {
      query,
      page: activePage,
      left: viewport.current?.scrollLeft ?? 0,
      top: viewport.current?.scrollTop ?? 0,
      zoom,
    });
    const existing = crumbs.findIndex((item) => item.id === node.id);
    const saved = levelState.current.get(node.id);
    // Keep the whole route visible while it fits at a readable scale.
    // Longer routes pan instead of shrinking labels indefinitely.
    const nextDepth = existing >= 0 ? existing + 1 : crumbs.length + 1;
    const nextWidth = columnStep * nextDepth + nodeWidth + inset * 2;
    const available = viewport.current?.clientWidth ?? 0;
    const fittingZoom = (available - 24) / nextWidth;
    if (saved) setZoom(saved.zoom);
    else if (available > 0 && fittingZoom >= 0.75 && fittingZoom < zoom)
      setZoom(fittingZoom);
    pendingPan.current =
      existing >= 0 && saved
        ? { restore: { left: saved.left, top: saved.top } }
        : {};
    setTrail(
      existing >= 0
        ? crumbs.slice(0, existing + 1).map((item) => item.id)
        : [...crumbs.map((item) => item.id), node.id],
    );
    setQuery(saved?.query ?? '');
    setPage(saved?.page ?? 0);
  }
  function fit() {
    if (viewport.current) {
      setZoom(
        Math.max(
          0.5,
          Math.min(
            1,
            (viewport.current.clientWidth - 24) / width,
            (viewport.current.clientHeight - 24) / height,
          ),
        ),
      );
      viewport.current.scrollTo?.({
        top: 0,
        left: 0,
        behavior: reducedMotion() ? 'instant' : 'smooth',
      });
    }
  }
  const reduced = 'motion-reduce:animate-none motion-reduce:transition-none';
  return (
    <section
      id="graph-editor"
      tabIndex={-1}
      className="flex min-h-0 min-w-0 flex-1 flex-col outline-none lg:flex-row"
      aria-label="API graph"
    >
      <h2 className="sr-only">Graph</h2>
      <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-3 p-4 md:p-6">
        {dirty && (
          <Notice tone="warning">
            This graph shows the last applied definition.
            <Button
              variant="link"
              size="sm"
              className="h-auto px-0"
              onClick={onSource}
            >
              Review unapplied source
            </Button>
          </Notice>
        )}
        <div className="flex flex-wrap items-center gap-2">
          <nav
            className="flex min-w-0 flex-1 flex-wrap items-center gap-0.5"
            aria-label="Graph location"
          >
            {crumbs.map((node, index) => (
              <span
                key={`${node.id}-${index}`}
                className="inline-flex min-w-0 items-center"
              >
                {index > 0 && (
                  <ChevronRight
                    className="size-3.5 text-muted-foreground"
                    aria-hidden="true"
                  />
                )}
                <Button
                  variant="ghost"
                  size="xs"
                  onClick={() => visit(node)}
                  aria-current={node.id === current.id ? 'location' : undefined}
                  title={node.label}
                  className="block max-w-56 truncate text-muted-foreground aria-[current=location]:text-foreground"
                >
                  {index === 0 ? 'API' : node.label}
                </Button>
              </span>
            ))}
          </nav>
          <label className="relative w-full sm:w-64">
            <Search
              className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <span className="sr-only">Filter connections</span>
            <Input
              type="search"
              className="pl-8"
              placeholder="Filter connections…"
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setPage(0);
              }}
            />
          </label>
          <div className="flex items-center gap-1" aria-label="Graph zoom">
            <Button
              variant="outline"
              size="icon-sm"
              aria-label="Zoom out"
              disabled={zoom <= 0.5}
              onClick={() => setZoom(Math.max(0.5, zoom - 0.1))}
            >
              <Minus />
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className="w-12 px-0 font-mono text-xs tabular-nums"
              aria-label="Reset graph zoom"
              onClick={() => setZoom(1)}
            >
              {Math.round(zoom * 100)}%
            </Button>
            <Button
              variant="outline"
              size="icon-sm"
              aria-label="Zoom in"
              disabled={zoom >= 1.5}
              onClick={() => setZoom(Math.min(1.5, zoom + 0.1))}
            >
              <Plus />
            </Button>
            <Button
              variant="outline"
              size="sm"
              aria-label="Fit graph to width"
              onClick={fit}
            >
              <Focus /> Fit
            </Button>
          </div>
        </div>
        <div
          className="min-h-[420px] flex-1 cursor-grab overflow-auto overscroll-contain rounded-lg border bg-muted/30 bg-[radial-gradient(var(--canvas-dot)_1px,transparent_1px)] [background-size:16px_16px] active:cursor-grabbing"
          ref={viewport}
          tabIndex={0}
          aria-label="Graph canvas. Scroll to pan; use Tab to reach nodes."
          onPointerDown={(event) => {
            if (
              event.pointerType !== 'mouse' ||
              event.button !== 0 ||
              (event.target as HTMLElement).closest('button')
            )
              return;
            drag.current = {
              x: event.clientX,
              y: event.clientY,
              left: event.currentTarget.scrollLeft,
              top: event.currentTarget.scrollTop,
            };
            event.currentTarget.setPointerCapture(event.pointerId);
          }}
          onPointerMove={(event) => {
            if (!drag.current) return;
            event.currentTarget.scrollLeft =
              drag.current.left + drag.current.x - event.clientX;
            event.currentTarget.scrollTop =
              drag.current.top + drag.current.y - event.clientY;
          }}
          onPointerUp={() => {
            drag.current = null;
          }}
          onPointerCancel={() => {
            drag.current = null;
          }}
        >
          <div
            className="relative"
            style={{ width: width * zoom, height: height * zoom }}
          >
            <div
              className={`relative origin-top-left transition-transform duration-[280ms] ease-out ${reduced}`}
              style={{ width, height, transform: `scale(${zoom})` }}
            >
              <svg
                width={width}
                height={height}
                className="pointer-events-none absolute inset-0 fill-none"
                aria-hidden="true"
              >
                {crumbs.slice(1).map((node, index) => (
                  <path
                    className={`stroke-primary stroke-2 transition-[d] duration-[280ms] ${reduced}`}
                    key={`route-${node.id}`}
                    d={`M ${inset + index * columnStep + nodeWidth} ${parentY + nodeHeight / 2} H ${inset + (index + 1) * columnStep}`}
                  />
                ))}
                {visible.map((node, index) => {
                  const ancestor = crumbs.findIndex(
                    (crumb) => crumb.id === node.id,
                  );
                  const x =
                    ancestor >= 0 ? inset + ancestor * columnStep : childX;
                  const y =
                    ancestor >= 0
                      ? parentY + nodeHeight / 2
                      : inset + index * rowStep + nodeHeight / 2;
                  return (
                    <path
                      className={`animate-in stroke-muted-foreground/40 stroke-[1.5] duration-[280ms] fade-in-0 ${reduced}`}
                      key={`${current.id}-${node.id}`}
                      d={
                        ancestor >= 0
                          ? `M ${currentX + nodeWidth / 2} ${parentY} C ${currentX + nodeWidth / 2} ${parentY - 60}, ${x + nodeWidth / 2} ${parentY - 60}, ${x + nodeWidth / 2} ${parentY}`
                          : `M ${currentX + nodeWidth} ${parentY + nodeHeight / 2} C ${currentX + nodeWidth + 36} ${parentY + nodeHeight / 2}, ${childX - 36} ${y}, ${x} ${y}`
                      }
                    />
                  );
                })}
              </svg>
              {nodes.map(({ node, x, y, context, selected }) => {
                const Icon = nodeIcon(node.kind);
                return (
                  <button
                    ref={selected ? selectedNode : undefined}
                    className={cn(
                      'absolute flex animate-in flex-col justify-center gap-1 rounded-lg border bg-card px-4 py-3 text-left text-card-foreground outline-none duration-[280ms] fade-in-0 slide-in-from-left-2 hover:border-foreground/20 focus-visible:ring-[3px] focus-visible:ring-ring/50',
                      '[transition:left_280ms_ease,top_280ms_ease,border-color_150ms,background-color_150ms]',
                      reduced,
                      selected &&
                        'border-primary ring-[3px] ring-primary/15 hover:border-primary',
                      context && !selected && 'bg-muted text-muted-foreground',
                    )}
                    style={{
                      left: x,
                      top: y,
                      width: nodeWidth,
                      height: nodeHeight,
                    }}
                    key={node.id}
                    onClick={() => visit(node)}
                    aria-label={
                      selected
                        ? `Selected ${node.label}`
                        : context
                          ? `Return to ${node.label}`
                          : `Explore ${node.label}`
                    }
                    aria-current={selected ? 'location' : undefined}
                    title={node.label}
                  >
                    <span className="flex items-center justify-between text-xs text-muted-foreground">
                      <span className="inline-flex items-center gap-1.5">
                        <Icon className="size-3.5" aria-hidden="true" />{' '}
                        {node.kind}
                      </span>
                      {selected ? (
                        <span className="font-medium text-primary">
                          Selected
                        </span>
                      ) : context ? (
                        <ArrowLeft className="size-3.5" />
                      ) : (
                        <ChevronRight className="size-3.5" />
                      )}
                    </span>
                    <strong className="line-clamp-2 font-mono text-[13px] leading-snug font-medium break-all text-foreground">
                      {node.label}
                    </strong>
                    {(selected || (!context && node.summary)) && (
                      <span className="truncate text-xs text-muted-foreground">
                        {selected
                          ? `${connections.length} connections`
                          : node.summary}
                      </span>
                    )}
                  </button>
                );
              })}
              {!visible.length && (
                <div
                  className="absolute flex flex-col items-start gap-1 text-sm"
                  style={{ left: childX, top: parentY - 16, width: nodeWidth }}
                >
                  <strong className="font-medium">
                    {query
                      ? 'No matching connections'
                      : current.id === '#'
                        ? 'No paths or channels yet'
                        : 'No further connections'}
                  </strong>
                  <p className="text-[13px] text-muted-foreground">
                    {query
                      ? 'Try a name, method, or description.'
                      : current.id === '#'
                        ? 'Add them in Designer.'
                        : 'This definition has no references.'}
                  </p>
                  {query && (
                    <Button
                      variant="outline"
                      size="sm"
                      className="mt-1"
                      onClick={() => setQuery('')}
                    >
                      Clear filter
                    </Button>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 text-[13px] text-muted-foreground">
          <span className="sr-only" aria-live="polite">
            Selected {current.label}. Level {crumbs.length}.
          </span>
          <span role="status">
            {filtered.length
              ? `${activePage * pageSize + 1}–${Math.min((activePage + 1) * pageSize, filtered.length)} of ${filtered.length} connections`
              : '0 connections'}
            {query && ` matching “${query}”`}
            <span className="hidden sm:inline"> · Drag or scroll to pan.</span>
          </span>
          {filtered.length > pageSize && (
            <div className="flex gap-1">
              <Button
                variant="outline"
                size="sm"
                disabled={activePage === 0}
                onClick={() => setPage(activePage - 1)}
              >
                Previous
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={(activePage + 1) * pageSize >= filtered.length}
                onClick={() => setPage(activePage + 1)}
              >
                Next
              </Button>
            </div>
          )}
        </div>
      </div>
      <aside
        className="flex shrink-0 flex-col gap-4 border-t p-4 [overflow-wrap:anywhere] md:p-6 lg:w-80 lg:overflow-y-auto lg:border-t-0 lg:border-l"
        aria-label="Selected node details"
      >
        <div className="flex flex-col gap-1">
          <p className="text-xs text-muted-foreground">{current.kind}</p>
          <h3
            ref={heading}
            tabIndex={-1}
            className="text-base font-semibold outline-none"
          >
            {current.label}
          </h3>
        </div>
        {current.summary && (
          <p className="max-h-60 overflow-auto text-sm whitespace-pre-wrap">
            {current.summary}
          </p>
        )}
        {text(value.description) &&
          text(value.description) !== current.summary && (
            <p className="max-h-60 overflow-auto text-sm whitespace-pre-wrap text-muted-foreground">
              {text(value.description)}
            </p>
          )}
        {['type', 'format', 'operationId', 'action', 'address'].some(
          (key) => value[key] !== undefined,
        ) && (
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-sm">
            {['type', 'format', 'operationId', 'action', 'address']
              .filter((key) => value[key] !== undefined)
              .map((key) => (
                <div key={key} className="contents">
                  <dt className="text-muted-foreground">{key}</dt>
                  <dd className="font-mono text-xs leading-5">
                    {String(value[key])}
                  </dd>
                </div>
              ))}
          </dl>
        )}
        {reference.warning && (
          <Notice tone="warning">{reference.warning}</Notice>
        )}
        <div className="flex flex-col gap-2">
          <Button onClick={() => onOpen(current.target)}>
            <ArrowUpRight />
            {current.target.kind === 'source'
              ? 'Open in Source'
              : 'Open in Designer'}
          </Button>
          {crumbs.length > 1 && (
            <Button
              variant="outline"
              onClick={() => visit(crumbs[crumbs.length - 2])}
            >
              <ArrowLeft /> Back one level
            </Button>
          )}
        </div>
        <Disclosure key={current.id} summary="View definition">
          <p className="flex flex-col gap-1 text-[13px]">
            <span className="text-muted-foreground">Location</span>
            <code className="text-xs">{current.id}</code>
          </p>
          <pre className="max-h-80 overflow-auto rounded-md bg-muted p-3 text-xs whitespace-pre-wrap">
            {preview.slice(0, 12000)}
          </pre>
          {preview.length > 12000 && (
            <Hint>Truncated. Open Source to see all.</Hint>
          )}
        </Disclosure>
      </aside>
    </section>
  );
}
