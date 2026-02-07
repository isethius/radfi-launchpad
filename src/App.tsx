import { useState, useCallback, useEffect, useRef, Suspense, lazy } from 'react';
import { Rocket, Send, Settings, Coins, BarChart3 } from 'lucide-react';
import { Header } from './components/Header';
import { WalletConnect } from './components/WalletConnect';
import { ConsoleOutput } from './components/ConsoleOutput';
import { ErrorBoundary } from './components/ErrorBoundary';
import { useWallet } from './hooks/useWallet';
import { useRadFiAuth } from './hooks/useRadFiAuth';
import { useEtch } from './hooks/useEtch';
import { DEFAULT_FLYWHEEL_CONFIG } from './services/affiliateFees';
import type { TabType, ConsoleMessage, FlywheelConfig as FlywheelConfigType, LaunchConfig } from './types';
import './index.css';

// Lazy load heavy tab components for code splitting
const LaunchpadForm = lazy(() => import('./components/LaunchpadForm').then(m => ({ default: m.LaunchpadForm })));
const AirdropTool = lazy(() => import('./components/AirdropTool').then(m => ({ default: m.AirdropTool })));
const FlywheelConfig = lazy(() => import('./components/FlywheelConfig').then(m => ({ default: m.FlywheelConfig })));
const TokenList = lazy(() => import('./components/TokenList').then(m => ({ default: m.TokenList })));
const TradingDashboard = lazy(() => import('./components/TradingDashboard').then(m => ({ default: m.TradingDashboard })));

// Loading fallback for lazy-loaded components
function TabLoader() {
  return (
    <div className="max-w-2xl mx-auto">
      <div className="bg-bg-secondary rounded-xl border border-accent/30 p-8">
        <div className="flex items-center justify-center gap-3">
          <div className="w-5 h-5 border-2 border-accent/30 border-t-accent rounded-full animate-spin" />
          <span className="text-text-secondary">Loading...</span>
        </div>
      </div>
    </div>
  );
}

