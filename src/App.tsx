import {
  lazy,
  Suspense,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
  type FormEvent,
} from 'react';
import {
  Check,
  Code2,
  Network,
  Maximize2,
  PanelLeft,
  PencilRuler,
  Plus,
  Redo2,
  Search,
  ShieldCheck,
  Undo2,
  Upload,
  X,
} from 'lucide-react';
import { Button } from './components/ui/button';
import { Input } from './components/ui/input';
import { Kbd } from './components/ui/kbd';
import {
  NativeSelect,
  NativeSelectOption,
} from './components/ui/native-select';
import { Separator } from './components/ui/separator';
import { Toggle } from './components/ui/toggle';
import {
  Actions,
  BreakableName,
  Disclosure,
  Field,
  FieldGrid,
  Hint,
  Method as MethodLabel,
  Notice,
  PageTitle,
  Section,
} from './components/form';
import { cn } from './lib/utils';
import {
  addOperation,
  emptyDocument,
  isAsync,
  specLabel,
  checkDocument,
  listOperations,
  maxDocumentSize,
  methods,
  parseApi,
  patchOperation,
  removeOperation,
  serializeApi,
  text,
  isObject,
  type ApiDocument,
  type Format,
  type Method,
} from './domain/document';
import {
  createWorkspace,
  encodeWorkspace,
  historyReducer,
  restoreWorkspace,
  storageKey,
  type Workspace,
} from './domain/workspace';
import { importDefinition } from './domain/import';
import GeneralSettings, {
  type GeneralSection,
} from './components/GeneralSettings';
import SpecificationChecks from './components/SpecificationChecks';
import HeaderLinks from './components/HeaderLinks';
import ApiGraph from './components/ApiGraph';
import type { GraphTarget } from './domain/graph';
import ExamplesDialog from './components/ExamplesDialog';
import { exampleWorkspace } from './domain/examples';
import ImportDialog from './components/ImportDialog';
import ExportMenu from './components/ExportMenu';
import { readDefinitionUrl } from './domain/import-url';
import { version } from '../package.json';
import MarkdownInput from './components/MarkdownInput';
import PathSettings from './components/PathSettings';
import AsyncChannels from './components/AsyncChannels';
import NewDocumentDialog from './components/NewDocumentDialog';
import { TextField } from './components/ComponentFields';
import OperationEditor from './components/OperationEditor';
import ThemePicker from './components/ThemePicker';
import ComponentWorkspace from './components/ComponentWorkspace';
import {
  componentCategories,
  asyncComponentCategories,
  componentCatalog,
  type ComponentCategory,
} from './domain/components';
import EditorBoundary from './components/EditorBoundary';
import { useTheme } from './hooks/useTheme';
import { suggestOperationId, suggestPaths } from './domain/suggestions';

const SourceEditor = lazy(() => import('./components/SourceEditor'));

function loadWorkspace(): { workspace: Workspace; error: string } {
  try {
    const raw = localStorage.getItem(storageKey);
    return {
      workspace: raw ? restoreWorkspace(raw) : exampleWorkspace(),
      error: '',
    };
  } catch {
    return {
      workspace: createWorkspace(),
      error:
        'Your previous draft could not be opened. It has not been overwritten. Download the saved data before starting over.',
    };
  }
}

