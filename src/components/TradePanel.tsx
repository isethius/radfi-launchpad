/**
 * TradePanel Component
 * 
 * RadLabs-style swap interface with casino aesthetics.
 * Features buy/sell toggle, quick amounts, and neon styling.
 */

import { useState, useMemo } from 'react';
import { ArrowDown, ChevronDown, Loader2 } from 'lucide-react';
import { useTokens } from '../hooks/useTokens';

interface TradePanelProps {
    onTrade?: (params: {
        side: 'buy' | 'sell';
        amountIn: number;
        tokenIn: string;
        tokenOut: string;
    }) => Promise<void>;
    btcBalance?: number;
    tokenBalance?: string;
}

const QUICK_AMOUNTS = [0.01, 0.05, 0.1, 0.5];

export function TradePanel({ onTrade, btcBalance = 0, tokenBalance = '0' }: TradePanelProps) {
    const { tokens } = useTokens();
    const [side, setSide] = useState<'buy' | 'sell'>('buy');
    const [amountIn, setAmountIn] = useState('');
    const [selectedTokenId, setSelectedTokenId] = useState('');
    const [isTrading, setIsTrading] = useState(false);
    const [showTokenSelect, setShowTokenSelect] = useState(false);

    const selectedToken = tokens.find(t => t.runeId === selectedTokenId);

    // Calculate estimated output
    const estimatedOut = useMemo(() => {
        if (!amountIn || !selectedToken?.priceUsd) return '0';
        const amount = parseFloat(amountIn);
        if (isNaN(amount)) return '0';

        // Assume BTC price of ~$78,000 for conversion
        const btcPriceUsd = 78000;
        const tokenPriceUsd = parseFloat(selectedToken.priceUsd);
        const priceInBtc = tokenPriceUsd / btcPriceUsd;

        if (side === 'buy') {
            // BTC -> Token
            const fee = amount * 0.01; // 1% fee
            const netAmount = amount - fee;
            const tokensOut = priceInBtc > 0 ? netAmount / priceInBtc : 0;
            return tokensOut.toLocaleString(undefined, { maximumFractionDigits: 2 });
        } else {
            // Token -> BTC
            const tokensIn = parseFloat(amountIn);
            const btcOut = tokensIn * priceInBtc;
            const fee = btcOut * 0.01;
            return (btcOut - fee).toFixed(8);
        }
    }, [amountIn, selectedToken, side]);

    const handleQuickAmount = (amount: number) => {
        setAmountIn(amount.toString());
    };

    const handleSwapDirection = () => {
        setSide(s => s === 'buy' ? 'sell' : 'buy');
        setAmountIn('');
    };

    const handleTrade = async () => {
        if (!amountIn || !selectedTokenId || !onTrade) return;

        setIsTrading(true);
        try {
            await onTrade({
                side,
                amountIn: parseFloat(amountIn),
                tokenIn: side === 'buy' ? 'BTC' : selectedTokenId,
                tokenOut: side === 'buy' ? selectedTokenId : 'BTC',
            });
            setAmountIn('');
        } finally {
            setIsTrading(false);
        }
    };

    const inputBalance = side === 'buy' ? btcBalance : parseFloat(tokenBalance);
    const inputSymbol = side === 'buy' ? 'BTC' : (selectedToken?.symbol || 'TOKEN');

    return (
        <div className="glass-card p-5">
            {/* Buy/Sell Toggle */}
            <div className="trade-tabs mb-4">
                <button
                    onClick={() => setSide('buy')}
                    className={`trade-tab buy ${side === 'buy' ? 'active' : ''}`}
                >
                    Buy
                </button>
                <button
                    onClick={() => setSide('sell')}
                    className={`trade-tab sell ${side === 'sell' ? 'active' : ''}`}
                >
                    Sell
                </button>
            </div>

            {/* Quick Amounts */}
            <div className="quick-amounts mb-4">
                {QUICK_AMOUNTS.map(amount => (
                    <button
                        key={amount}
                        onClick={() => handleQuickAmount(amount)}
                        className="quick-btn"
                    >
                        {amount} {side === 'buy' ? 'BTC' : ''}
                    </button>
                ))}
            </div>

            {/* Input Amount */}
            <div className="input-casino mb-2">
                <div className="flex justify-between text-sm text-text-muted mb-2">
                    <span>You Pay</span>
                    <span>Balance: {inputBalance.toFixed(side === 'buy' ? 8 : 2)}</span>
                </div>
                <div className="flex items-center gap-3">
                    <input
                        type="number"
                        value={amountIn}
                        onChange={(e) => setAmountIn(e.target.value)}
                        placeholder="0.0"
                        className="flex-1"
                    />
                    <div className="token-select">
                        <div className="token-img" />
                        <span>{inputSymbol}</span>
                        <ChevronDown className="w-4 h-4 text-text-muted" />
                    </div>
                </div>
            </div>

            {/* Swap Direction Button */}
            <div className="flex justify-center -my-2 relative z-10">
                <button onClick={handleSwapDirection} className="swap-arrow-btn">
                    <ArrowDown className="w-4 h-4" />
                </button>
            </div>

            {/* Output Amount */}
            <div className="input-casino mt-2 mb-4">
                <div className="flex justify-between text-sm text-text-muted mb-2">
                    <span>You Receive</span>
                    <span>Balance: 0.00</span>
                </div>
                <div className="flex items-center gap-3">
                    <input
                        type="text"
                        value={estimatedOut}
                        readOnly
                        placeholder="0.0"
                        className="flex-1 opacity-70"
                    />
                    <button
                        onClick={() => setShowTokenSelect(!showTokenSelect)}
                        className="token-select"
                    >
                        <div
                            className="token-img"
                            style={{
                                background: selectedToken
                                    ? 'linear-gradient(135deg, #ff6b35, #ff2d92)'
                                    : 'linear-gradient(135deg, #333, #555)'
                            }}
                        />
                        <span>{selectedToken?.symbol || 'Select'}</span>
                        <ChevronDown className="w-4 h-4 text-text-muted" />
                    </button>
                </div>
            </div>

            {/* Token Selector Dropdown */}
            {showTokenSelect && (
                <div className="glass-card p-3 mb-4 max-h-48 overflow-y-auto">
                    {tokens.slice(0, 20).map(token => (
                        <button
                            key={token.runeId}
                            onClick={() => {
                                setSelectedTokenId(token.runeId);
                                setShowTokenSelect(false);
                            }}
                            className="w-full flex items-center gap-3 p-2 rounded-lg hover:bg-white/5 transition-colors"
                        >
                            <div className="token-img" />
                            <div className="flex-1 text-left">
                                <div className="font-medium">{token.symbol || token.runeName}</div>
                                <div className="text-xs text-text-muted">{token.runeName}</div>
                            </div>
                            <div className="text-right">
                                <div className="matrix-number text-sm">
                                    ${parseFloat(token.priceUsd || '0').toFixed(6)}
                                </div>
                            </div>
                        </button>
                    ))}
                </div>
            )}

            {/* Trade Info */}
            {selectedToken && (
                <div className="space-y-2 mb-4 text-sm">
                    <div className="flex justify-between">
                        <span className="text-text-muted">Liquidity Health</span>
                        <span className="badge-high">HIGH</span>
                    </div>
                    <div className="flex justify-between">
                        <span className="text-text-muted">Rate</span>
                        <span className="matrix-number">
                            1 BTC ≈ {(78000 / parseFloat(selectedToken.priceUsd || '1')).toLocaleString(undefined, { maximumFractionDigits: 0 })} {selectedToken.symbol}
                        </span>
                    </div>
                    <div className="flex justify-between">
                        <span className="text-text-muted">Price Impact</span>
                        <span className="text-text-secondary">~0.15%</span>
                    </div>
                    <div className="flex justify-between">
                        <span className="text-text-muted">Platform Fee (1%)</span>
                        <span className="text-miami-pink matrix-number-dim">
                            {amountIn ? (parseFloat(amountIn) * 0.01).toFixed(8) : '0.00'} BTC
                        </span>
                    </div>
                    <div className="flex justify-between">
                        <span className="text-text-muted">Network Fee</span>
                        <span className="text-text-secondary">~500 sats</span>
                    </div>
                </div>
            )}

            {/* Trade Button */}
            <button
                onClick={handleTrade}
                disabled={!amountIn || !selectedTokenId || isTrading}
                className={`w-full py-4 rounded-xl font-semibold text-lg transition-all ${side === 'buy'
                    ? 'btn-green'
                    : 'bg-red-500/20 border-2 border-red-500 text-red-400 hover:bg-red-500 hover:text-white'
                    } disabled:opacity-50 disabled:cursor-not-allowed`}
            >
                {isTrading ? (
                    <span className="flex items-center justify-center gap-2">
                        <Loader2 className="w-5 h-5 animate-spin" />
                        Processing...
                    </span>
                ) : (
                    selectedTokenId
                        ? `${side === 'buy' ? 'Buy' : 'Sell'} ${selectedToken?.symbol || 'Token'}`
                        : 'Connect Wallet'
                )}
            </button>
        </div>
    );
}

export default TradePanel;
