/**
 * VolumeBotConfig Component
 *
 * Configuration form for creating and managing volume bots.
 * Features casino-style animations and sounds.
 */

import { useState } from 'react';
import {
    Bot,
    Play,
    Square,
    RefreshCw,
    TrendingUp,
    Clock,
    Percent,
    Zap,
    ChevronDown,
    AlertCircle
} from 'lucide-react';
import { useVolumeBot } from '../hooks/useVolumeBot';
import { useTradingWallet } from '../hooks/useTradingWallet';
import { useTokens } from '../hooks/useTokens';
import {
    getStrategyName,
    getStrategyDescription,
    formatBotBtcAmount,
    type BotStrategy
} from '../services/volumeBotService';

const STRATEGIES: BotStrategy[] = ['ping-pong', 'ladder', 'random-walk'];

export function VolumeBotConfig() {
    const { wallet, balance } = useTradingWallet();
    const { tokens } = useTokens();
    const {
        bots,
        selectedBot,
        isLoading,
        isCreating,
        error,
        create,
        start,
        stop,
        refresh,
        selectBot
    } = useVolumeBot();

    // Form state
    const [tokenId, setTokenId] = useState('');
    const [depositAmount, setDepositAmount] = useState('0.001');
    const [strategy, setStrategy] = useState<BotStrategy>('ping-pong');
    const [tradeInterval, setTradeInterval] = useState('60');
    const [tradePercent, setTradePercent] = useState('10');
    const [maxSlippage, setMaxSlippage] = useState('100'); // 1%
    const [runDuration, setRunDuration] = useState('24');
    const [showAdvanced, setShowAdvanced] = useState(false);

    const selectedToken = tokens.find(t => t.runeId === tokenId);
    const availableBtc = balance?.btcBalance || 0;

    const handleCreate = async () => {
        if (!tokenId || !selectedToken) return;

        const depositSats = Math.floor(parseFloat(depositAmount) * 100_000_000);

        const config = {
            tokenId,
            tokenSymbol: selectedToken.symbol || selectedToken.runeName,
            depositAmountSats: depositSats,
            strategy,
            tradeIntervalSeconds: parseInt(tradeInterval),
            tradeAmountPercent: parseInt(tradePercent),
            maxSlippageBps: parseInt(maxSlippage),
            runDurationHours: parseInt(runDuration),
        };

        const bot = await create(config);
        if (bot) {
            // Auto-select the new bot
            selectBot(bot.id);
        }
    };

    const handleStart = async (botId: string) => {
        await start(botId);
    };

    const handleStop = async (botId: string) => {
        await stop(botId);
    };

    // No trading wallet
    if (!wallet) {
        return (
            <div className="bg-bg-secondary rounded-xl border border-accent/30 p-6">
                <div className="flex items-center gap-3 mb-4">
                    <Bot className="w-6 h-6 text-accent" />
                    <h2 className="text-lg font-semibold text-text-primary">Volume Bot</h2>
                </div>
                <p className="text-text-secondary">
                    Create a trading wallet first to use the Volume Bot.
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

            {/* Active Bots */}
            {bots.length > 0 && (
                <div className="bg-bg-secondary rounded-xl border border-accent/30 overflow-hidden">
                    <div className="p-4 border-b border-accent/20 flex items-center justify-between">
                        <div className="flex items-center gap-3">
                            <Bot className="w-5 h-5 text-accent" />
                            <h3 className="font-semibold text-text-primary">Active Bots</h3>
                            <span className="px-2 py-0.5 bg-accent/20 text-accent text-xs rounded-full">
                                {bots.length}
                            </span>
                        </div>
                        <button
                            onClick={refresh}
                            disabled={isLoading}
                            className="p-2 text-text-secondary hover:text-accent transition-colors"
                        >
                            <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
                        </button>
                    </div>

                    <div className="divide-y divide-accent/10">
                        {bots.map(bot => (
                            <div
                                key={bot.id}
                                onClick={() => selectBot(bot.id)}
                                className={`p-4 cursor-pointer transition-colors ${selectedBot?.id === bot.id
                                        ? 'bg-accent/10'
                                        : 'hover:bg-bg-primary/50'
                                    }`}
                            >
                                <div className="flex items-center justify-between mb-2">
                                    <div className="flex items-center gap-2">
                                        <span className="font-medium text-text-primary">
                                            {bot.config.tokenSymbol}
                                        </span>
                                        <span className={`
                      px-2 py-0.5 text-xs rounded-full
                      ${bot.status === 'running' ? 'bg-green-500/20 text-green-400' :
                                                bot.status === 'stopped' ? 'bg-gray-500/20 text-gray-400' :
                                                    bot.status === 'pending' ? 'bg-yellow-500/20 text-yellow-400' :
                                                        'bg-blue-500/20 text-blue-400'}
                    `}>
                                            {bot.status}
                                        </span>
                                    </div>

                                    <div className="flex items-center gap-2">
                                        {bot.status === 'pending' && (
                                            <button
                                                onClick={(e) => { e.stopPropagation(); handleStart(bot.id); }}
                                                className="p-2 bg-green-500/20 text-green-400 rounded-lg hover:bg-green-500/30 transition-colors"
                                                title="Start bot"
                                            >
                                                <Play className="w-4 h-4" />
                                            </button>
                                        )}
                                        {bot.status === 'running' && (
                                            <button
                                                onClick={(e) => { e.stopPropagation(); handleStop(bot.id); }}
                                                className="p-2 bg-red-500/20 text-red-400 rounded-lg hover:bg-red-500/30 transition-colors"
                                                title="Stop bot"
                                            >
                                                <Square className="w-4 h-4" />
                                            </button>
                                        )}
                                    </div>
                                </div>

                                {/* Stats */}
                                <div className="grid grid-cols-3 gap-4 text-sm">
                                    <div>
                                        <span className="text-text-secondary">Trades</span>
                                        <p className="text-text-primary font-medium">{bot.stats.tradesExecuted}</p>
                                    </div>
                                    <div>
                                        <span className="text-text-secondary">Volume</span>
                                        <p className="text-text-primary font-medium">
                                            {formatBotBtcAmount(bot.stats.volumeGenerated)}
                                        </p>
                                    </div>
                                    <div>
                                        <span className="text-text-secondary">P&L</span>
                                        <p className={`font-medium ${bot.stats.profitLoss >= 0 ? 'text-green-400' : 'text-red-400'
                                            }`}>
                                            {bot.stats.profitLoss >= 0 ? '+' : ''}{formatBotBtcAmount(bot.stats.profitLoss)}
                                        </p>
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {/* Create New Bot */}
            <div className="bg-bg-secondary rounded-xl border border-accent/30 overflow-hidden">
                <div className="p-4 border-b border-accent/20 flex items-center gap-3">
                    <Zap className="w-5 h-5 text-accent" />
                    <h3 className="font-semibold text-text-primary">Create Volume Bot</h3>
                </div>

                <div className="p-4 space-y-4">
                    {/* Token Selection */}
                    <div>
                        <label className="block text-sm text-text-secondary mb-2">Token to Trade</label>
                        <select
                            value={tokenId}
                            onChange={(e) => setTokenId(e.target.value)}
                            className="w-full bg-bg-primary border border-accent/30 rounded-xl px-4 py-3 text-text-primary focus:outline-none focus:border-accent"
                        >
                            <option value="">Select a token...</option>
                            {tokens.map(token => (
                                <option key={token.runeId} value={token.runeId}>
                                    {token.symbol || token.runeName} - {token.priceUsd ? `$${parseFloat(token.priceUsd).toFixed(6)}` : 'N/A'}
                                </option>
                            ))}
                        </select>
                    </div>

                    {/* Deposit Amount */}
                    <div>
                        <label className="block text-sm text-text-secondary mb-2">
                            Deposit Amount (BTC)
                            <span className="text-text-secondary/60 ml-2">
                                Available: {formatBotBtcAmount(availableBtc)}
                            </span>
                        </label>
                        <input
                            type="number"
                            value={depositAmount}
                            onChange={(e) => setDepositAmount(e.target.value)}
                            step="0.001"
                            min="0.001"
                            className="w-full bg-bg-primary border border-accent/30 rounded-xl px-4 py-3 text-text-primary focus:outline-none focus:border-accent"
                            placeholder="0.01"
                        />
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
                                    <div className="text-sm font-medium">{getStrategyName(s)}</div>
                                </button>
                            ))}
                        </div>
                        <p className="text-sm text-text-secondary mt-2">
                            {getStrategyDescription(strategy)}
                        </p>
                    </div>

                    {/* Trade Interval & Percentage */}
                    <div className="grid grid-cols-2 gap-4">
                        <div>
                            <label className="block text-sm text-text-secondary mb-2 flex items-center gap-2">
                                <Clock className="w-4 h-4" />
                                Trade Interval (sec)
                            </label>
                            <input
                                type="number"
                                value={tradeInterval}
                                onChange={(e) => setTradeInterval(e.target.value)}
                                min="10"
                                className="w-full bg-bg-primary border border-accent/30 rounded-xl px-4 py-3 text-text-primary focus:outline-none focus:border-accent"
                            />
                        </div>
                        <div>
                            <label className="block text-sm text-text-secondary mb-2 flex items-center gap-2">
                                <Percent className="w-4 h-4" />
                                Trade Size (%)
                            </label>
                            <input
                                type="number"
                                value={tradePercent}
                                onChange={(e) => setTradePercent(e.target.value)}
                                min="1"
                                max="100"
                                className="w-full bg-bg-primary border border-accent/30 rounded-xl px-4 py-3 text-text-primary focus:outline-none focus:border-accent"
                            />
                        </div>
                    </div>

                    {/* Advanced Options Toggle */}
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
                                    Max Slippage (bps)
                                </label>
                                <input
                                    type="number"
                                    value={maxSlippage}
                                    onChange={(e) => setMaxSlippage(e.target.value)}
                                    min="10"
                                    max="1000"
                                    className="w-full bg-bg-primary border border-accent/30 rounded-xl px-4 py-3 text-text-primary focus:outline-none focus:border-accent"
                                />
                            </div>
                            <div>
                                <label className="block text-sm text-text-secondary mb-2">
                                    Run Duration (hours)
                                </label>
                                <input
                                    type="number"
                                    value={runDuration}
                                    onChange={(e) => setRunDuration(e.target.value)}
                                    min="1"
                                    className="w-full bg-bg-primary border border-accent/30 rounded-xl px-4 py-3 text-text-primary focus:outline-none focus:border-accent"
                                />
                                <p className="text-xs text-text-secondary mt-1">
                                    Set to 0 for indefinite
                                </p>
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
                                Creating Bot...
                            </>
                        ) : (
                            <>
                                <Bot className="w-5 h-5 group-hover:animate-pulse" />
                                Deploy Volume Bot
                                <TrendingUp className="w-4 h-4" />
                            </>
                        )}
                    </button>
                </div>
            </div>
        </div>
    );
}

export default VolumeBotConfig;