function download(content: string, filename: string, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function App() {
  const theme = useTheme();
  const [initial] = useState(loadWorkspace);
  const [choosingSpec, setChoosingSpec] = useState(false);
  const [showExamples, setShowExamples] = useState(false);
  const [showImport, setShowImport] = useState(false);
  const [graphVisited, setGraphVisited] = useState(false);
  const [generalSection, setGeneralSection] =
    useState<GeneralSection>('details');
  const [history, dispatch] = useReducer(historyReducer, {
    past: [],
    present: initial.workspace,
    future: [],
  });
  const workspace = history.present;
  const { document, source, format, dirty } = workspace;
  const async = isAsync(document);
  const [recoveryError, setRecoveryError] = useState(initial.error);
  const [storageError, setStorageError] = useState('');
  const [saved, setSaved] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [touchedInfo, setTouchedInfo] = useState({
    title: false,
    version: false,
  });
  const [selected, setSelected] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [view, setView] = useState<
    'design' | 'source' | 'validation' | 'graph'
  >('design');
  const [navTab, setNavTab] = useState<'general' | 'paths' | 'components'>(
    'general',
  );
  const [componentCategory, setComponentCategory] =
    useState<ComponentCategory>('securitySchemes');
  const [graphComponent, setGraphComponent] = useState('');
  const [graphNavigationId, setGraphNavigationId] = useState(0);
  function openGraphTarget(target: GraphTarget) {
    setAdding(false);
    setQuery('');
    setNavigationOpen(true);
    setView(target.kind === 'source' ? 'source' : 'design');
    requestAnimationFrame(() => {
      window.document
        .getElementById(target.kind === 'source' ? 'source-editor' : 'editor')
        ?.focus();
    });
    if (target.kind === 'info') {
      setNavTab('general');
      setGeneralSection('details');
      setSelected(null);
    } else if (target.kind === 'component') {
      setNavTab('components');
      setComponentCategory(target.category);
      setGraphComponent(target.name);
      setGraphNavigationId((id) => id + 1);
    } else if (target.kind === 'path' || target.kind === 'operation') {
      setNavTab('paths');
      setSelected(
        target.kind === 'path'
          ? `path ${target.path}`
          : `${target.method} ${target.path}`,
      );
    } else if (target.kind === 'channel') {
      setNavTab('paths');
      setSelected(`channel ${target.name}`);
    }
  }
  const [navigationOpen, setNavigationOpen] = useState(
    () => !window.matchMedia('(max-width: 767px)').matches,
  );
  const [importing, setImporting] = useState(false);
  const [online, setOnline] = useState(navigator.onLine);
  const importBusy = useRef(false);
  const operations = useMemo(() => listOperations(document), [document]);
  const operation = operations.find(
    (item) => `${item.method} ${item.path}` === selected,
  );
  const filtered = operations.filter((item) =>
    `${item.method} ${item.path} ${text(item.value.summary)}`
      .toLowerCase()
      .includes(query.toLowerCase()),
  );
  const diagnostics = useMemo(() => checkDocument(document), [document]);
  const titleError = touchedInfo.title && !document.info.title.trim();
  const versionError = touchedInfo.version && !document.info.version.trim();

  function persist(current: Workspace) {
    try {
      localStorage.setItem(storageKey, encodeWorkspace(current));
      setStorageError('');
      setSaved(true);
    } catch {
      setStorageError(
        'This browser could not save your draft. Retry saving or download your source to keep a copy.',
      );
      setSaved(false);
    }
  }
  useEffect(() => {
    if (recoveryError) return;
    persist(workspace);
  }, [workspace, recoveryError]);
  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    return () => {
      window.removeEventListener('online', update);
      window.removeEventListener('offline', update);
    };
  }, []);
  useEffect(() => {
    if (!storageError && !recoveryError) return;
    const preventLoss = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', preventLoss);
    return () => window.removeEventListener('beforeunload', preventLoss);
  }, [storageError, recoveryError]);

  function commit(next: Workspace, message = '') {
    dispatch({ type: 'commit', workspace: next });
    setNotice(message);
    setError('');
  }
  function updateDocument(next: ApiDocument, message = '') {
    commit(createWorkspace(next, format), message);
  }
  function applySource(): ApiDocument | null {
    try {
      const next = parseApi(source);
      // Preserve comments and formatting in the applied source until a visual edit.
      commit(
        { ...workspace, document: next, dirty: false },
        'Source applied to the visual editor.',
      );
      return next;
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : 'Could not read this source. Check its JSON or YAML syntax.',
      );
      return null;
    }
  }
  function changeFormat(nextFormat: Format) {
    if (nextFormat === format) return;
    const next = dirty ? applySource() : document;
    if (next)
      commit(
        createWorkspace(next, nextFormat),
        `Source converted to ${nextFormat.toUpperCase()}.`,
      );
  }
  async function importFile(
    file?: File,
    signal?: AbortSignal,
  ): Promise<boolean> {
    if (!file || importBusy.current) return false;
    if (file.size > maxDocumentSize) {
      setError(
        'This file exceeds the 2 MB editor limit. Choose a smaller file.',
      );
      return false;
    }
    return importFrom(() => file.text(), file.name, signal);
  }
  async function importFrom(
    read: () => Promise<string>,
    name: string,
    signal?: AbortSignal,
  ): Promise<boolean> {
    if (importBusy.current || signal?.aborted) return false;
    if (
      dirty &&
      !window.confirm(
        'Replace your unfinished source edit with this definition? You can restore it with Undo.',
      )
    )
      return false;
    importBusy.current = true;
    setImporting(true);
    setError('');
    try {
      const contents = await read();
      if (signal?.aborted) return false;
      const imported = await importDefinition(contents);
      if (signal?.aborted) return false;
      const next = imported.document;
      const nextFormat = imported.format;
      commit(
        {
          document: next,
          source: imported.source,
          format: nextFormat,
          dirty: false,
        },
        `Imported ${name}.${imported.converted ? ' Converted Swagger 2.0 to OpenAPI 3.0.' : ''} Undo is available.`,
      );
      setSelected(null);
      setAdding(false);
      setQuery('');
      setNavTab('general');
      setGeneralSection('details');
      setTouchedInfo({ title: false, version: false });
      setView('design');
      return true;
    } catch (cause) {
      if (signal?.aborted) return false;
      setError(
        `Import failed. ${cause instanceof Error ? cause.message : 'Choose a readable JSON or YAML file.'} Your current document is unchanged.`,
      );
      return false;
    } finally {
      importBusy.current = false;
      setImporting(false);
    }
  }
  function exportDocument(exportFormat: Format) {
    const next = dirty ? applySource() : document;
    if (!next) {
      setView('source');
      return;
    }
    const filename =
      next.info.title
        .replace(/[^a-z\d_-]+/gi, '-')
        .replace(/^-|-$/g, '')
        .toLowerCase() || 'openapi';
    download(
      serializeApi(next, exportFormat),
      `${filename}.${exportFormat}`,
      exportFormat === 'json' ? 'application/json' : 'application/yaml',
    );
    setNotice(`Exported ${filename}.${exportFormat}.`);
  }
  function createOperation(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    const path = String(values.get('path')).trim();
    const method = String(values.get('method')) as Method;
    try {
      updateDocument(
        addOperation(document, path, method),
        `Added ${method.toUpperCase()} ${path}.`,
      );
      setSelected(`${method} ${path}`);
      setAdding(false);
      setQuery('');
      setNavTab('paths');
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : 'Could not add this operation. Check its method and path.',
      );
    }
  }
  const locked = dirty || importing;

  function startOperation() {
    setAdding(!async);
    setNavTab('paths');
    setView('design');
  }
  function openSourceSection(section: string) {
    setView('source');
    setNotice(
      `Edit ${section} in the source document, then choose Apply source.`,
    );
  }
  function changeSource(value: string) {
    if (!importing && value !== source)
      commit({ ...workspace, source: value, dirty: true });
  }
  function newApi(spec: string) {
    commit(
      createWorkspace(emptyDocument(spec)),
      'New API created. Undo restores the previous one.',
    );
    setSelected(null);
    setAdding(false);
    setQuery('');
    setNavTab('general');
    setGeneralSection('details');
    setComponentCategory('securitySchemes');
    setTouchedInfo({ title: false, version: false });
    setView('design');
  }
  const components = isObject(document.components) ? document.components : {};
  const serverCount = Array.isArray(document.servers)
    ? document.servers.length
    : isObject(document.servers)
      ? Object.keys(document.servers).length
      : 0;
  const tagCount = Array.isArray(document.tags) ? document.tags.length : 0;
  const logo = isObject(document.info['x-logo']) ? document.info['x-logo'] : {};
  const showingComponents = navTab === 'components' && !adding;
  const operationCount = async
    ? document.asyncapi?.startsWith('3.')
      ? Object.keys(document.operations ?? {}).length
      : Object.values(document.channels ?? {}).reduce(
          (n, channel) =>
            n + Number(!!channel.publish) + Number(!!channel.subscribe),
          0,
        )
    : operations.length;
  useEffect(() => {
    if (
      !(async ? asyncComponentCategories : componentCategories).some(
        (key) => key === componentCategory,
      )
    )
      setComponentCategory('securitySchemes');
  }, [async, componentCategory]);

  const viewTabs = [
    { id: 'design', label: 'Designer', Icon: PencilRuler },
    { id: 'graph', label: 'Graph', Icon: Network },
    { id: 'source', label: 'Source', Icon: Code2 },
    { id: 'validation', label: 'Validation', Icon: ShieldCheck },
  ] as const;
  const sidebarItem =
    'flex h-8 w-full min-w-0 items-center justify-between gap-2 rounded-md px-2 text-left text-sm text-sidebar-foreground/80 transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground aria-[current=page]:bg-sidebar-accent aria-[current=page]:font-medium aria-[current=page]:text-sidebar-accent-foreground';

  return (
    <div
      className="flex min-h-dvh flex-col bg-background md:h-dvh md:overflow-hidden"
      onDragOver={(event) => {
        if (event.dataTransfer.types.includes('Files')) event.preventDefault();
      }}
      onDrop={(event) => {
        if (event.dataTransfer.files.length) {
          event.preventDefault();
          void importFile(event.dataTransfer.files[0]);
        }
      }}
    >
      {showExamples && (
        <ExamplesDialog
          onClose={() => setShowExamples(false)}
          onLoad={(id) => {
            commit(
              exampleWorkspace(id),
              'Example loaded. Undo restores the previous document and source.',
            );
            setSelected(null);
            setAdding(false);
            setQuery('');
            setNavTab('general');
            setGeneralSection('details');
            setTouchedInfo({ title: false, version: false });
            setGraphComponent('');
            setView('design');
          }}
        />
      )}
      {showImport && (
        <ImportDialog
          busy={importing}
          error={error}
          onFile={importFile}
          onUrl={(url, signal) =>
            importFrom(
              () => readDefinitionUrl(url, signal),
              'URL definition',
              signal,
            )
          }
          onClose={() => {
            setShowImport(false);
            setError('');
          }}
        />
      )}
      {choosingSpec && (
        <NewDocumentDialog
          initialSpec={
            async
              ? `asyncapi:${document.asyncapi}`
              : `openapi:${document.openapi}`
          }
          onClose={() => setChoosingSpec(false)}
          onCreate={newApi}
        />
      )}
      <a
        className="sr-only z-50 rounded-md bg-background px-3 py-2 focus:not-sr-only focus:absolute focus:top-2 focus:left-2"
        href={
          view === 'design'
            ? '#editor'
            : view === 'source'
              ? '#source-editor'
              : view === 'graph'
                ? '#graph-editor'
                : '#validation-editor'
        }
      >
        Skip to editor
      </a>
      <header className="flex shrink-0 flex-wrap items-center gap-x-4 gap-y-2 border-b px-4 py-2 md:h-12 md:flex-nowrap md:py-0">
        <img
          src="/apibldr-logo.png"
          width="163"
          height="40"
          alt="ApiBldr"
          className="h-5 w-auto brightness-0 dark:brightness-100"
        />
        <Separator orientation="vertical" className="hidden h-5! md:block" />
        <div className="order-last flex min-w-0 basis-full items-baseline gap-2 md:order-none md:flex-1 md:basis-auto">
          <h1 className="truncate text-sm font-semibold">
            {document.info.title || 'Untitled API'}
          </h1>
          <span className="shrink-0 text-xs text-muted-foreground">
            {specLabel(document)}
          </span>
        </div>
        <div
          className="flex items-center gap-1"
          aria-label="API workspace actions"
        >
          <Button
            variant="ghost"
            size="sm"
            disabled={importing}
            onClick={() => setChoosingSpec(true)}
          >
            New API
          </Button>
          <Button
            variant="ghost"
            size="sm"
            disabled={importing || !!recoveryError}
            onClick={() => setShowExamples(true)}
          >
            Examples
          </Button>
        </div>
        <Separator orientation="vertical" className="hidden h-5! md:block" />
        <div className="ml-auto flex items-center gap-1 md:ml-0">
          <div className="hidden sm:contents">
            <ThemePicker
              value={theme.preference}
              onChange={theme.chooseTheme}
            />
          </div>
          <HeaderLinks />
          <Button
            variant="ghost"
            size="icon-sm"
            className="hidden sm:inline-flex"
            aria-label="Toggle fullscreen"
            title="Toggle fullscreen"
            onClick={async () => {
              try {
                const page = globalThis.document;
                if (page.fullscreenElement) await page.exitFullscreen();
                else if (page.documentElement.requestFullscreen)
                  await page.documentElement.requestFullscreen();
                else
                  setNotice(
                    'Use your browser’s View menu to enter fullscreen.',
                  );
              } catch {
                setError(
                  'Fullscreen is unavailable in this browser context. Use your browser’s View menu.',
                );
              }
            }}
          >
            <Maximize2 />
          </Button>
        </div>
      </header>
      <div className="flex shrink-0 items-center gap-1 border-b px-2 py-1.5 sm:gap-2 md:h-11 md:py-0">
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={
            view === 'design' && navigationOpen
              ? 'Hide navigation'
              : 'Show navigation'
          }
          aria-expanded={view === 'design' && navigationOpen}
          onClick={() => {
            if (view !== 'design') {
              setView('design');
              setNavigationOpen(true);
            } else setNavigationOpen(!navigationOpen);
          }}
        >
          <PanelLeft />
        </Button>
        <nav
          aria-label="Workspace views"
          className="flex min-w-0 items-center gap-1 overflow-x-auto"
        >
          {viewTabs.map(({ id, label, Icon }) => (
            <button
              key={id}
              aria-label={label}
              aria-current={view === id ? 'page' : undefined}
              onClick={() => {
                if (id === 'graph') setGraphVisited(true);
                setView(id);
              }}
              className="relative inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md px-2 text-sm sm:px-2.5 text-muted-foreground transition-colors outline-none hover:bg-accent hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50 aria-[current=page]:bg-accent aria-[current=page]:font-medium aria-[current=page]:text-foreground [&_svg]:size-4"
            >
              <Icon aria-hidden="true" />
              <span className="hidden sm:inline">{label}</span>
              {id === 'source' && dirty && (
                <span
                  className="size-1.5 rounded-full bg-warning"
                  aria-label="Unapplied source changes"
                />
              )}
            </button>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-1">
          <span
            className="mr-2 hidden text-xs text-muted-foreground lg:inline"
            role="status"
          >
            {saved && !recoveryError ? 'Saved' : 'Not saved'}
          </span>
          <Button
            variant="ghost"
            size="icon-sm"
            disabled={!history.past.length || importing}
            aria-label="Undo"
            title="Undo"
            onClick={() => {
              dispatch({ type: 'undo' });
              setError('');
              setNotice('Previous edit restored.');
            }}
          >
            <Undo2 />
          </Button>
          <Button
            variant="ghost"
            size="icon-sm"
            disabled={!history.future.length || importing}
            aria-label="Redo"
            title="Redo"
            onClick={() => {
              dispatch({ type: 'redo' });
              setError('');
              setNotice('Edit reapplied.');
            }}
          >
            <Redo2 />
          </Button>
          <Separator
            orientation="vertical"
            className="mx-1 hidden h-5! sm:block"
          />
          <Button
            variant="outline"
            size="sm"
            disabled={importing}
            onClick={() => {
              setError('');
              setShowImport(true);
            }}
          >
            <Upload />{' '}
            <span className="sr-only sm:not-sr-only">
              {importing ? 'Importing…' : 'Import'}
            </span>
          </Button>
          <ExportMenu
            disabled={importing}
            primary={
              !(
                view === 'graph' ||
                (dirty && view === 'source') ||
                (view === 'design' && (showingComponents || adding))
              )
            }
            onExport={exportDocument}
          />
        </div>
      </div>
      {(theme.error ||
        recoveryError ||
        storageError ||
        !online ||
        (error && !showImport)) && (
        <div className="flex shrink-0 flex-col gap-2 border-b px-4 py-2">
          {theme.error && <Notice role="status">{theme.error}</Notice>}
          {recoveryError && (
            <Notice tone="error" role="alert">
              <span className="flex-1">{recoveryError}</span>
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  try {
                    download(
                      localStorage.getItem(storageKey) ?? '',
                      'apibldr-recovery.json',
                      'application/json',
                    );
                  } catch {
                    setError(
                      'Browser storage is unavailable. Keep this tab open and retry recovery.',
                    );
                  }
                }}
              >
                Download saved data
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  if (
                    window.confirm(
                      'Replace the unreadable saved workspace? Download its data first if you need it.',
                    )
                  )
                    setRecoveryError('');
                }}
              >
                Start a fresh draft
              </Button>
            </Notice>
          )}
          {storageError && (
            <Notice tone="error" role="alert">
              <span className="flex-1">{storageError}</span>
              <Button
                variant="outline"
                size="sm"
                onClick={() => persist(workspace)}
              >
                Retry saving
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() =>
                  download(source, `apibldr-draft.${format}`, 'text/plain')
                }
              >
                Download draft
              </Button>
            </Notice>
          )}
          {!online && (
            <Notice>
              You’re offline. You can keep editing, importing, and exporting in
              this open tab.
            </Notice>
          )}
          {error && !showImport && (
            <Notice tone="error" role="alert">
              <span className="flex-1">{error}</span>
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label="Dismiss error"
                onClick={() => setError('')}
              >
                <X />
              </Button>
            </Notice>
          )}
        </div>
      )}

      <div className="flex min-h-0 flex-1 flex-col md:flex-row">
        {view === 'design' && navigationOpen && (
          <aside
            className="flex shrink-0 flex-col border-b bg-sidebar md:w-64 md:border-r md:border-b-0 lg:w-72"
            aria-label="API navigation"
          >
            <div className="p-2">
              <div
                className="flex h-8 rounded-lg bg-muted p-[3px]"
                aria-label="Designer sections"
              >
                {(['general', 'paths', 'components'] as const).map((tab) => (
                  <button
                    key={tab}
                    aria-pressed={navTab === tab}
                    onClick={() => {
                      setNavTab(tab);
                      setAdding(false);
                      if (tab === 'general') {
                        setGeneralSection('details');
                        setSelected(null);
                        setAdding(false);
                      }
                    }}
                    className="flex-auto rounded-md px-2 text-[13px] font-medium text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50 aria-pressed:bg-background aria-pressed:text-foreground aria-pressed:shadow-sm dark:aria-pressed:bg-input/40"
                  >
                    {tab === 'paths' && async
                      ? 'Channels'
                      : tab[0].toUpperCase() + tab.slice(1)}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex max-h-72 min-h-0 flex-1 flex-col gap-1 overflow-y-auto px-2 pb-3 md:max-h-none">
              {navTab === 'general' &&
                (
                  [
                    ['details', 'Details', null],
                    ['security', 'Security', null],
                    ['documentation', 'Documentation', null],
                    ['servers', 'Servers', serverCount],
                    ['tags', 'Tags', tagCount],
                  ] as const
                ).map(([section, label, count]) => {
                  const current =
                    generalSection === section &&
                    (section !== 'details' || (!operation && !adding));
                  return (
                    <button
                      key={section}
                      className={sidebarItem}
                      aria-current={current ? 'page' : undefined}
                      onClick={() => {
                        setGeneralSection(section);
                        setSelected(null);
                        setAdding(false);
                      }}
                    >
                      {label}
                      {count !== null && (
                        <span className="text-xs text-muted-foreground tabular-nums">
                          {count}
                        </span>
                      )}
                    </button>
                  );
                })}
              {navTab === 'paths' && !async && (
                <>
                  <div className="flex items-center gap-1">
                    <label className="relative flex-1">
                      <Search
                        className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground"
                        aria-hidden="true"
                      />
                      <span className="sr-only">Find an operation</span>
                      <Input
                        value={query}
                        placeholder={`Find among ${operations.length} operations`}
                        className="bg-background pl-8"
                        onChange={(event) => setQuery(event.target.value)}
                      />
                    </label>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label="Add operation"
                      title="Add operation"
                      disabled={locked}
                      onClick={startOperation}
                    >
                      <Plus />
                    </Button>
                  </div>
                  <nav
                    className="mt-1 flex flex-col gap-px"
                    aria-label="Operations"
                  >
                    {filtered.map((item) => (
                      <button
                        className={cn(sidebarItem, 'justify-start')}
                        aria-current={
                          selected === `${item.method} ${item.path}`
                            ? 'page'
                            : undefined
                        }
                        title={`${item.method.toUpperCase()} ${item.path}${text(item.value.summary) ? ` — ${text(item.value.summary)}` : ''}`}
                        key={`${item.method} ${item.path}`}
                        onClick={() => {
                          setSelected(`${item.method} ${item.path}`);
                          setAdding(false);
                        }}
                      >
                        <MethodLabel method={item.method} className="w-12" />{' '}
                        <code className="truncate text-xs">{item.path}</code>
                      </button>
                    ))}
                  </nav>
                  {!operations.length && (
                    <Hint className="px-2 py-2">No operations yet.</Hint>
                  )}
                  {operations.length > 0 && !filtered.length && (
                    <Hint className="flex items-center gap-2 px-2 py-2">
                      No matching operations.
                      <Button
                        variant="link"
                        size="sm"
                        className="h-auto px-0"
                        onClick={() => setQuery('')}
                      >
                        Clear search
                      </Button>
                    </Hint>
                  )}
                </>
              )}
              {navTab === 'paths' && async && (
                <>
                  <h2 className="flex items-center justify-between px-2 pt-1 pb-1 text-xs font-medium text-muted-foreground">
                    Channels
                    <span className="tabular-nums">
                      {Object.keys(document.channels ?? {}).length}
                    </span>
                  </h2>
                  <nav
                    className="flex flex-col gap-px"
                    aria-label="Channel navigation"
                  >
                    {Object.keys(document.channels ?? {}).map((name) => (
                      <button
                        key={name}
                        className={cn(
                          sidebarItem,
                          'h-auto min-h-8 justify-start py-1.5',
                        )}
                        title={name}
                        aria-current={
                          selected === `channel ${name}` ? 'page' : undefined
                        }
                        onClick={() => setSelected(`channel ${name}`)}
                      >
                        <code className="line-clamp-2 text-xs [overflow-wrap:anywhere]">
                          <BreakableName name={name} />
                        </code>
                      </button>
                    ))}
                  </nav>
                </>
              )}
              {navTab === 'components' &&
                (async ? asyncComponentCategories : componentCategories).map(
                  (key) => (
                    <button
                      className={sidebarItem}
                      key={key}
                      aria-current={
                        componentCategory === key ? 'page' : undefined
                      }
                      onClick={() => {
                        setComponentCategory(key);
                        setAdding(false);
                      }}
                    >
                      {componentCatalog[key].title}
                      <span className="text-xs text-muted-foreground tabular-nums">
                        {isObject(components[key])
                          ? Object.keys(components[key]).length
                          : 0}
                      </span>
                    </button>
                  ),
                )}
              {locked && (
                <Hint className="px-2 py-2">
                  {dirty
                    ? 'Apply your source changes to continue visual editing.'
                    : 'Import is in progress.'}
                </Hint>
              )}
            </div>
          </aside>
        )}

        <div className="flex min-h-0 min-w-0 flex-1 flex-col md:overflow-auto">
          {graphVisited && (
            <div hidden={view !== 'graph'} className="flex min-h-0 flex-1">
              <ApiGraph
                document={document}
                dirty={dirty}
                onOpen={openGraphTarget}
                onSource={() => setView('source')}
              />
            </div>
          )}
          <main
            id="editor"
            tabIndex={-1}
            className="flex-1 px-4 py-6 outline-none md:px-8 md:py-8"
            hidden={view !== 'design'}
          >
            <div
              className={cn(
                'mx-auto flex w-full flex-col gap-6',
                showingComponents ? 'max-w-6xl' : 'max-w-3xl',
              )}
            >
              {dirty && (
                <Notice tone="warning">
                  Your source has unapplied changes.
                  <Button
                    variant="link"
                    size="sm"
                    className="h-auto px-0"
                    onClick={() => setView('source')}
                  >
                    Open Source to apply them
                  </Button>
                </Notice>
              )}
              {diagnostics.length > 0 && (
                <Notice tone="warning" className="justify-between">
                  <span>
                    {diagnostics.length} issue
                    {diagnostics.length === 1 ? '' : 's'} found
                  </span>
                  <Button
                    variant="link"
                    size="sm"
                    className="h-auto px-0"
                    onClick={() => setView('validation')}
                  >
                    Review in Validation
                  </Button>
                </Notice>
              )}
              <fieldset
                disabled={locked}
                className="m-0 flex min-w-0 flex-col gap-8 border-0 p-0 disabled:opacity-60"
              >
                {showingComponents ? (
                  <ComponentWorkspace
                    key={`${componentCategory}:${graphComponent}:${graphNavigationId}`}
                    initialSelected={graphComponent}
                    category={componentCategory}
                    document={document}
                    onChange={updateDocument}
                  />
                ) : navTab === 'general' && generalSection !== 'details' ? (
                  <GeneralSettings
                    key={generalSection}
                    section={generalSection}
                    onNavigate={setGeneralSection}
                    document={document}
                    onChange={updateDocument}
                  />
                ) : async && navTab === 'paths' ? (
                  <AsyncChannels
                    selectedChannel={
                      selected?.startsWith('channel ')
                        ? selected.slice(8)
                        : undefined
                    }
                    onSelectChannel={(name) => setSelected(`channel ${name}`)}
                    listInSidebar
                    document={document}
                    onChange={updateDocument}
                  />
                ) : selected?.startsWith('path ') && !adding ? (
                  <>
                    <PageTitle className="font-mono">
                      {selected.slice(5)}
                    </PageTitle>
                    <PathSettings
                      key={selected}
                      document={document}
                      path={selected.slice(5)}
                      onChange={updateDocument}
                      onRename={(path) =>
                        setSelected(path ? `path ${path}` : null)
                      }
                      expanded
                    />
                  </>
                ) : adding ? (
                  <>
                    <PageTitle>Add an operation</PageTitle>
                    <form
                      onSubmit={createOperation}
                      className="flex flex-col gap-4"
                    >
                      <div className="grid gap-4 sm:grid-cols-[8rem_1fr]">
                        <Field label="HTTP method" htmlFor="new-method">
                          <NativeSelect id="new-method" name="method">
                            {methods.map((method) => (
                              <NativeSelectOption key={method} value={method}>
                                {method.toUpperCase()}
                              </NativeSelectOption>
                            ))}
                          </NativeSelect>
                        </Field>
                        <Field
                          label="Path"
                          htmlFor="new-path"
                          hintId="path-hint"
                          hint={
                            <>
                              Wrap path parameters in braces, for example{' '}
                              <code>{'{id}'}</code>.
                            </>
                          }
                        >
                          <Input
                            id="new-path"
                            name="path"
                            list="path-suggestions"
                            autoComplete="off"
                            autoFocus
                            className="font-mono"
                            placeholder="/resources/{id}"
                            required
                            aria-describedby="path-hint"
                          />
                        </Field>
                      </div>
                      <datalist id="path-suggestions">
                        {suggestPaths(document).map((path) => (
                          <option key={path} value={path} />
                        ))}
                      </datalist>
                      <Actions>
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() => setAdding(false)}
                        >
                          Cancel
                        </Button>
                        <Button type="submit">
                          <Plus /> Add operation
                        </Button>
                      </Actions>
                    </form>
                  </>
                ) : operation ? (
                  <>
                    <OperationEditor
                      key={selected}
                      operation={operation}
                      document={document}
                      onOpenSource={() =>
                        openSourceSection(
                          `parameters and schemas for ${operation.method.toUpperCase()} ${operation.path}`,
                        )
                      }
                      suggestedId={suggestOperationId(operation, document)}
                      onPatch={(patch) =>
                        updateDocument(
                          patchOperation(document, operation, patch),
                        )
                      }
                      onDelete={() => {
                        updateDocument(
                          removeOperation(document, operation),
                          'Operation removed. Use Undo to restore it.',
                        );
                        setSelected(null);
                      }}
                    />
                    <PathSettings
                      key={operation.path}
                      document={document}
                      path={operation.path}
                      onChange={updateDocument}
                      onRename={(path) =>
                        setSelected(`${operation.method} ${path}`)
                      }
                    />
                  </>
                ) : (
                  <>
                    <PageTitle>Details</PageTitle>
                    <div className="flex flex-col gap-6">
                      <div className="grid gap-4 sm:grid-cols-[1fr_12rem] sm:gap-x-6">
                        <Field
                          label="Title"
                          htmlFor="api-title"
                          error={titleError && 'Enter a title.'}
                          errorId="api-title-hint"
                        >
                          <Input
                            id="api-title"
                            aria-label="API title"
                            required
                            aria-invalid={titleError || undefined}
                            aria-describedby={
                              titleError ? 'api-title-hint' : undefined
                            }
                            onBlur={() =>
                              setTouchedInfo((current) => ({
                                ...current,
                                title: true,
                              }))
                            }
                            value={document.info.title}
                            onChange={(event) =>
                              updateDocument({
                                ...document,
                                info: {
                                  ...document.info,
                                  title: event.target.value,
                                },
                              })
                            }
                          />
                        </Field>
                        <Field
                          label="Version"
                          htmlFor="api-version"
                          error={
                            versionError &&
                            'Enter a version, for example 1.0.0.'
                          }
                          errorId="api-version-hint"
                        >
                          <Input
                            id="api-version"
                            aria-label="API version"
                            required
                            aria-invalid={versionError || undefined}
                            aria-describedby={
                              versionError ? 'api-version-hint' : undefined
                            }
                            onBlur={() =>
                              setTouchedInfo((current) => ({
                                ...current,
                                version: true,
                              }))
                            }
                            className="font-mono"
                            value={document.info.version}
                            onChange={(event) =>
                              updateDocument({
                                ...document,
                                info: {
                                  ...document.info,
                                  version: event.target.value,
                                },
                              })
                            }
                          />
                        </Field>
                      </div>
                      <Field
                        label="Description"
                        htmlFor="api-description"
                        optional
                        hint="Markdown"
                        hintId="api-description-hint"
                      >
                        <MarkdownInput
                          id="api-description"
                          label="API description"
                          describedBy="api-description-hint"
                          placeholder="Describe your API…"
                          value={text(document.info.description)}
                          onChange={(description) =>
                            updateDocument({
                              ...document,
                              info: { ...document.info, description },
                            })
                          }
                        />
                      </Field>
                      <Disclosure
                        summary="More details"
                        meta="Terms of service, logo"
                        open={Boolean(document.info.termsOfService || logo.url)}
                      >
                        <FieldGrid>
                          {async && (
                            <>
                              <TextField
                                label="Application identifier (optional)"
                                value={document.id}
                                hint="A globally unique identifier, for example urn:example:orders."
                                onChange={(id) =>
                                  updateDocument({ ...document, id })
                                }
                              />
                              <TextField
                                label="Default content type (optional)"
                                value={document.defaultContentType}
                                onChange={(defaultContentType) =>
                                  updateDocument({
                                    ...document,
                                    defaultContentType,
                                  })
                                }
                              />
                            </>
                          )}
                          <Field
                            label="Terms of service"
                            htmlFor="api-terms"
                            optional
                          >
                            <Input
                              id="api-terms"
                              aria-label="Terms of service"
                              type="url"
                              placeholder="https://example.com/terms"
                              value={text(document.info.termsOfService)}
                              onChange={(event) =>
                                updateDocument({
                                  ...document,
                                  info: {
                                    ...document.info,
                                    termsOfService: event.target.value,
                                  },
                                })
                              }
                            />
                          </Field>
                          <Field label="Logo URL" htmlFor="api-logo" optional>
                            <Input
                              id="api-logo"
                              aria-label="Logo URL"
                              type="url"
                              placeholder="https://example.com/logo.png"
                              value={text(logo.url)}
                              onChange={(event) =>
                                updateDocument({
                                  ...document,
                                  info: {
                                    ...document.info,
                                    'x-logo': {
                                      ...logo,
                                      url: event.target.value,
                                    },
                                  },
                                })
                              }
                            />
                          </Field>
                        </FieldGrid>
                      </Disclosure>
                      <div className="flex items-center justify-between gap-3 border-t pt-4 text-sm text-muted-foreground">
                        <span>
                          {operationCount
                            ? `${operationCount} operation${operationCount === 1 ? '' : 's'}`
                            : 'No operations yet'}
                        </span>
                        <Button variant="outline" onClick={startOperation}>
                          <Plus /> Add operation
                        </Button>
                      </div>
                    </div>
                  </>
                )}
              </fieldset>
            </div>
          </main>

          <section
            id="validation-editor"
            tabIndex={-1}
            className="flex-1 px-4 py-6 outline-none md:px-8 md:py-8"
            hidden={view !== 'validation'}
          >
            <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
              <PageTitle>Checks</PageTitle>
              {dirty && (
                <Notice tone="warning">
                  Results reflect the last applied source.
                  <Button
                    variant="link"
                    size="sm"
                    className="h-auto px-0"
                    onClick={() => setView('source')}
                  >
                    Review source changes
                  </Button>
                </Notice>
              )}
              <Section
                title="Authoring checks"
                meta={diagnostics.length || undefined}
              >
                <Hint>
                  Titles, versions, path parameters, response descriptions,
                  status codes, and duplicate operation IDs.
                </Hint>
                {diagnostics.length ? (
                  <ul className="divide-y rounded-md border">
                    {diagnostics.map((issue, index) => (
                      <li
                        key={index}
                        className="flex flex-col gap-0.5 px-3 py-2 text-sm"
                      >
                        <code className="text-xs text-muted-foreground">
                          {issue.location}
                        </code>
                        <span>{issue.message}</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="flex items-center gap-2 text-sm text-success">
                    <Check className="size-4" /> No issues
                  </p>
                )}
              </Section>
              <SpecificationChecks document={document} />
            </div>
          </section>

          <section
            id="source-editor"
            tabIndex={-1}
            className="flex min-h-0 flex-1 flex-col outline-none"
            hidden={view !== 'source'}
            aria-label="Source editor"
          >
            <div className="flex shrink-0 flex-wrap items-center gap-2 border-b px-4 py-2">
              <div
                role="group"
                aria-label="Source format"
                className="flex rounded-md border p-0.5"
              >
                {(['yaml', 'json'] as Format[]).map((item) => (
                  <Toggle
                    key={item}
                    size="sm"
                    className="h-6 min-w-0 px-2.5 text-xs"
                    disabled={importing}
                    pressed={format === item}
                    onPressedChange={() => changeFormat(item)}
                  >
                    {item.toUpperCase()}
                  </Toggle>
                ))}
              </div>
              <Button
                variant="ghost"
                size="sm"
                disabled={importing}
                onClick={() => {
                  try {
                    const next = parseApi(source);
                    commit(
                      { ...workspace, source: serializeApi(next, format) },
                      'Source formatted.',
                    );
                  } catch (cause) {
                    setError(
                      cause instanceof Error
                        ? cause.message
                        : 'Correct the source before formatting.',
                    );
                  }
                }}
              >
                Format
              </Button>
              <span className="ml-auto hidden text-xs text-muted-foreground sm:inline">
                <Kbd>Ctrl</Kbd> <Kbd>Space</Kbd> for suggestions
              </span>
              {dirty && (
                <span className="text-xs text-warning">Unapplied changes</span>
              )}
              <Button
                size="sm"
                variant={dirty ? 'default' : 'outline'}
                disabled={!dirty || importing}
                onClick={applySource}
              >
                Apply source
              </Button>
            </div>
            <div className="code-surface min-h-[400px] flex-1 md:min-h-0">
              <EditorBoundary
                source={source}
                onChange={changeSource}
                readOnly={importing}
              >
                <Suspense
                  fallback={
                    <div
                      className="p-6 text-sm text-muted-foreground"
                      role="status"
                    >
                      Loading source editor…
                    </div>
                  }
                >
                  <SourceEditor
                    source={source}
                    format={format}
                    theme={theme.resolved}
                    readOnly={importing}
                    onChange={changeSource}
                  />
                </Suspense>
              </EditorBoundary>
            </div>
          </section>
        </div>
      </div>
      <footer className="flex h-7 shrink-0 items-center justify-between gap-3 border-t px-4 text-xs text-muted-foreground">
        <span className="truncate" role="status">
          {notice}
        </span>
        <span className="font-mono">v{version}</span>
      </footer>
    </div>
  );
}
