/**
 * TradingWalletPanel Component
 *
 * Displays trading wallet info with deposit address, balances, and live chart.
 * Includes casino-style sounds for deposits and balance changes.
 */

import { useEffect, useRef, useState, useCallback } from 'react';
import { Wallet, Copy, Check, RefreshCw, Volume2, VolumeX, QrCode, TrendingUp } from 'lucide-react';
import { createChart, LineSeries } from 'lightweight-charts';
import type { IChartApi, ISeriesApi, LineData, Time } from 'lightweight-charts';
import { useTradingWallet } from '../hooks/useTradingWallet';
import { useWallet } from '../hooks/useWallet';
import { playSound, playCoinSequence, setSoundEnabled, isSoundEnabled } from '../utils/audioService';

export function TradingWalletPanel() {
    const { wallet: mainWallet } = useWallet();
    const {
        wallet,
        balance,
        isLoading,
        isCreating,
        error,
        create,
        refreshBalance,
    } = useTradingWallet();

    const [copied, setCopied] = useState(false);
    const [soundOn, setSoundOn] = useState(isSoundEnabled());
    const [showQR, setShowQR] = useState(false);
    const chartContainerRef = useRef<HTMLDivElement>(null);
    const chartRef = useRef<IChartApi | null>(null);
    const seriesRef = useRef<ISeriesApi<'Line'> | null>(null);
    const previousBalanceRef = useRef<number | null>(null);

    // Play sound when balance increases
    useEffect(() => {
        if (balance && previousBalanceRef.current !== null) {
            if (balance.btcBalance > previousBalanceRef.current) {
                playCoinSequence(3);
            }
        }
        previousBalanceRef.current = balance?.btcBalance ?? null;
    }, [balance]);

    // Initialize chart
    useEffect(() => {
        if (!chartContainerRef.current || chartRef.current) return;

        const chart = createChart(chartContainerRef.current, {
            layout: {
                background: { color: 'transparent' },
                textColor: '#9ca3af',
            },
            grid: {
                vertLines: { color: 'rgba(255, 215, 0, 0.1)' },
                horzLines: { color: 'rgba(255, 215, 0, 0.1)' },
            },
            width: chartContainerRef.current.clientWidth,
            height: 200,
            rightPriceScale: {
                borderColor: 'rgba(255, 215, 0, 0.3)',
            },
            timeScale: {
                borderColor: 'rgba(255, 215, 0, 0.3)',
                timeVisible: true,
            },
            crosshair: {
                horzLine: { color: 'rgba(255, 215, 0, 0.5)' },
                vertLine: { color: 'rgba(255, 215, 0, 0.5)' },
            },
        });

        // Use line series with v5 API
        const series = chart.addSeries(LineSeries, {
            color: '#fbbf24',
            lineWidth: 2,
        });

        // Generate mock historical data for demo
        const now = Math.floor(Date.now() / 1000);
        const data: LineData[] = [];
        let value = 0.1;
        for (let i = 24; i >= 0; i--) {
            value += (Math.random() - 0.45) * 0.01; // Slight upward bias
            value = Math.max(0.01, value);
            data.push({
                time: (now - i * 3600) as Time,
                value: value,
            });
        }
        series.setData(data);

        chartRef.current = chart;
        seriesRef.current = series;

        // Resize handler
        const handleResize = () => {
            if (chartContainerRef.current) {
                chart.applyOptions({ width: chartContainerRef.current.clientWidth });
            }
        };
        window.addEventListener('resize', handleResize);

        return () => {
            window.removeEventListener('resize', handleResize);
            chart.remove();
            chartRef.current = null;
            seriesRef.current = null;
        };
    }, [wallet]);

    // Update chart when balance changes
    useEffect(() => {
        if (seriesRef.current && balance) {
            const now = Math.floor(Date.now() / 1000) as Time;
            seriesRef.current.update({
                time: now,
                value: balance.btcBalance / 100_000_000,
            });
        }
    }, [balance]);

    const handleCreate = async () => {
        if (!mainWallet) return;

        const success = await create(mainWallet.ordinalsAddress, mainWallet.publicKey);
        if (success) {
            playSound('deposit');
        } else {
            playSound('trade-fail');
        }
    };

    const handleCopy = useCallback(async () => {
        if (!wallet?.address) return;

        await navigator.clipboard.writeText(wallet.address);
        setCopied(true);
        playSound('notification');
        setTimeout(() => setCopied(false), 2000);
    }, [wallet]);

    const handleRefresh = async () => {
        await refreshBalance();
        playSound('notification');
    };

    const toggleSound = () => {
        const newState = !soundOn;
        setSoundOn(newState);
        setSoundEnabled(newState);
        if (newState) {
            playSound('notification');
        }
    };

    // Not connected state
    if (!mainWallet) {
        return (
            <div className="bg-bg-secondary rounded-xl border border-accent/30 p-6">
                <div className="flex items-center gap-3 mb-4">
                    <Wallet className="w-6 h-6 text-accent" />
                    <h2 className="text-lg font-semibold text-text-primary">Trading Wallet</h2>
                </div>
                <p className="text-text-secondary">
                    Connect your wallet to set up a trading account.
                </p>
            </div>
        );
    }

    // No trading wallet yet
    if (!wallet) {
        return (
            <div className="bg-bg-secondary rounded-xl border border-accent/30 p-6">
                <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center gap-3">
                        <Wallet className="w-6 h-6 text-accent" />
                        <h2 className="text-lg font-semibold text-text-primary">Trading Wallet</h2>
                    </div>
                    <button
                        onClick={toggleSound}
                        className="p-2 text-text-secondary hover:text-accent transition-colors"
                        title={soundOn ? 'Mute sounds' : 'Enable sounds'}
                    >
                        {soundOn ? <Volume2 className="w-5 h-5" /> : <VolumeX className="w-5 h-5" />}
                    </button>
                </div>

                <p className="text-text-secondary mb-6">
                    Create a 2-of-2 multisig trading wallet with RadFi to enable Volume Bot and Market Maker features.
                </p>

                {error && (
                    <div className="bg-red-500/10 border border-red-500/30 rounded-lg p-3 mb-4 text-red-400 text-sm">
                        {error}
                    </div>
                )}

                <button
                    onClick={handleCreate}
                    disabled={isCreating}
                    className="w-full py-3 bg-accent text-bg-primary font-semibold rounded-xl hover:bg-accent/90 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                >
                    {isCreating ? (
                        <>
                            <RefreshCw className="w-5 h-5 animate-spin" />
                            Creating Wallet...
                        </>
                    ) : (
                        <>
                            <Wallet className="w-5 h-5" />
                            Create Trading Wallet
                        </>
                    )}
                </button>
            </div>
        );
    }

    // Has trading wallet
    return (
        <div className="bg-bg-secondary rounded-xl border border-accent/30 overflow-hidden">
            {/* Header */}
            <div className="p-4 border-b border-accent/20 flex items-center justify-between">
                <div className="flex items-center gap-3">
                    <Wallet className="w-6 h-6 text-accent" />
                    <h2 className="text-lg font-semibold text-text-primary">Trading Wallet</h2>
                    <span className="px-2 py-0.5 bg-green-500/20 text-green-400 text-xs rounded-full">
                        Active
                    </span>
                </div>
                <div className="flex items-center gap-2">
                    <button
                        onClick={handleRefresh}
                        disabled={isLoading}
                        className="p-2 text-text-secondary hover:text-accent transition-colors disabled:opacity-50"
                        title="Refresh balance"
                    >
                        <RefreshCw className={`w-5 h-5 ${isLoading ? 'animate-spin' : ''}`} />
                    </button>
                    <button
                        onClick={toggleSound}
                        className="p-2 text-text-secondary hover:text-accent transition-colors"
                        title={soundOn ? 'Mute sounds' : 'Enable sounds'}
                    >
                        {soundOn ? <Volume2 className="w-5 h-5" /> : <VolumeX className="w-5 h-5" />}
                    </button>
                </div>
            </div>

            {/* Balance Section */}
            <div className="p-4 border-b border-accent/20">
                <div className="flex items-center justify-between mb-2">
                    <span className="text-text-secondary text-sm">Total Balance</span>
                    <TrendingUp className="w-4 h-4 text-green-400" />
                </div>
                <div className="text-3xl font-bold text-text-primary mb-1">
                    {balance ? balance.btcBalanceFormatted : '0 BTC'}
                </div>
                {balance && balance.tokens.length > 0 && (
                    <div className="text-sm text-text-secondary">
                        + {balance.tokens.length} token{balance.tokens.length > 1 ? 's' : ''}
                    </div>
                )}
            </div>

            {/* Chart */}
            <div className="p-4 border-b border-accent/20">
                <div className="text-sm text-text-secondary mb-2">Balance History (24h)</div>
                <div ref={chartContainerRef} className="w-full" />
            </div>

            {/* Deposit Address */}
            <div className="p-4">
                <div className="flex items-center justify-between mb-2">
                    <span className="text-text-secondary text-sm">Deposit Address</span>
                    <button
                        onClick={() => setShowQR(!showQR)}
                        className="text-text-secondary hover:text-accent transition-colors"
                        title="Show QR code"
                    >
                        <QrCode className="w-4 h-4" />
                    </button>
                </div>

                <div className="flex items-center gap-2">
                    <div className="flex-1 bg-bg-primary rounded-lg px-3 py-2 font-mono text-sm text-text-primary truncate">
                        {wallet.address}
                    </div>
                    <button
                        onClick={handleCopy}
                        className="p-2 bg-bg-primary rounded-lg text-text-secondary hover:text-accent transition-colors"
                        title="Copy address"
                    >
                        {copied ? <Check className="w-5 h-5 text-green-400" /> : <Copy className="w-5 h-5" />}
                    </button>
                </div>

                {showQR && (
                    <div className="mt-4 flex justify-center">
                        <div className="bg-white p-4 rounded-lg">
                            {/* In production, use a QR code library */}
                            <div className="w-32 h-32 bg-gray-200 flex items-center justify-center text-gray-500 text-xs">
                                QR Code
                            </div>
                        </div>
                    </div>
                )}

                {/* Token Balances */}
                {balance && balance.tokens.length > 0 && (
                    <div className="mt-4 pt-4 border-t border-accent/20">
                        <div className="text-sm text-text-secondary mb-2">Token Holdings</div>
                        <div className="space-y-2">
                            {balance.tokens.map((token) => (
                                <div key={token.runeId} className="flex items-center justify-between bg-bg-primary rounded-lg p-3">
                                    <div className="flex items-center gap-2">
                                        <div className="w-6 h-6 bg-accent/20 rounded-full flex items-center justify-center text-accent text-xs font-bold">
                                            {token.symbol?.charAt(0) || 'R'}
                                        </div>
                                        <span className="text-text-primary text-sm">{token.symbol}</span>
                                    </div>
                                    <span className="text-text-secondary text-sm">{token.balanceFormatted}</span>
                                </div>
                            ))}
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}

export default TradingWalletPanel;
