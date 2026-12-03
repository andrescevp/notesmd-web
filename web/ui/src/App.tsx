import {
  QueryClient,
  QueryClientProvider,
  useIsFetching,
  useQueryClient,
} from "@tanstack/react-query";
import { useCallback, useEffect, useMemo, useState } from "react";
import { BrowserRouter, useLocation, useNavigate } from "react-router-dom";
import { useDailyNote, useHealth, useVaults } from "./api/hooks";
import { CreateNoteDialog } from "./components/CreateNoteDialog";
import type { EmptyMainStatus } from "./components/EmptyMain";
import { Header } from "./components/Header";
import { MainPane } from "./components/MainPane";
import { NoticeBar } from "./components/NoticeBar";
import { SearchBar } from "./components/SearchBar";
import { Sidebar } from "./components/Sidebar";
import { TreePanel } from "./components/TreePanel";
import { parseRoute, routeUrl } from "./lib/routes";
import { useTheme } from "./lib/theme";
import { useRouteNavigation } from "./lib/use-route-navigation";
import { canWrite, type WriteState } from "./lib/write-state";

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

/** The vault list decides whether a URL vault is real and which one is default. */
function resolveVault(
  routeVault: string | null,
  vaults: { name: string }[] | undefined,
  defaultName: string | undefined,
): { vault: string | null; known: boolean } {
  const list = vaults ?? [];
  const known = routeVault !== null && list.some((entry) => entry.name === routeVault);
  const fallback = list.find((entry) => entry.name === defaultName)?.name ?? list[0]?.name ?? null;
  return { vault: known ? routeVault : fallback, known };
}

export function AppShell() {
  const location = useLocation();
  const navigate = useNavigate();
  const route = useMemo(
    () => parseRoute(location.pathname, location.search),
    [location.pathname, location.search],
  );

  const [dialogOpen, setDialogOpen] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const { theme, toggleTheme } = useTheme();
  const health = useHealth();
  const vaults = useVaults();
  const vaultList = vaults.data?.vaults ?? [];
  const { vault, known: vaultKnown } = resolveVault(
    route.vault,
    vaults.data?.vaults,
    vaults.data?.default,
  );
  const defaultVault =
    vaultList.find((entry) => entry.name === vaults.data?.default)?.name ??
    vaultList[0]?.name ??
    null;

  // One replace, never a push: the back button keeps the user's real history
  // instead of stepping through redirects. A known vault deep link keeps its
  // note/file/search sub-route.
  useEffect(() => {
    if (!vaults.data || vaultKnown || !defaultVault) {
      return;
    }
    navigate(routeUrl(route, defaultVault), { replace: true });
  }, [defaultVault, navigate, route, vaultKnown, vaults.data]);

  const navigation = useRouteNavigation(route, vault, () => {
    setSidebarOpen(false);
    setNotice(null);
  });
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

  const emptyStatus: EmptyMainStatus =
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
        graphActive={route.kind === "graph"}
        onToggleGraph={navigation.toggleGraph}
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
          onSelectVault={navigation.selectVault}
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
            path={navigation.currentFolder}
            activeNote={route.kind === "note" ? route.path : null}
            activeFile={route.kind === "file" ? route.path : null}
            onNavigate={navigation.navigateFolder}
            onOpenNote={navigation.openNote}
            onOpenFile={navigation.openFileEntry}
          />
        </Sidebar>

        <main id="main-content" className="flex min-w-0 flex-1 flex-col">
          <div className="shrink-0 border-b border-border px-4 py-3 md:px-8">
            <SearchBar
              value={navigation.searchInput}
              active={route.kind === "search"}
              disabled={vault === null}
              onChange={navigation.setSearchInput}
              onSubmit={navigation.submitSearch}
              onClear={navigation.clearSearch}
            />
          </div>

          {notice ? <NoticeBar message={notice} onDismiss={() => setNotice(null)} /> : null}

          <div
            className={
              route.kind === "graph"
                ? "min-h-0 flex-1 overflow-hidden"
                : "min-h-0 flex-1 overflow-y-auto"
            }
          >
            <MainPane
              vault={vault}
              route={route}
              writeEnabled={writeEnabled}
              emptyStatus={emptyStatus}
              vaultsError={vaults.error}
              onOpenNote={navigation.openNote}
              onOpenFile={navigation.openFile}
              onPageChange={navigation.changePage}
              onRetryVaults={() => void vaults.refetch()}
              onSaved={(saved) => setNotice(`Saved “${saved}”.`)}
            />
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
      <BrowserRouter>
        <AppShell />
      </BrowserRouter>
    </QueryClientProvider>
  );
}
