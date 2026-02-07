/**
 * MarketMakerConfig Component
 *
 * Configuration and management interface for market maker positions.
 * Displays earnings, APY, and position management.
 */

import { useState, useEffect } from 'react';
import {
    Droplets,
    Play,
    Square,
    RefreshCw,
    TrendingUp,
    Percent,
    ChevronDown,
    AlertCircle,
    DollarSign,
    PieChart
} from 'lucide-react';
import { useTradingWallet } from '../hooks/useTradingWallet';
import { useTokens } from '../hooks/useTokens';
import {
    createMarketMaker,
    startMarketMaker,
    stopMarketMaker,
    getActiveMarketMakers,
    getAllMarketMakers,
    getMMStrategyName,
    getMMStrategyDescription,
    formatAPY,
    type MarketMaker,
    type MarketMakerConfig as MMConfig,
    type MMStrategy
} from '../services/marketMakerService';
import { formatBotBtcAmount } from '../services/volumeBotService';
import { playSound, playSuccessFanfare } from '../utils/audioService';

const STRATEGIES: MMStrategy[] = ['constant-spread', 'dynamic-spread', 'inventory-balanced'];

export function MarketMakerPanel() {
    const { wallet, balance } = useTradingWallet();
    const { tokens } = useTokens();

    // State
    const [marketMakers, setMarketMakers] = useState<MarketMaker[]>([]);
    const [selectedMM, setSelectedMM] = useState<MarketMaker | null>(null);
    const [isLoading, setIsLoading] = useState(false);
    const [isCreating, setIsCreating] = useState(false);
    const [error, setError] = useState<string | null>(null);

    // Form state
    const [tokenId, setTokenId] = useState('');
    const [depositBtc, setDepositBtc] = useState('0.001');
    const [depositToken, setDepositToken] = useState('1000');
    const [spreadBps, setSpreadBps] = useState('50'); // 0.5%
    const [rebalanceThreshold, setRebalanceThreshold] = useState('20');
    const [strategy, setStrategy] = useState<MMStrategy>('constant-spread');
    const [maxPosition, setMaxPosition] = useState('10');
    const [showAdvanced, setShowAdvanced] = useState(false);

    const selectedToken = tokens.find(t => t.runeId === tokenId);
    const availableBtc = balance?.btcBalance || 0;

    // Load market makers
    useEffect(() => {
        loadMarketMakers();
    }, []);

    const loadMarketMakers = async () => {
        setIsLoading(true);
        try {
            const result = await getActiveMarketMakers();
            if (result.success && result.marketMakers) {
                setMarketMakers(result.marketMakers);
            } else {
                setMarketMakers(getAllMarketMakers());
            }
        } catch {
            setMarketMakers(getAllMarketMakers());
        } finally {
            setIsLoading(false);
        }
    };

    const handleCreate = async () => {
        if (!tokenId || !selectedToken) return;

        setIsCreating(true);
        setError(null);

        const config: MMConfig = {
            tokenId,
            tokenSymbol: selectedToken.symbol || selectedToken.runeName,
            depositBtcSats: Math.floor(parseFloat(depositBtc) * 100_000_000),
            depositTokenAmount: depositToken,
            spreadBps: parseInt(spreadBps),
            rebalanceThreshold: parseInt(rebalanceThreshold),
            strategy,
            maxPositionSize: parseInt(maxPosition),
        };

        try {
            const result = await createMarketMaker(config);
            if (result.success && result.marketMaker) {
                setMarketMakers(prev => [...prev, result.marketMaker!]);
                setSelectedMM(result.marketMaker);
                playSound('deposit');
                // Reset form
                setTokenId('');
                setDepositBtc('0.001');
                setDepositToken('1000');
            } else {
                setError(result.error || 'Failed to create market maker');
                playSound('trade-fail');
            }
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Unknown error');
        } finally {
            setIsCreating(false);
        }
    };

    const handleStart = async (mmId: string) => {
        const result = await startMarketMaker(mmId);
        if (result.success) {
            setMarketMakers(prev => prev.map(mm =>
                mm.id === mmId ? { ...mm, status: 'active' as const } : mm
            ));
            playSound('bot-start');
        } else {
            setError(result.error || 'Failed to start');
        }
    };

    const handleStop = async (mmId: string) => {
        const result = await stopMarketMaker(mmId);
        if (result.success) {
            setMarketMakers(prev => prev.map(mm =>
                mm.id === mmId ? { ...mm, status: 'stopped' as const } : mm
            ));
            playSound('bot-stop');

            // Play fanfare if profitable
            const mm = marketMakers.find(m => m.id === mmId);
            if (mm && mm.stats.feesEarnedBtc > 0) {
                playSuccessFanfare();
            }
        } else {
            setError(result.error || 'Failed to stop');
        }
    };

    // No trading wallet
    if (!wallet) {
        return (
            <div className="bg-bg-secondary rounded-xl border border-accent/30 p-6">
                <div className="flex items-center gap-3 mb-4">
                    <Droplets className="w-6 h-6 text-accent" />
                    <h2 className="text-lg font-semibold text-text-primary">Market Maker</h2>
                </div>
                <p className="text-text-secondary">
                    Create a trading wallet first to provide liquidity.
                </p>
            </div>
        );
    }

    return (
        <div className="space-y-6">
            {/* Error Message */}
            {error && (
                <div className="bg-red-500/10 border border-red-500/30 rounded-xl p-4 flex items-center gap-3">
                    <AlertCircle className="w-5 h-5 text-red-400 flex-shrink-0" />
                    <p className="text-red-400 text-sm">{error}</p>
                </div>
            )}

            {/* Active Positions */}
            {marketMakers.length > 0 && (
                <div className="bg-bg-secondary rounded-xl border border-accent/30 overflow-hidden">
                    <div className="p-4 border-b border-accent/20 flex items-center justify-between">
                        <div className="flex items-center gap-3">
                            <Droplets className="w-5 h-5 text-accent" />
                            <h3 className="font-semibold text-text-primary">Liquidity Positions</h3>
                            <span className="px-2 py-0.5 bg-accent/20 text-accent text-xs rounded-full">
                                {marketMakers.length}
                            </span>
                        </div>
                        <button
                            onClick={loadMarketMakers}
                            disabled={isLoading}
                            className="p-2 text-text-secondary hover:text-accent transition-colors"
                        >
                            <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
                        </button>
                    </div>

                    <div className="divide-y divide-accent/10">
                        {marketMakers.map(mm => (
                            <div
                                key={mm.id}
                                onClick={() => setSelectedMM(mm)}
                                className={`p-4 cursor-pointer transition-colors ${selectedMM?.id === mm.id
                                    ? 'bg-accent/10'
                                    : 'hover:bg-bg-primary/50'
                                    }`}
                            >
                                <div className="flex items-center justify-between mb-3">
                                    <div className="flex items-center gap-2">
                                        <span className="font-medium text-text-primary">
                                            {mm.config.tokenSymbol}
                                        </span>
                                        <span className={`
                      px-2 py-0.5 text-xs rounded-full
                      ${mm.status === 'active' ? 'bg-green-500/20 text-green-400' :
                                                mm.status === 'stopped' ? 'bg-gray-500/20 text-gray-400' :
                                                    'bg-yellow-500/20 text-yellow-400'}
                    `}>
                                            {mm.status}
                                        </span>
                                    </div>

                                    <div className="flex items-center gap-2">
                                        {mm.status === 'pending' && (
                                            <button
                                                onClick={(e) => { e.stopPropagation(); handleStart(mm.id); }}
                                                className="p-2 bg-green-500/20 text-green-400 rounded-lg hover:bg-green-500/30 transition-colors"
                                                title="Activate"
                                            >
                                                <Play className="w-4 h-4" />
                                            </button>
                                        )}
                                        {mm.status === 'active' && (
                                            <button
                                                onClick={(e) => { e.stopPropagation(); handleStop(mm.id); }}
                                                className="p-2 bg-red-500/20 text-red-400 rounded-lg hover:bg-red-500/30 transition-colors"
                                                title="Withdraw"
                                            >
                                                <Square className="w-4 h-4" />
                                            </button>
                                        )}
                                    </div>
                                </div>

                                {/* Stats Grid */}
                                <div className="grid grid-cols-4 gap-3 text-sm">
                                    <div>
                                        <span className="text-text-secondary flex items-center gap-1">
                                            <DollarSign className="w-3 h-3" /> Fees
                                        </span>
                                        <p className="text-green-400 font-medium">
                                            {formatBotBtcAmount(mm.stats.feesEarnedBtc)}
                                        </p>
                                    </div>
                                    <div>
                                        <span className="text-text-secondary flex items-center gap-1">
                                            <TrendingUp className="w-3 h-3" /> APY
                                        </span>
                                        <p className="text-accent font-medium">
                                            {formatAPY(mm.stats.apy)}
                                        </p>
                                    </div>
                                    <div>
                                        <span className="text-text-secondary flex items-center gap-1">
                                            <PieChart className="w-3 h-3" /> Trades
                                        </span>
                                        <p className="text-text-primary font-medium">
                                            {mm.stats.tradesProvided}
                                        </p>
                                    </div>
                                    <div>
                                        <span className="text-text-secondary">IL</span>
                                        <p className={`font-medium ${mm.stats.impermanentLoss > 0 ? 'text-red-400' : 'text-green-400'
                                            }`}>
                                            {mm.stats.impermanentLoss > 0 ? '-' : ''}{(mm.stats.impermanentLoss / 100).toFixed(2)}%
                                        </p>
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {/* Create New Position */}
            <div className="bg-bg-secondary rounded-xl border border-accent/30 overflow-hidden">
                <div className="p-4 border-b border-accent/20 flex items-center gap-3">
                    <Droplets className="w-5 h-5 text-accent" />
                    <h3 className="font-semibold text-text-primary">Provide Liquidity</h3>
                </div>

                <div className="p-4 space-y-4">
                    {/* Token Selection */}
                    <div>
                        <label className="block text-sm text-text-secondary mb-2">Token Pair</label>
                        <select
                            value={tokenId}
                            onChange={(e) => setTokenId(e.target.value)}
                            className="w-full bg-bg-primary border border-accent/30 rounded-xl px-4 py-3 text-text-primary focus:outline-none focus:border-accent"
                        >
                            <option value="">Select a token...</option>
                            {tokens.map(token => (
                                <option key={token.runeId} value={token.runeId}>
                                    {token.symbol || token.runeName} / BTC
                                </option>
                            ))}
                        </select>
                    </div>

                    {/* Deposit Amounts */}
                    <div className="grid grid-cols-2 gap-4">
                        <div>
                            <label className="block text-sm text-text-secondary mb-2">
                                BTC Deposit
                                <span className="text-text-secondary/60 ml-2 text-xs">
                                    Avail: {formatBotBtcAmount(availableBtc)}
                                </span>
                            </label>
                            <input
                                type="number"
                                value={depositBtc}
                                onChange={(e) => setDepositBtc(e.target.value)}
                                step="0.001"
                                min="0.001"
                                className="w-full bg-bg-primary border border-accent/30 rounded-xl px-4 py-3 text-text-primary focus:outline-none focus:border-accent"
                            />
                        </div>
                        <div>
                            <label className="block text-sm text-text-secondary mb-2">
                                Token Deposit
                            </label>
                            <input
                                type="text"
                                value={depositToken}
                                onChange={(e) => setDepositToken(e.target.value)}
                                className="w-full bg-bg-primary border border-accent/30 rounded-xl px-4 py-3 text-text-primary focus:outline-none focus:border-accent"
                                placeholder="1000"
                            />
                        </div>
                    </div>

                    {/* Strategy */}
                    <div>
                        <label className="block text-sm text-text-secondary mb-2">Strategy</label>
                        <div className="grid grid-cols-3 gap-2">
                            {STRATEGIES.map(s => (
                                <button
                                    key={s}
                                    onClick={() => setStrategy(s)}
                                    className={`p-3 rounded-xl border transition-colors ${strategy === s
                                        ? 'border-accent bg-accent/10 text-accent'
                                        : 'border-accent/30 text-text-secondary hover:border-accent/50'
                                        }`}
                                >
                                    <div className="text-xs font-medium">{getMMStrategyName(s)}</div>
                                </button>
                            ))}
                        </div>
                        <p className="text-sm text-text-secondary mt-2">
                            {getMMStrategyDescription(strategy)}
                        </p>
                    </div>

                    {/* Spread */}
                    <div>
                        <label className="block text-sm text-text-secondary mb-2 flex items-center gap-2">
                            <Percent className="w-4 h-4" />
                            Spread (bps)
                        </label>
                        <input
                            type="number"
                            value={spreadBps}
                            onChange={(e) => setSpreadBps(e.target.value)}
                            min="10"
                            max="500"
                            className="w-full bg-bg-primary border border-accent/30 rounded-xl px-4 py-3 text-text-primary focus:outline-none focus:border-accent"
                        />
                        <p className="text-xs text-text-secondary mt-1">
                            {(parseInt(spreadBps) / 100).toFixed(2)}% spread = {(parseInt(spreadBps) / 200).toFixed(2)}% per side
                        </p>
                    </div>

                    {/* Advanced Options */}
                    <button
                        onClick={() => setShowAdvanced(!showAdvanced)}
                        className="flex items-center gap-2 text-text-secondary hover:text-accent transition-colors"
                    >
                        <ChevronDown className={`w-4 h-4 transition-transform ${showAdvanced ? 'rotate-180' : ''}`} />
                        <span className="text-sm">Advanced Options</span>
                    </button>

                    {showAdvanced && (
                        <div className="grid grid-cols-2 gap-4 pt-2">
                            <div>
                                <label className="block text-sm text-text-secondary mb-2">
                                    Rebalance Threshold (%)
                                </label>
                                <input
                                    type="number"
                                    value={rebalanceThreshold}
                                    onChange={(e) => setRebalanceThreshold(e.target.value)}
                                    min="5"
                                    max="50"
                                    className="w-full bg-bg-primary border border-accent/30 rounded-xl px-4 py-3 text-text-primary focus:outline-none focus:border-accent"
                                />
                            </div>
                            <div>
                                <label className="block text-sm text-text-secondary mb-2">
                                    Max Position (%)
                                </label>
                                <input
                                    type="number"
                                    value={maxPosition}
                                    onChange={(e) => setMaxPosition(e.target.value)}
                                    min="1"
                                    max="100"
                                    className="w-full bg-bg-primary border border-accent/30 rounded-xl px-4 py-3 text-text-primary focus:outline-none focus:border-accent"
                                />
                            </div>
                        </div>
                    )}

                    {/* Create Button */}
                    <button
                        onClick={handleCreate}
                        disabled={!tokenId || isCreating}
                        className="w-full py-4 bg-accent text-bg-primary font-semibold rounded-xl hover:bg-accent/90 transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 group"
                    >
                        {isCreating ? (
                            <>
                                <RefreshCw className="w-5 h-5 animate-spin" />
                                Deploying Liquidity...
                            </>
                        ) : (
                            <>
                                <Droplets className="w-5 h-5 group-hover:animate-pulse" />
                                Provide Liquidity
                                <TrendingUp className="w-4 h-4" />
                            </>
                        )}
                    </button>
                </div>
            </div>
        </div>
    );
}

export default MarketMakerPanel;
