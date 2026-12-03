import {
  QueryClient,
  QueryClientProvider,
  useIsFetching,
  useQueryClient,
} from "@tanstack/react-query";
import { lazy, Suspense, useCallback, useState } from "react";
import { type SearchCall, useDailyNote, useHealth, useVaults } from "./api/hooks";
import type { TreeEntry } from "./api/types";
import { CreateNoteDialog } from "./components/CreateNoteDialog";
import { EmptyMain } from "./components/EmptyMain";
import { FileView } from "./components/FileView";
import { Header } from "./components/Header";
import { NoteView } from "./components/NoteView";
import { NoticeBar } from "./components/NoticeBar";
import { SearchBar } from "./components/SearchBar";
import { SearchResults } from "./components/SearchResults";
import { Sidebar } from "./components/Sidebar";
import { LoadingState } from "./components/StateMessage";
import { TreePanel } from "./components/TreePanel";
import { useTheme } from "./lib/theme";
import { canWrite, type WriteState } from "./lib/write-state";

// The graph view owns the force engine chunk, so it never ships with the note.
const GraphView = lazy(() => import("./components/GraphView"));

type MainView = "note" | "graph";

export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
        refetchOnWindowFocus: false,
        staleTime: 10_000,
      },
    },
  });
}

export function AppShell() {
  const [selectedVault, setSelectedVault] = useState<string | null>(null);
  const [path, setPath] = useState("");
  const [notePath, setNotePath] = useState<string | null>(null);
  const [fileEntry, setFileEntry] = useState<TreeEntry | null>(null);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState<SearchCall | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [view, setView] = useState<MainView>("note");

  const { theme, toggleTheme } = useTheme();
  const health = useHealth();
  const vaults = useVaults();

  const vaultList = vaults.data?.vaults ?? [];
  const vault =
    selectedVault && vaultList.some((entry) => entry.name === selectedVault)
      ? selectedVault
      : vaults.data?.default || vaultList[0]?.name || null;

  const daily = useDailyNote(vault);
  const fetching = useIsFetching();
  const queryClient = useQueryClient();

  const writeState: WriteState = health.isPending
    ? "checking"
    : health.isError
      ? "unknown"
      : health.data?.writeEnabled === true
        ? "enabled"
        : "disabled";
  const writeEnabled = canWrite(writeState);

  const selectVault = (name: string) => {
    setSelectedVault(name);
    setPath("");
    setNotePath(null);
    setFileEntry(null);
    setSearch(null);
    setSearchInput("");
    setNotice(null);
    setView("note");
  };

  const navigate = (next: string) => {
    setPath(next);
    setSidebarOpen(false);
  };

  const openNote = (next: string) => {
    setNotePath(next);
    setFileEntry(null);
    setSearch(null);
    setSidebarOpen(false);
    setNotice(null);
    setView("note");
  };

  const openFileEntry = (entry: TreeEntry) => {
    setFileEntry(entry);
    setNotePath(null);
    setSearch(null);
    setSidebarOpen(false);
    setNotice(null);
    setView("note");
  };

  /** Markdown links only carry a path; build the tree entry the viewer needs. */
  const openFilePath = (next: string) => {
    const name = next.split("/").pop() || next;
    openFileEntry({ name, path: next, type: "file" });
  };

  const submitSearch = () => {
    const query = searchInput.trim();
    if (!query) {
      setSearch(null);
      return;
    }
    setSearch({ query, page: 1 });
    setNotePath(null);
    setFileEntry(null);
    setView("note");
  };

  const clearSearch = () => {
    setSearch(null);
    setSearchInput("");
  };

  const closeDialog = useCallback(() => setDialogOpen(false), []);

  const writeDailyNote = () => {
    daily.mutate(undefined, {
      onSuccess: () => {
        setNotice("Daily note created.");
      },
    });
  };

  const refresh = () => {
    void queryClient.invalidateQueries();
  };

  const emptyStatus =
    vaults.isPending || health.isPending
      ? "loading"
      : vaults.isError
        ? "error"
        : vaultList.length === 0
          ? "no-vaults"
          : "idle";

  return (
    <div className="flex h-dvh flex-col bg-background text-foreground">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-50 focus:rounded-md focus:border focus:border-border focus:bg-background focus:px-3 focus:py-2 focus:text-sm focus:text-foreground"
      >
        Skip to content
      </a>

      <Header
        vaultName={vault}
        writeState={writeState}
        theme={theme}
        refreshing={fetching > 0}
        graphActive={view === "graph"}
        onToggleGraph={() => setView((current) => (current === "graph" ? "note" : "graph"))}
        onToggleTheme={toggleTheme}
        onRefresh={refresh}
        onOpenSidebar={() => setSidebarOpen(true)}
      />

      <div className="flex min-h-0 flex-1">
        <Sidebar
          vaults={vaultList}
          vault={vault}
          vaultsLoading={vaults.isPending}
          vaultsError={vaults.error}
          onRetryVaults={() => void vaults.refetch()}
          onSelectVault={selectVault}
          writeState={writeState}
          onNewNote={() => setDialogOpen(true)}
          onDailyNote={writeDailyNote}
          dailyPending={daily.isPending}
          dailyError={daily.error}
          open={sidebarOpen}
          onClose={() => setSidebarOpen(false)}
        >
          <TreePanel
            vault={vault}
            path={path}
            activeNote={notePath}
            activeFile={fileEntry?.path ?? null}
            onNavigate={navigate}
            onOpenNote={openNote}
            onOpenFile={openFileEntry}
          />
        </Sidebar>

        <main id="main-content" className="flex min-w-0 flex-1 flex-col">
          <div className="shrink-0 border-b border-border px-4 py-3 md:px-8">
            <SearchBar
              value={searchInput}
              active={search !== null}
              disabled={vault === null}
              onChange={setSearchInput}
              onSubmit={submitSearch}
              onClear={clearSearch}
            />
          </div>

          {notice ? <NoticeBar message={notice} onDismiss={() => setNotice(null)} /> : null}

          <div
            className={
              view === "graph" ? "min-h-0 flex-1 overflow-hidden" : "min-h-0 flex-1 overflow-y-auto"
            }
          >
            {view === "graph" && vault ? (
              <Suspense
                fallback={
                  <div className="p-6">
                    <LoadingState label="Loading graph view" />
                  </div>
                }
              >
                <GraphView vault={vault} onOpenNote={openNote} />
              </Suspense>
            ) : search && vault ? (
              <SearchResults
                vault={vault}
                call={search}
                onPageChange={(page) =>
                  setSearch((current) => (current ? { ...current, page } : current))
                }
                onOpenNote={openNote}
              />
            ) : fileEntry && vault ? (
              <FileView vault={vault} entry={fileEntry} />
            ) : notePath && vault ? (
              <NoteView
                key={notePath}
                vault={vault}
                path={notePath}
                writeEnabled={writeEnabled}
                onOpenNote={openNote}
                onOpenFile={openFilePath}
                onSaved={(saved) => setNotice(`Saved “${saved}”.`)}
              />
            ) : (
              <EmptyMain
                status={emptyStatus}
                error={vaults.error}
                onRetry={() => void vaults.refetch()}
              />
            )}
          </div>
        </main>
      </div>

      {dialogOpen && vault ? (
        <CreateNoteDialog
          vault={vault}
          writeEnabled={writeEnabled}
          onClose={closeDialog}
          onCreated={(createdName) => {
            setDialogOpen(false);
            setNotice(`Created “${createdName}”.`);
          }}
        />
      ) : null}
    </div>
  );
}

export function App() {
  const [queryClient] = useState(createQueryClient);
  return (
    <QueryClientProvider client={queryClient}>
      <AppShell />
    </QueryClientProvider>
  );
}
