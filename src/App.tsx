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
  ChevronRight,
  Code2,
  Menu,
  Network,
  Maximize2,
  PencilRuler,
  Plus,
  Redo2,
  Search,
  ShieldCheck,
  Undo2,
  Upload,
  X,
} from 'lucide-react';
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

  return (
    <div
      className="app-shell"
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
        className="skip-link"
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
      <header className="brandbar">
        <img
          src="/apibldr-logo.png"
          width="160"
          height="40"
          alt="ApiBldr"
          className="brand-logo"
        />
        <div className="document-actions" aria-label="API workspace actions">
          <button disabled={importing} onClick={() => setChoosingSpec(true)}>
            New API
          </button>
          <button
            disabled={importing || !!recoveryError}
            onClick={() => setShowExamples(true)}
          >
            Examples
          </button>
        </div>
        <div className="brand-actions">
          <ThemePicker value={theme.preference} onChange={theme.chooseTheme} />
          <HeaderLinks />
          <button
            className="icon-button"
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
            <Maximize2 size={19} />
          </button>
        </div>
      </header>
      <div className="application-body">
        <nav className="app-rail" aria-label="Workspace views">
          <div className="rail-section rail-toggle">
            <button
              className="icon-button"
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
              <Menu size={21} />
            </button>
          </div>
          <div className="rail-section">
            <button
              aria-label="Designer"
              aria-current={view === 'design' ? 'page' : undefined}
              onClick={() => setView('design')}
            >
              <PencilRuler size={23} />
              <span>Designer</span>
            </button>
          </div>
          <div className="rail-section">
            <button
              aria-label="Graph"
              aria-current={view === 'graph' ? 'page' : undefined}
              onClick={() => {
                setGraphVisited(true);
                setView('graph');
              }}
            >
              <Network size={23} />
              <span>Graph</span>
            </button>
          </div>
          <div className="rail-section">
            <button
              aria-label="Source"
              aria-current={view === 'source' ? 'page' : undefined}
              onClick={() => setView('source')}
            >
              <Code2 size={23} />
              <span>Source</span>
              {dirty && (
                <span
                  className="draft-dot"
                  aria-label="Unapplied source changes"
                />
              )}
            </button>
          </div>
          <div className="rail-section">
            <button
              aria-label="Validation"
              aria-current={view === 'validation' ? 'page' : undefined}
              onClick={() => setView('validation')}
            >
              <ShieldCheck size={23} />
              <span>Validation</span>
            </button>
          </div>
        </nav>
        <div className="application-main">
          <header className="topbar">
            <div className="page-heading">
              <h1>{document.info.title || 'Untitled API'}</h1>
              <span className="spec-label">{specLabel(document)}</span>
            </div>
            <div className="toolbar">
              <span className="save-status" role="status">
                {saved && !recoveryError ? 'Saved' : 'Not saved'}
              </span>
              <button
                className="icon-button"
                disabled={!history.past.length || importing}
                aria-label="Undo"
                title="Undo"
                onClick={() => {
                  dispatch({ type: 'undo' });
                  setError('');
                  setNotice('Previous edit restored.');
                }}
              >
                <Undo2 size={17} />
              </button>
              <button
                className="icon-button"
                disabled={!history.future.length || importing}
                aria-label="Redo"
                title="Redo"
                onClick={() => {
                  dispatch({ type: 'redo' });
                  setError('');
                  setNotice('Edit reapplied.');
                }}
              >
                <Redo2 size={17} />
              </button>
              <button
                className="import-button"
                disabled={importing}
                onClick={() => {
                  setError('');
                  setShowImport(true);
                }}
              >
                <Upload size={16} /> {importing ? 'Importing…' : 'Import'}
              </button>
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
          </header>
          {theme.error && (
            <div className="banner" role="status">
              {theme.error}
            </div>
          )}
          {recoveryError && (
            <div className="banner error" role="alert">
              <span>{recoveryError}</span>
              <button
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
              </button>
              <button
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
              </button>
            </div>
          )}
          {storageError && (
            <div className="banner error" role="alert">
              <span>{storageError}</span>
              <button onClick={() => persist(workspace)}>Retry saving</button>
              <button
                onClick={() =>
                  download(source, `apibldr-draft.${format}`, 'text/plain')
                }
              >
                Download draft
              </button>
            </div>
          )}
          {!online && (
            <div className="banner">
              You’re offline. You can keep editing, importing, and exporting in
              this open tab.
            </div>
          )}
          {error && !showImport && (
            <div className="banner error" role="alert">
              <span>{error}</span>
              <button
                className="icon-button"
                aria-label="Dismiss error"
                onClick={() => setError('')}
              >
                <X size={16} />
              </button>
            </div>
          )}

          <div
            className={`workspace ${view !== 'design' || !navigationOpen ? 'workspace-wide' : ''}`}
          >
            {view === 'design' && navigationOpen && (
              <aside className="sidebar" aria-label="API navigation">
                <div className="navigation-tabs" aria-label="Designer sections">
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
                    >
                      {tab === 'paths' && async
                        ? 'Channels'
                        : tab[0].toUpperCase() + tab.slice(1)}
                    </button>
                  ))}
                </div>
                <div className="sidebar-content">
                  {navTab === 'general' && (
                    <>
                      {(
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
                            className={`section-nav ${current ? 'selected' : ''}`}
                            aria-current={current ? 'page' : undefined}
                            onClick={() => {
                              setGeneralSection(section);
                              setSelected(null);
                              setAdding(false);
                            }}
                          >
                            {label}
                            {count !== null && (
                              <span className="section-count">{count}</span>
                            )}
                          </button>
                        );
                      })}
                    </>
                  )}
                  {navTab === 'paths' && !async && (
                    <>
                      <h2 className="sidebar-heading">
                        Operations
                        <span className="section-count">
                          {operations.length}
                        </span>
                      </h2>
                      <label className="search-field">
                        <Search size={15} />
                        <span className="sr-only">Find an operation</span>
                        <input
                          value={query}
                          placeholder="Find an operation…"
                          onChange={(event) => setQuery(event.target.value)}
                        />
                      </label>
                      <nav className="operation-list" aria-label="Operations">
                        {filtered.map((item) => (
                          <button
                            className={`nav-item ${selected === `${item.method} ${item.path}` ? 'selected' : ''}`}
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
                            <span className={`method ${item.method}`}>
                              {item.method}
                            </span>{' '}
                            <code>{item.path}</code>
                          </button>
                        ))}
                      </nav>
                      {!operations.length && (
                        <p className="sidebar-hint">No operations yet.</p>
                      )}
                      {operations.length > 0 && !filtered.length && (
                        <div className="sidebar-hint">
                          No matching operations.
                          <button
                            className="text-button"
                            onClick={() => setQuery('')}
                          >
                            Clear search
                          </button>
                        </div>
                      )}
                      <button
                        className="add-operation"
                        disabled={locked}
                        onClick={startOperation}
                      >
                        <Plus size={16} /> Add operation
                      </button>
                    </>
                  )}
                  {navTab === 'paths' && async && (
                    <>
                      <h2 className="sidebar-heading">
                        Channels
                        <span className="section-count">
                          {Object.keys(document.channels ?? {}).length}
                        </span>
                      </h2>
                      <nav
                        className="operation-list"
                        aria-label="Channel navigation"
                      >
                        {Object.keys(document.channels ?? {}).map((name) => (
                          <button
                            key={name}
                            className={`nav-item ${selected === `channel ${name}` ? 'selected' : ''}`}
                            onClick={() => setSelected(`channel ${name}`)}
                          >
                            <code>{name}</code>
                          </button>
                        ))}
                      </nav>
                    </>
                  )}
                  {navTab === 'components' && (
                    <>
                      {(async
                        ? asyncComponentCategories
                        : componentCategories
                      ).map((key) => (
                        <button
                          className={`section-nav ${componentCategory === key ? 'selected' : ''}`}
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
                          <span className="section-count">
                            {isObject(components[key])
                              ? Object.keys(components[key]).length
                              : 0}
                          </span>
                        </button>
                      ))}
                    </>
                  )}
                  {locked && (
                    <p className="sidebar-hint">
                      {dirty
                        ? 'Apply your source changes to continue visual editing.'
                        : 'Import is in progress.'}
                    </p>
                  )}
                </div>
              </aside>
            )}

            <div className="editor-area">
              {graphVisited && (
                <div hidden={view !== 'graph'}>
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
                className="visual-editor"
                hidden={view !== 'design'}
              >
                {dirty && (
                  <div className="inline-notice">
                    Your source has unapplied changes.{' '}
                    <button
                      className="text-button"
                      onClick={() => setView('source')}
                    >
                      Open Source to apply them
                    </button>
                  </div>
                )}
                <fieldset disabled={locked} className="editor-fieldset">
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
                      document={document}
                      onChange={updateDocument}
                    />
                  ) : selected?.startsWith('path ') && !adding ? (
                    <>
                      <h2>{selected.slice(5)}</h2>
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
                      <h2 className="content-title">Add an operation</h2>
                      <form onSubmit={createOperation} className="form-section">
                        <label>
                          HTTP method
                          <select name="method">
                            {methods.map((method) => (
                              <option key={method} value={method}>
                                {method.toUpperCase()}
                              </option>
                            ))}
                          </select>
                        </label>
                        <label>
                          Path
                          <input
                            name="path"
                            list="path-suggestions"
                            autoComplete="off"
                            autoFocus
                            placeholder="/resources/{id}"
                            required
                            aria-describedby="path-hint"
                          />
                        </label>
                        <datalist id="path-suggestions">
                          {suggestPaths(document).map((path) => (
                            <option key={path} value={path} />
                          ))}
                        </datalist>
                        <p id="path-hint" className="muted small">
                          Wrap path parameters in braces, for example{' '}
                          <code>{'{id}'}</code>.
                        </p>
                        <div className="form-actions">
                          <button
                            type="button"
                            onClick={() => setAdding(false)}
                          >
                            Cancel
                          </button>
                          <button type="submit" className="primary">
                            <Plus size={15} /> Add operation
                          </button>
                        </div>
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
                      <h2 className="content-title">Details</h2>
                      <section className="metadata-form">
                        <div className="metadata-row">
                          <label>
                            <span className="field-caption">Title</span>
                            <div>
                              <input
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
                              {titleError && (
                                <small
                                  id="api-title-hint"
                                  className="field-error"
                                  role="alert"
                                >
                                  Enter a title.
                                </small>
                              )}
                            </div>
                          </label>
                          <label>
                            <span className="field-caption">Version</span>
                            <div>
                              <input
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
                                className="mono"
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
                              {versionError && (
                                <small
                                  id="api-version-hint"
                                  className="field-error"
                                  role="alert"
                                >
                                  Enter a version, for example 1.0.0.
                                </small>
                              )}
                            </div>
                          </label>
                        </div>
                        <div className="description-field">
                          <label
                            htmlFor="api-description"
                            className="field-caption"
                          >
                            Description <span>(optional)</span>
                          </label>
                          <div>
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
                            <small id="api-description-hint">Markdown</small>
                          </div>
                        </div>
                        <details
                          className="advanced-details"
                          open={
                            Boolean(document.info.termsOfService || logo.url) ||
                            undefined
                          }
                        >
                          <summary>
                            More details <span>Terms of service, logo</span>
                          </summary>
                          <div className="advanced-fields">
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
                            <label>
                              <span className="field-caption">
                                Terms of service <span>(optional)</span>
                              </span>
                              <div>
                                <input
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
                              </div>
                            </label>
                            <label>
                              <span className="field-caption">
                                Logo URL <span>(optional)</span>
                              </span>
                              <div>
                                <input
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
                              </div>
                            </label>
                          </div>
                        </details>
                      </section>
                      <section className="overview-next">
                        <span>
                          {operationCount
                            ? `${operationCount} operation${operationCount === 1 ? '' : 's'}`
                            : 'No operations yet'}
                        </span>
                        <button onClick={startOperation}>
                          <Plus size={16} /> Add operation
                        </button>
                      </section>
                    </>
                  )}
                </fieldset>
                {diagnostics.length > 0 && (
                  <button
                    className="validation-summary has-issues"
                    onClick={() => setView('validation')}
                  >
                    <span>
                      {diagnostics.length} issue
                      {diagnostics.length === 1 ? '' : 's'} found
                    </span>
                    <ChevronRight size={15} />
                  </button>
                )}
              </main>

              <section
                id="validation-editor"
                tabIndex={-1}
                className="checks validation-page"
                hidden={view !== 'validation'}
              >
                <h2 className="content-title">Checks</h2>
                {dirty && (
                  <div className="inline-notice">
                    Results reflect the last applied source.{' '}
                    <button
                      className="text-button"
                      onClick={() => setView('source')}
                    >
                      Review source changes
                    </button>
                  </div>
                )}
                <p className="validation-scope">
                  Titles, versions, path parameters, response descriptions,
                  status codes, and duplicate operation IDs.
                </p>
                {diagnostics.length ? (
                  <ul>
                    {diagnostics.map((issue, index) => (
                      <li key={index}>
                        <code>{issue.location}</code>
                        <span>{issue.message}</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="check-success">
                    <Check size={18} /> No issues
                  </p>
                )}
                <SpecificationChecks document={document} />
              </section>

              <section
                id="source-editor"
                tabIndex={-1}
                className="source-pane"
                hidden={view !== 'source'}
                aria-label="Source editor"
              >
                <div className="source-toolbar">
                  <div className="format-toggle" aria-label="Source format">
                    {(['yaml', 'json'] as Format[]).map((item) => (
                      <button
                        key={item}
                        disabled={importing}
                        aria-pressed={format === item}
                        onClick={() => changeFormat(item)}
                      >
                        {item.toUpperCase()}
                      </button>
                    ))}
                  </div>
                  <button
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
                  </button>
                  <span className="completion-hint">
                    Ctrl+Space for suggestions
                  </span>
                  {dirty && (
                    <span className="source-draft">Unapplied changes</span>
                  )}
                  <button
                    className={dirty ? 'primary' : ''}
                    disabled={!dirty || importing}
                    onClick={applySource}
                  >
                    Apply source
                  </button>
                </div>
                <div className="code-container">
                  <EditorBoundary
                    source={source}
                    onChange={changeSource}
                    readOnly={importing}
                  >
                    <Suspense
                      fallback={
                        <div className="editor-loading" role="status">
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
          <footer className="statusbar">
            <span className="status-message" role="status">
              {notice}
            </span>
            <span className="app-version">v{version}</span>
          </footer>
        </div>
      </div>
    </div>
  );
}
