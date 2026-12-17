import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  ExternalLink,
  PanelRightOpen,
  RefreshCw,
  Settings,
} from 'lucide-react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ErrorBoundary } from '@/components/error-boundary';
import { PhoneFrame } from '@/components/phone-frame';
import { SimulatorPanel, type Screen } from '@/components/simulator-panel';
import {
  applyPageLayout,
  revealBlock,
  sendSheetLayout,
  type SheetCommand,
} from '@/frame-layout';
import {
  defaultLayoutFor,
  layoutFromSearch,
  layoutToSearch,
  type BlockId,
  type LayoutConfig,
} from '@/layout-config';
import { frameNameFor, type TokenId } from '@/tokens';
import { waitForTradingViewChart } from '@/trading-view-chart';
import { Toaster } from '@/components/ui/toaster';
import { TooltipProvider } from '@/components/ui/tooltip';
import NotFound from '@/pages/not-found';
import { Route, Switch, useLocation, Router as WouterRouter } from 'wouter';

const queryClient = new QueryClient();

/** Wide enough for the phone and the panel side by side. */
const DOCK_QUERY = '(min-width: 860px)';

function useMediaQuery(query: string) {
  const [matches, setMatches] = useState(
    () => window.matchMedia(query).matches,
  );
  useEffect(() => {
    const media = window.matchMedia(query);
    const update = () => setMatches(media.matches);
    update();
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, [query]);
  return matches;
}

function SimulatorPage() {
  const previewRef = useRef<HTMLElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<HTMLIFrameElement>(null);
  const deviceRef = useRef<HTMLDivElement>(null);
  const chartCleanupRef = useRef<(() => void) | undefined>(undefined);
  const dragMovedRef = useRef(false);
  const dragStateRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    startLeft: number;
    startTop: number;
    scale: number;
    buttonWidth: number;
    buttonHeight: number;
  } | null>(null);
  const [frameKey, setFrameKey] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [hasError, setHasError] = useState(false);
  const docked = useMediaQuery(DOCK_QUERY);
  const [panelHidden, setPanelHidden] = useState(
    () => new URLSearchParams(window.location.search).get('panel') === '0',
  );
  const [drawerOpen, setDrawerOpen] = useState(false);
  const panelOpen = docked ? !panelHidden : drawerOpen;
  const [config, setConfig] = useState<LayoutConfig>(() =>
    layoutFromSearch(window.location.search),
  );
  const configRef = useRef(config);
  const contentByTokenRef = useRef<
    Partial<Record<TokenId, LayoutConfig['content']>>
  >({});
  const [pageReady, setPageReady] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [sheetCommand, setSheetCommand] = useState<SheetCommand>({
    open: false,
    n: 0,
  });
  const sheetCommandRef = useRef(sheetCommand);
  const [desktopScale, setDesktopScale] = useState(1);
  const [floatingPosition, setFloatingPosition] = useState<{
    left: number;
    top: number;
  } | null>(null);
  const iframeSrc = `${import.meta.env.BASE_URL}quick-swap-simulator.html`;

  const refreshSimulator = () => {
    setIsLoading(true);
    setHasError(false);
    setPageReady(false);
    setSheetOpen(false);
    setSheetCommand((command) => ({ open: false, n: command.n + 1 }));
    setFrameKey((current) => current + 1);
  };

  const openSimulator = () => {
    const params = layoutToSearch(config);
    params.set('panel', '0');
    window.open(
      `${import.meta.env.BASE_URL}?${params}`,
      '_blank',
      'noopener,noreferrer',
    );
  };

  const showSheet = useCallback((open: boolean) => {
    setSheetCommand((command) => ({ open, n: command.n + 1 }));
  }, []);

  const changeLayout = (patch: Partial<LayoutConfig>, screen: Screen) => {
    setConfig((current) => ({ ...current, ...patch }));
    // Keep the phone on the screen that the setting changes.
    if (docked && screen !== 'keep') showSheet(screen === 'sheet');
  };

  // Reloads the phone, because the whole page belongs to the token.
  const changeToken = (token: TokenId) => {
    if (token === config.token) return;
    contentByTokenRef.current[config.token] = config.content;
    setConfig((current) => ({
      ...current,
      token,
      content:
        contentByTokenRef.current[token] ?? defaultLayoutFor(token).content,
    }));
    refreshSimulator();
  };

  const revealSection = (id: BlockId) => {
    // Wait for the new order to be applied and laid out.
    window.requestAnimationFrame(() =>
      window.requestAnimationFrame(() => {
        if (frameRef.current) revealBlock(frameRef.current, id);
      }),
    );
  };

  const startDraggingSettings = (
    event: React.PointerEvent<HTMLButtonElement>,
  ) => {
    const device = deviceRef.current;
    if (!device || (event.pointerType === 'mouse' && event.button !== 0))
      return;

    event.preventDefault();
    const deviceRect = device.getBoundingClientRect();
    const buttonRect = event.currentTarget.getBoundingClientRect();
    const scale = deviceRect.width / Math.max(1, device.offsetWidth);
    const buttonWidth = buttonRect.width / scale;
    const buttonHeight = buttonRect.height / scale;
    const startLeft =
      floatingPosition?.left ?? device.clientWidth - buttonWidth - 16;
    const startTop =
      floatingPosition?.top ?? device.clientHeight - buttonHeight - 92;

    dragMovedRef.current = false;
    dragStateRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      startLeft,
      startTop,
      scale,
      buttonWidth,
      buttonHeight,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const moveSettings = (event: React.PointerEvent<HTMLButtonElement>) => {
    const device = deviceRef.current;
    const drag = dragStateRef.current;
    if (!device || !drag || event.pointerId !== drag.pointerId) return;

    const deltaX = (event.clientX - drag.startX) / drag.scale;
    const deltaY = (event.clientY - drag.startY) / drag.scale;
    if (!dragMovedRef.current && Math.hypot(deltaX, deltaY) <= 8) return;

    dragMovedRef.current = true;
    const maxLeft = Math.max(8, device.clientWidth - drag.buttonWidth - 8);
    const maxTop = Math.max(8, device.clientHeight - drag.buttonHeight - 8);
    setFloatingPosition({
      left: Math.min(Math.max(8, drag.startLeft + deltaX), maxLeft),
      top: Math.min(Math.max(8, drag.startTop + deltaY), maxTop),
    });
  };

  const stopDraggingSettings = (
    event: React.PointerEvent<HTMLButtonElement>,
  ) => {
    if (dragStateRef.current?.pointerId !== event.pointerId) return;
    dragStateRef.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  };

  const toggleSettings = () => {
    if (dragMovedRef.current) {
      dragMovedRef.current = false;
      return;
    }
    setDrawerOpen((open) => !open);
  };

  useEffect(
    () => () => {
      chartCleanupRef.current?.();
    },
    [],
  );

  useEffect(() => {
    configRef.current = config;
    sheetCommandRef.current = sheetCommand;
    if (!isLoading && frameRef.current) {
      sendSheetLayout(frameRef.current, config, sheetCommand);
    }
  }, [config, sheetCommand, isLoading]);

  useEffect(() => {
    if (pageReady && frameRef.current) {
      applyPageLayout(frameRef.current, config);
    }
  }, [config, pageReady]);

  // The address always describes the current layout, so it can be shared.
  useEffect(() => {
    const params = layoutToSearch(config);
    if (panelHidden) params.set('panel', '0');
    const search = params.toString();
    window.history.replaceState(
      window.history.state,
      '',
      `${window.location.pathname}${search ? `?${search}` : ''}${window.location.hash}`,
    );
  }, [config, panelHidden]);

  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (
        event.source === frameRef.current?.contentWindow &&
        event.data?.type === 'quick-swap-sheet-state'
      ) {
        setSheetOpen(Boolean(event.data.open));
      }
    };
    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, []);

  useEffect(() => {
    if (docked || !drawerOpen) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setDrawerOpen(false);
    };
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [docked, drawerOpen]);

  useEffect(() => {
    const mediaQuery = window.matchMedia('(min-width: 640px)');
    const updateScale = () => {
      const preview = previewRef.current;
      const stage = stageRef.current;

      if (!preview || !stage || !mediaQuery.matches) {
        setDesktopScale(1);
        return;
      }

      const viewportHeight =
        window.visualViewport?.height || window.innerHeight;
      const viewportWidth = preview.clientWidth || window.innerWidth;
      const desktopPadding = 32;
      const availableHeight = Math.max(1, viewportHeight - desktopPadding);
      const availableWidth = Math.max(1, viewportWidth - desktopPadding);
      const naturalStageHeight = Math.max(1, stage.scrollHeight);
      const naturalStageWidth = Math.max(1, stage.scrollWidth);
      setDesktopScale(() =>
        Math.min(
          1,
          availableHeight / naturalStageHeight,
          availableWidth / naturalStageWidth,
        ),
      );
    };

    updateScale();
    const resizeObserver = new ResizeObserver(updateScale);
    if (previewRef.current) resizeObserver.observe(previewRef.current);
    if (stageRef.current) resizeObserver.observe(stageRef.current);
    window.addEventListener('resize', updateScale);
    window.visualViewport?.addEventListener('resize', updateScale);
    mediaQuery.addEventListener('change', updateScale);

    return () => {
      resizeObserver.disconnect();
      window.removeEventListener('resize', updateScale);
      window.visualViewport?.removeEventListener('resize', updateScale);
      mediaQuery.removeEventListener('change', updateScale);
    };
  }, []);

  const panel = (
    <SimulatorPanel
      config={config}
      onChange={changeLayout}
      onTokenChange={changeToken}
      onReveal={revealSection}
      onReset={() => {
        setConfig(defaultLayoutFor(config.token));
        showSheet(false);
      }}
      sheetOpen={sheetOpen}
      onSheetOpenChange={showSheet}
      onRestart={refreshSimulator}
      onOpenExternal={openSimulator}
      onClose={() => (docked ? setPanelHidden(true) : setDrawerOpen(false))}
      docked={docked}
    />
  );

  return (
    <div className="flex h-full bg-[#0a0a0a] font-sans">
      <main
        ref={previewRef}
        className="min-w-0 flex-1 min-h-[100dvh] overflow-x-hidden bg-[#0a0a0a] flex flex-col items-center justify-center relative font-sans sm:h-[100dvh] sm:min-h-0 sm:overflow-hidden sm:p-4"
      >
        {/* Subtle background glow for desktop presentation */}
        <div className="hidden absolute inset-0 overflow-hidden pointer-events-none selection:bg-transparent">
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] bg-gradient-to-tr from-primary/5 to-accent/5 rounded-full blur-3xl opacity-50" />
        </div>

        <div
          ref={stageRef}
          className="relative z-10 flex flex-col items-center gap-8 w-full sm:w-auto h-[100dvh] sm:h-auto"
          style={{
            transform: `scale(${desktopScale})`,
            transformOrigin: 'center center',
          }}
        >
          <PhoneFrame screenRef={deviceRef} theme={config.theme}>
            {isLoading && !hasError && (
              <div className="absolute inset-0 z-10 flex flex-col items-center justify-center space-y-4">
                <div className="h-6 w-6 animate-spin rounded-full border-[3px] border-primary/20 border-t-primary" />
              </div>
            )}

            {hasError ? (
              <div className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-black px-6 text-center">
                <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-destructive/10 text-destructive">
                  <RefreshCw className="h-6 w-6" aria-hidden="true" />
                </div>
                <h2 className="text-lg font-bold text-foreground">
                  Simulator Unavailable
                </h2>
                <p className="mt-2 text-sm text-muted-foreground">
                  Could not load the interactive experience.
                </p>
                <button
                  type="button"
                  onClick={refreshSimulator}
                  className="mt-6 inline-flex h-10 items-center gap-2 rounded-full bg-primary px-6 text-sm font-semibold text-primary-foreground transition hover:opacity-90"
                >
                  Try Again
                </button>
              </div>
            ) : (
              <iframe
                key={frameKey}
                name={frameNameFor(config.token)}
                ref={frameRef}
                src={iframeSrc}
                title="Quick Swap Simulator"
                // Matching schemes avoid a white flash behind the frame.
                style={{ colorScheme: config.theme }}
                className={`flex-1 w-full border-0 transition-opacity duration-700 ${isLoading ? 'opacity-0' : 'opacity-100'}`}
                onLoad={() => {
                  setIsLoading(false);
                  chartCleanupRef.current?.();
                  chartCleanupRef.current = waitForTradingViewChart(
                    frameRef.current!,
                    configRef.current.header,
                    () => setPageReady(true),
                  );
                }}
                onError={() => {
                  setIsLoading(false);
                  setHasError(true);
                }}
                allow="autoplay; clipboard-write; clipboard-read"
              />
            )}

            {!docked && (
              <button
                type="button"
                aria-label={'Open simulator panel'}
                aria-expanded={drawerOpen}
                onPointerDown={startDraggingSettings}
                onPointerMove={moveSettings}
                onPointerUp={stopDraggingSettings}
                onPointerCancel={stopDraggingSettings}
                onClick={toggleSettings}
                className="absolute z-30 flex h-11 w-11 touch-none select-none items-center justify-center rounded-full border border-white/15 bg-[#202225]/95 text-[#BAF24A] shadow-[0_8px_24px_rgba(0,0,0,0.35)] backdrop-blur transition-colors duration-150 hover:bg-[#2a2d30] focus:outline-none focus:ring-2 focus:ring-[#BAF24A]/70"
                style={
                  floatingPosition
                    ? {
                        left: floatingPosition.left,
                        top: floatingPosition.top,
                      }
                    : { right: 16, bottom: 92 }
                }
              >
                <Settings className="h-5 w-5" aria-hidden="true" />
              </button>
            )}
          </PhoneFrame>

          {/* Subtle controls outside the device (out of flow so the phone stays optically centered). The docked panel has its own. */}
          {!docked && (
            <div className="hidden sm:flex absolute left-1/2 top-full mt-8 -translate-x-1/2 items-center gap-4 text-neutral-400">
              <button
                onClick={refreshSimulator}
                className="p-3 rounded-full bg-[#121212] hover:bg-[#1a1a1a] hover:text-white border border-white/5 transition-colors group relative"
                aria-label="Restart Simulator"
              >
                <RefreshCw className="w-4 h-4 transition-transform group-hover:rotate-180 duration-500" />
                <span className="absolute -top-10 left-1/2 -translate-x-1/2 px-2.5 py-1 bg-[#1a1a1a] border border-white/10 text-white text-xs rounded-md opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none whitespace-nowrap shadow-xl">
                  Restart
                </span>
              </button>

              <button
                onClick={openSimulator}
                className="p-3 rounded-full bg-[#121212] hover:bg-[#1a1a1a] hover:text-white border border-white/5 transition-colors group relative"
                aria-label="Open in new tab"
              >
                <ExternalLink className="w-4 h-4 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
                <span className="absolute -top-10 left-1/2 -translate-x-1/2 px-2.5 py-1 bg-[#1a1a1a] border border-white/10 text-white text-xs rounded-md opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none whitespace-nowrap shadow-xl">
                  Open external
                </span>
              </button>
            </div>
          )}
        </div>

        {docked && !panelOpen && (
          <button
            type="button"
            onClick={() => setPanelHidden(false)}
            className="simulator-show-panel absolute right-4 top-4 z-20 flex h-10 items-center gap-2 rounded-xl bg-[#18181B] px-3 text-[13px] font-semibold text-neutral-300 transition-colors hover:bg-[#29292E] hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-white/70"
          >
            <PanelRightOpen className="h-4 w-4" aria-hidden="true" />
            Show panel
          </button>
        )}
      </main>

      {docked && panelOpen && (
        <aside aria-label="Simulator" className="h-[100dvh] w-[340px] shrink-0">
          {panel}
        </aside>
      )}

      {!docked && panelOpen && (
        <aside
          aria-label="Simulator"
          className="fixed inset-x-0 bottom-0 z-40 h-[62dvh] overflow-hidden rounded-t-2xl shadow-[0_-16px_48px_rgba(0,0,0,0.6)] sm:inset-y-0 sm:left-auto sm:h-auto sm:w-[340px] sm:rounded-none"
        >
          {panel}
        </aside>
      )}
    </div>
  );
}

function Router() {
  return (
    <RoutedErrorBoundary>
      <Switch>
        <Route path="/" component={SimulatorPage} />
        <Route component={NotFound} />
      </Switch>
    </RoutedErrorBoundary>
  );
}

function RoutedErrorBoundary({ children }: { children: ReactNode }) {
  const [location] = useLocation();
  return <ErrorBoundary resetKey={location}>{children}</ErrorBoundary>;
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, '')}>
          <Router />
        </WouterRouter>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