function App() {
  const {
    wallet,
    isConnecting,
    error: walletError,
    connect,
    disconnect,
    isInstalled,
    installWallet,
  } = useWallet();

  const {
    isAuthenticated,
    isAuthenticating,
    error: authError,
    authenticate,
    logout,
  } = useRadFiAuth();

  const {
    isLaunching,
    progress,
    progressDetail,
    result,
    error: launchError,
    launch,
    validateName,
    formatName,
  } = useEtch();

  const [activeTab, setActiveTab] = useState<TabType>('launch');
  const [consoleMessages, setConsoleMessages] = useState<ConsoleMessage[]>([]);
  const [consoleExpanded, setConsoleExpanded] = useState(false);
  const [flywheelConfig, setFlywheelConfig] = useState<FlywheelConfigType>(DEFAULT_FLYWHEEL_CONFIG);
  const [airdropEnabled, setAirdropEnabled] = useState(false);

  // Add message to console
  const addConsoleMessage = useCallback((
    type: ConsoleMessage['type'],
    message: string
  ) => {
    setConsoleMessages(prev => [
      ...prev,
      {
        id: `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
        timestamp: new Date(),
        type,
        message,
      },
    ]);
  }, []);

  // Clear console
  const clearConsole = useCallback(() => {
    setConsoleMessages([]);
  }, []);

  // Handle wallet connection
  const handleConnect = useCallback(async () => {
    addConsoleMessage('info', 'Connecting to Xverse wallet...');
    try {
      await connect();
      addConsoleMessage('success', 'Wallet connected successfully');
    } catch {
      addConsoleMessage('error', 'Failed to connect wallet');
    }
  }, [connect, addConsoleMessage]);

  // Handle disconnect
  const handleDisconnect = useCallback(() => {
    disconnect();
    logout();
    addConsoleMessage('info', 'Wallet disconnected');
  }, [disconnect, logout, addConsoleMessage]);

  // Track authentication attempt to prevent duplicate calls
  const authAttemptedRef = useRef(false);

  // Auto-authenticate when wallet connects
  useEffect(() => {
    if (wallet?.connected && !isAuthenticated && !isAuthenticating && !authAttemptedRef.current) {
      authAttemptedRef.current = true;
      authenticate(wallet).then((success) => {
        if (success) {
          addConsoleMessage('success', 'Authenticated with RadFi');
        } else {
          addConsoleMessage('error', 'Authentication failed - ' + (authError || 'Unknown error'));
        }
      });
    }

    // Reset ref when wallet disconnects
    if (!wallet?.connected) {
      authAttemptedRef.current = false;
    }
  }, [wallet, isAuthenticated, isAuthenticating, authenticate, authError, addConsoleMessage]);

  // Track logged wallet errors to prevent duplicate messages
  const lastWalletErrorRef = useRef<string | null>(null);

  // Log errors (deferred to avoid synchronous setState in effect)
  useEffect(() => {
    if (walletError && walletError !== lastWalletErrorRef.current) {
      lastWalletErrorRef.current = walletError;
      // Defer setState to avoid synchronous call within effect
      queueMicrotask(() => {
        addConsoleMessage('error', walletError);
      });
    }

    // Reset when error clears
    if (!walletError) {
      lastWalletErrorRef.current = null;
    }
  }, [walletError, addConsoleMessage]);

  // Handle token launch
  const handleLaunch = useCallback(async (config: LaunchConfig) => {
    addConsoleMessage('info', `Launching token: ${config.runeName}`);
    addConsoleMessage('info', `Fee tier: ${config.feeTier / 10000}%, LP allocation: ${config.lpAllocation * 100}%`);

    const result = await launch(config);

    if (result.success) {
      addConsoleMessage('success', `Token launched! Rune ID: ${result.runeId}`);
      if (result.txId) {
        addConsoleMessage('info', `Transaction: ${result.txId}`);
      }

      // Handle post-launch airdrop if enabled
      if (airdropEnabled) {
        addConsoleMessage('info', 'Airdrop enabled - switch to Airdrop tab to configure');
      }
    } else {
      addConsoleMessage('error', `Launch failed: ${result.error}`);
    }
  }, [launch, airdropEnabled, addConsoleMessage]);

  // Tab content
  const renderTabContent = () => {
    // Tokens tab - works without wallet
    if (activeTab === 'tokens') {
      return (
        <Suspense fallback={<TabLoader />}>
          <TokenList />
        </Suspense>
      );
    }

    // Trading tab - works without wallet (shows connect prompt inside components)
    if (activeTab === 'trading') {
      return (
        <Suspense fallback={<TabLoader />}>
          <TradingDashboard />
        </Suspense>
      );
    }

    // Other tabs require wallet connection
    if (!wallet?.connected) {
      return (
        <WalletConnect
          onConnect={handleConnect}
          onInstall={installWallet}
          isInstalled={isInstalled}
          isConnecting={isConnecting}
          error={walletError}
        />
      );
    }

    // Lazy-loaded tab components wrapped in Suspense
    return (
      <Suspense fallback={<TabLoader />}>
        {activeTab === 'launch' && (
          <LaunchpadForm
            wallet={wallet}
            onLaunch={handleLaunch}
            isLaunching={isLaunching}
            progress={progress}
            progressDetail={progressDetail}
            result={result}
            error={launchError}
            onValidateName={validateName}
            onFormatName={formatName}
            flywheelConfig={flywheelConfig}
            onFlywheelChange={setFlywheelConfig}
            airdropEnabled={airdropEnabled}
            onAirdropToggle={setAirdropEnabled}
          />
        )}
        {activeTab === 'airdrop' && <AirdropTool />}
        {activeTab === 'flywheel' && (
          <FlywheelConfig
            config={flywheelConfig}
            onChange={setFlywheelConfig}
          />
        )}
      </Suspense>
    );
  };

  const tabs: { id: TabType; label: string; icon: React.ReactNode }[] = [
    { id: 'launch', label: 'Create Token', icon: <Rocket className="w-4 h-4" /> },
    { id: 'airdrop', label: 'Airdrop Tool', icon: <Send className="w-4 h-4" /> },
    { id: 'trading', label: 'Trading', icon: <BarChart3 className="w-4 h-4" /> },
    { id: 'flywheel', label: 'Flywheel', icon: <Settings className="w-4 h-4" /> },
    { id: 'tokens', label: 'My Tokens', icon: <Coins className="w-4 h-4" /> },
  ];

  return (
    <div className="min-h-screen bg-bg-primary text-text-primary relative">
      {/* Global Casino Background */}
      <div className="casino-bg" />
      <div className="casino-grid" />

      <Header
        wallet={wallet}
        isAuthenticated={isAuthenticated}
        onConnect={handleConnect}
        onDisconnect={handleDisconnect}
        isConnecting={isConnecting || isAuthenticating}
      />

      {/* Tab Navigation - Always visible */}
      {/* Tab Navigation - Always visible */}
      <nav className="border-b border-white/5 bg-black/20 backdrop-blur-md sticky top-[73px] z-40">
        <div className="max-w-7xl mx-auto px-4 py-2">
          <div className="flex justify-center">
            <div className="tabs-casino overflow-x-auto whitespace-nowrap scrollbar-hide max-w-[90vw] md:max-w-none mx-auto no-scrollbar">
              {tabs.map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`tab-casino flex items-center gap-2 shrink-0 ${activeTab === tab.id ? 'active' : ''}`}
                >
                  {tab.icon}
                  {tab.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </nav>

      {/* Main Content */}
      <main className={`py-8 px-4 ${consoleExpanded ? 'pb-72' : 'pb-20'}`}>
        <ErrorBoundary>
          {renderTabContent()}
        </ErrorBoundary>
      </main>

      {/* Console Output */}
      <ConsoleOutput
        messages={consoleMessages}
        isExpanded={consoleExpanded}
        onToggle={() => setConsoleExpanded(!consoleExpanded)}
        onClear={clearConsole}
      />
    </div>
  );
}

export default App;
