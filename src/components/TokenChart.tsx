/**
 * TokenChart Component
 * 
 * TradingView-style chart with casino video background.
 * Based on RadLabs design with our lightweight-charts implementation.
 */

import { useState, useEffect, useRef } from 'react';
import { createChart, LineSeries, type IChartApi, type ISeriesApi, type UTCTimestamp } from 'lightweight-charts';
import { Volume2, VolumeX } from 'lucide-react';

interface TokenChartProps {
    tokenSymbol?: string;
    tokenPrice?: number;
    priceChange24h?: number;
    showVideo?: boolean;
}

export function TokenChart({
    tokenSymbol = 'BOTT',
    tokenPrice = 2.81,
    priceChange24h = 5.2,
    showVideo = true
}: TokenChartProps) {
    const chartContainerRef = useRef<HTMLDivElement>(null);
    const chartRef = useRef<IChartApi | null>(null);
    const seriesRef = useRef<ISeriesApi<'Line'> | null>(null);
    const videoRef = useRef<HTMLVideoElement>(null);
    const [isMuted, setIsMuted] = useState(true);
    const [timeframe, setTimeframe] = useState('1H');

    const timeframes = ['1M', '5M', '15M', '1H', '4H', '1D'];

    // Initialize chart
    useEffect(() => {
        if (!chartContainerRef.current) return;

        const chart = createChart(chartContainerRef.current, {
            layout: {
                background: { color: 'transparent' },
                textColor: '#9ca3af',
            },
            grid: {
                vertLines: { color: 'rgba(0, 212, 255, 0.1)' },
                horzLines: { color: 'rgba(0, 212, 255, 0.1)' },
            },
            width: chartContainerRef.current.clientWidth,
            height: 550,
            rightPriceScale: {
                borderColor: 'rgba(0, 212, 255, 0.3)',
            },
            timeScale: {
                borderColor: 'rgba(0, 212, 255, 0.3)',
                timeVisible: true,
            },
            crosshair: {
                horzLine: { color: 'rgba(255, 45, 146, 0.5)' },
                vertLine: { color: 'rgba(255, 45, 146, 0.5)' },
            },
        });

        chartRef.current = chart;

        // Create area-style line series with gradient
        const series = chart.addSeries(LineSeries, {
            color: '#00ff88',
            lineWidth: 2,
            lastValueVisible: true,
            priceLineVisible: true,
        });

        seriesRef.current = series;

        // Generate sample data
        const now = Math.floor(Date.now() / 1000);
        const data: { time: UTCTimestamp; value: number }[] = [];
        let price = tokenPrice;

        for (let i = 100; i >= 0; i--) {
            // Random walk with trend
            price += (Math.random() - 0.48) * (tokenPrice * 0.02);
            price = Math.max(price, tokenPrice * 0.7);
            price = Math.min(price, tokenPrice * 1.3);

            data.push({
                time: (now - i * 300) as UTCTimestamp, // 5-minute intervals
                value: price,
            });
        }

        series.setData(data);
        chart.timeScale().fitContent();

        // Handle resize
        const handleResize = () => {
            if (chartContainerRef.current && chartRef.current) {
                chartRef.current.applyOptions({
                    width: chartContainerRef.current.clientWidth,
                });
            }
        };

        window.addEventListener('resize', handleResize);

        return () => {
            window.removeEventListener('resize', handleResize);
            chart.remove();
        };
    }, [tokenPrice]);

    const toggleMute = () => {
        if (videoRef.current) {
            videoRef.current.muted = !videoRef.current.muted;
            setIsMuted(!isMuted);
        }
    };

    return (
        <div className="glass-card overflow-hidden">
            {/* Chart Header */}
            <div className="flex justify-between items-center p-4 border-b border-white/5">
                <div className="flex items-center gap-4">
                    {/* Token Info */}
                    <div className="flex items-center gap-3">
                        <div
                            className="w-12 h-12 rounded-full flex items-center justify-center text-xl"
                            style={{ background: 'linear-gradient(135deg, #ff6b35, #ff2d92)' }}
                        >
                            🚀
                        </div>
                        <div>
                            <h2 className="font-bold text-lg flex items-center gap-2">
                                {tokenSymbol}
                                <span className="text-text-muted text-sm font-normal">/ BTC</span>
                            </h2>
                            <div className="flex gap-4 text-sm">
                                <span className="text-text-muted">
                                    MCap: <span className="matrix-number-dim">$2.19M</span>
                                </span>
                                <span className="text-text-muted">
                                    Vol: <span className="matrix-number-dim">$7.9K</span>
                                </span>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Price Display */}
                <div className="text-right">
                    <div className="price-big">{tokenPrice.toFixed(2)} sats</div>
                    <div className="text-sm text-text-secondary">≈ $0.00219</div>
                    <div className={`matrix-number text-sm ${priceChange24h >= 0 ? 'change-up' : 'change-down'}`}>
                        {priceChange24h >= 0 ? '+' : ''}{priceChange24h.toFixed(1)}%
                    </div>
                </div>
            </div>

            {/* Chart Container */}
            <div className="chart-container">
                {/* Video Background */}
                {showVideo && (
                    <video
                        ref={videoRef}
                        className="chart-video-bg"
                        autoPlay
                        loop
                        muted={isMuted}
                        playsInline
                    >
                        <source src="/assets/powell.mp4" type="video/mp4" />
                    </video>
                )}

                {/* Mute Button */}
                <button onClick={toggleMute} className="mute-btn">
                    {isMuted ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
                </button>

                {/* Chart Overlay */}
                <div ref={chartContainerRef} className="chart-overlay" />
            </div>

            {/* Chart Controls */}
            <div className="flex justify-between items-center p-3 bg-black/30 border-t border-white/5">
                {/* Timeframes */}
                <div className="flex gap-1">
                    {timeframes.map(tf => (
                        <button
                            key={tf}
                            onClick={() => setTimeframe(tf)}
                            className={`tf-btn ${timeframe === tf ? 'active' : ''}`}
                        >
                            {tf}
                        </button>
                    ))}
                </div>

                {/* Chart Type Buttons */}
                <div className="flex gap-1">
                    <button className="tf-btn active">📈</button>
                    <button className="tf-btn">🕯️</button>
                </div>
            </div>
        </div>
    );
}

export default TokenChart;
