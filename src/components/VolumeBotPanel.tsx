/**
 * VolumeBotPanel Component
 * 
 * RadLabs-style Volume Bot configuration with casino aesthetics.
 * Features neon styling, "How It Works" explainer, and active bots list.
 */

import { useState } from 'react';
import {
    Bot,
    Play,
    Square,
    RefreshCw,
    Briefcase,
    Check,
    AlertTriangle,
    ToggleLeft,
    ToggleRight,
} from 'lucide-react';
import { useVolumeBot } from '../hooks/useVolumeBot';
import { useTradingWallet } from '../hooks/useTradingWallet';
import { useTokens } from '../hooks/useTokens';
import {
    formatBotBtcAmount,
    type BotStrategy
} from '../services/volumeBotService';

const QUICK_AMOUNTS = [0.01, 0.05, 0.1, 0.5];

export function VolumeBotPanel() {
    const { wallet } = useTradingWallet();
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

    const [depositAmount, setDepositAmount] = useState('0.01');
    const [tokenId, setTokenId] = useState('');
    const [autoTrading, setAutoTrading] = useState(true);

    const selectedToken = tokens.find(t => t.runeId === tokenId);
    const runningBots = bots.filter(b => b.status === 'running');

    const handleDeposit = async () => {
        if (!tokenId || !selectedToken) return;

        const depositSats = Math.floor(parseFloat(depositAmount) * 100_000_000);

        const config = {
            tokenId,
            tokenSymbol: selectedToken.symbol || selectedToken.runeName,
            depositAmountSats: depositSats,
            strategy: 'ping-pong' as BotStrategy,
            tradeIntervalSeconds: 30,
            tradeAmountPercent: 10,
            maxSlippageBps: 100,
            runDurationHours: 24,
        };

        const bot = await create(config);
        if (bot && autoTrading) {
            await start(bot.id);
        }
    };

    // No trading wallet
    if (!wallet) {
        return (
            <div className="glass-card p-6">
                <div className="flex items-center gap-3 mb-4">
                    <Bot className="w-6 h-6 text-miami-cyan" />
                    <h2 className="text-lg font-semibold gradient-text">Volume Bot</h2>
                </div>
                <p className="text-text-secondary">
                    Create a trading wallet first to use the Volume Bot.
                </p>
            </div>
        );
    }

    return (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Left Column - Deposit Form */}
            <div className="glass-card p-5">
                <h3 className="text-lg font-semibold mb-4 gradient-text">
                    Deposit & Start Volume Bot
                </h3>

                {/* Error */}
                {error && (
                    <div className="bg-red-500/10 border border-red-500/30 rounded-xl p-3 mb-4 flex items-center gap-2 text-sm text-red-400">
                        <AlertTriangle className="w-4 h-4 flex-shrink-0" />
                        {error}
                    </div>
                )}

                {/* Token Selection */}
                <div className="mb-4">
                    <label className="block text-sm text-text-muted mb-2">Select Token</label>
                    <select
                        value={tokenId}
                        onChange={(e) => setTokenId(e.target.value)}
                        className="w-full bg-black/30 border border-white/10 rounded-xl px-4 py-3 text-text-primary focus:outline-none focus:border-miami-cyan"
                    >
                        <option value="">Select a token...</option>
                        {tokens.slice(0, 50).map(token => (
                            <option key={token.runeId} value={token.runeId}>
                                {token.symbol || token.runeName}
                            </option>
                        ))}
                    </select>
                </div>

                {/* Deposit Amount */}
                <div className="mb-4">
                    <label className="block text-sm text-text-muted mb-2">
                        Deposit Amount (BTC)
                    </label>
                    <div className="input-casino">
                        <input
                            type="number"
                            value={depositAmount}
                            onChange={(e) => setDepositAmount(e.target.value)}
                            placeholder="0.01"
                            step="0.01"
                            min="0.00005"
                        />
                    </div>
                    <div className="text-xs text-text-muted mt-2">
                        ≈ ${(parseFloat(depositAmount || '0') * 78000).toFixed(2)} USD · Min: 0.00005 BTC
                    </div>
                </div>

                {/* Quick Amounts */}
                <div className="quick-amounts mb-4">
                    {QUICK_AMOUNTS.map(amount => (
                        <button
                            key={amount}
                            onClick={() => setDepositAmount(amount.toString())}
                            className="quick-btn"
                        >
                            {amount}
                        </button>
                    ))}
                </div>

                {/* Auto-Trading Toggle */}
                <div className="flex items-center justify-between p-3 bg-black/20 rounded-xl mb-4">
                    <div>
                        <div className="font-medium text-text-primary">Auto-Trading</div>
                        <div className="text-xs text-text-muted">
                            Place orders and execute trades every 30 seconds
                        </div>
                    </div>
                    <button
                        onClick={() => setAutoTrading(!autoTrading)}
                        className="text-miami-cyan"
                    >
                        {autoTrading ? (
                            <ToggleRight className="w-10 h-6" />
                        ) : (
                            <ToggleLeft className="w-10 h-6 opacity-50" />
                        )}
                    </button>
                </div>

                {/* Deposit Button */}
                <button
                    onClick={handleDeposit}
                    disabled={!tokenId || isCreating}
                    className="w-full py-4 btn-green rounded-xl font-semibold text-lg disabled:opacity-50 disabled:cursor-not-allowed"
                >
                    {isCreating ? (
                        <span className="flex items-center justify-center gap-2">
                            <RefreshCw className="w-5 h-5 animate-spin" />
                            Deploying...
                        </span>
                    ) : (
                        'Deposit & Start Volume Bot'
                    )}
                </button>
            </div>

            {/* Right Column - How It Works */}
            <div className="space-y-4">
                <div className="glass-card p-5">
                    <h3 className="text-lg font-semibold mb-4">How It Works</h3>

                    <div className="space-y-3">
                        <div className="flex items-start gap-3">
                            <Check className="w-5 h-5 text-green-400 mt-0.5 flex-shrink-0" />
                            <div>
                                <div className="font-medium text-text-primary">Volume Generation</div>
                                <div className="text-sm text-text-muted">
                                    Places ladder orders and executes ping-pong trades
                                </div>
                            </div>
                        </div>

                        <div className="flex items-start gap-3">
                            <Check className="w-5 h-5 text-green-400 mt-0.5 flex-shrink-0" />
                            <div>
                                <div className="font-medium text-text-primary">Token Appreciation</div>
                                <div className="text-sm text-text-muted">
                                    Increased volume → visibility → price growth (main profit source)
                                </div>
                            </div>
                        </div>

                        <div className="flex items-start gap-3">
                            <Check className="w-5 h-5 text-green-400 mt-0.5 flex-shrink-0" />
                            <div>
                                <div className="font-medium text-text-primary">Pool Fee Rebates</div>
                                <div className="text-sm text-text-muted">
                                    Earn back portion of fees from trading activity
                                </div>
                            </div>
                        </div>

                        <div className="flex items-start gap-3">
                            <Check className="w-5 h-5 text-green-400 mt-0.5 flex-shrink-0" />
                            <div>
                                <div className="font-medium text-text-primary">Bullish Bias</div>
                                <div className="text-sm text-text-muted">
                                    Holds slightly more tokens than BTC (captures upside from small-cap growth)
                                </div>
                            </div>
                        </div>

                        <div className="flex items-start gap-3">
                            <AlertTriangle className="w-5 h-5 text-yellow-400 mt-0.5 flex-shrink-0" />
                            <div>
                                <div className="font-medium text-yellow-400">Risk</div>
                                <div className="text-sm text-text-muted">
                                    Profitability depends on token price appreciation — you are bullish on selected tokens
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Disclaimer Box */}
                    <div className="mt-4 p-4 bg-miami-pink/10 border border-miami-pink/30 rounded-xl">
                        <div className="flex items-center gap-2 text-sm text-miami-pink mb-2">
                            Volume Bot Disclaimer
                        </div>
                        <p className="text-sm text-text-muted italic">
                            This strategy requires token price appreciation to overcome RadFi's 1% swap fees.
                            Best for small-cap tokens you believe will grow with increased volume. Not market-neutral.
                        </p>
                    </div>
                </div>

                {/* Active Bots */}
                <div className="glass-card-neon p-5">
                    <div className="flex items-center gap-2 mb-4">
                        <Briefcase className="w-5 h-5 text-miami-cyan" />
                        <h3 className="font-semibold">Your Active Volume Bots</h3>
                        {runningBots.length > 0 && (
                            <span className="text-xs text-green-400 bg-green-400/20 px-2 py-0.5 rounded-full">
                                {runningBots.length} running
                            </span>
                        )}
                        <button
                            onClick={refresh}
                            disabled={isLoading}
                            className="ml-auto p-1.5 text-text-muted hover:text-miami-cyan transition-colors"
                        >
                            <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
                        </button>
                    </div>

                    {bots.length === 0 ? (
                        <div className="flex flex-col items-center py-8 text-center">
                            <Briefcase className="w-12 h-12 text-text-muted opacity-30 mb-3" />
                            <p className="text-text-muted text-sm">
                                No active bots yet — controls disabled
                            </p>
                        </div>
                    ) : (
                        <div className="space-y-2">
                            {bots.map(bot => (
                                <div
                                    key={bot.id}
                                    onClick={() => selectBot(bot.id)}
                                    className={`p-3 rounded-xl cursor-pointer transition-colors border ${selectedBot?.id === bot.id
                                        ? 'border-miami-cyan bg-miami-cyan/10'
                                        : 'border-white/5 hover:border-white/10'
                                        }`}
                                >
                                    <div className="flex items-center justify-between mb-2">
                                        <div className="flex items-center gap-2">
                                            <span className="font-medium">{bot.config.tokenSymbol}</span>
                                            <span className={`text-xs px-2 py-0.5 rounded-full ${bot.status === 'running'
                                                ? 'bg-green-400/20 text-green-400'
                                                : 'bg-gray-500/20 text-gray-400'
                                                }`}>
                                                {bot.status}
                                            </span>
                                        </div>
                                        <div className="flex gap-1">
                                            {bot.status === 'pending' && (
                                                <button
                                                    onClick={(e) => { e.stopPropagation(); start(bot.id); }}
                                                    className="p-1.5 bg-green-400/20 text-green-400 rounded-lg hover:bg-green-400/30"
                                                >
                                                    <Play className="w-4 h-4" />
                                                </button>
                                            )}
                                            {bot.status === 'running' && (
                                                <button
                                                    onClick={(e) => { e.stopPropagation(); stop(bot.id); }}
                                                    className="p-1.5 bg-red-400/20 text-red-400 rounded-lg hover:bg-red-400/30"
                                                >
                                                    <Square className="w-4 h-4" />
                                                </button>
                                            )}
                                        </div>
                                    </div>
                                    <div className="grid grid-cols-3 gap-2 text-xs">
                                        <div>
                                            <span className="text-text-muted">Trades</span>
                                            <div className="matrix-number">{bot.stats.tradesExecuted}</div>
                                        </div>
                                        <div>
                                            <span className="text-text-muted">Volume</span>
                                            <div className="matrix-number">{formatBotBtcAmount(bot.stats.volumeGenerated)}</div>
                                        </div>
                                        <div>
                                            <span className="text-text-muted">P&L</span>
                                            <div className={bot.stats.profitLoss >= 0 ? 'text-green-400' : 'text-red-400'}>
                                                {bot.stats.profitLoss >= 0 ? '+' : ''}{formatBotBtcAmount(bot.stats.profitLoss)}
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}

export default VolumeBotPanel;
