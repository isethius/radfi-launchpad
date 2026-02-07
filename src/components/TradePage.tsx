/**
 * TradePage Component
 * 
 * RadLabs-style trading page with chart, swap panel, and casino aesthetics.
 * This is the main trading interface.
 */

import { TokenChart } from './TokenChart';
import { TradePanel } from './TradePanel';
import { JackpotBanner } from './JackpotBanner';
import { useTradingWallet } from '../hooks/useTradingWallet';
import { playTradeSound, playSuccessFanfare, playTradeFailSound } from '../utils/audioService';

export function TradePage() {
    const { wallet, balance } = useTradingWallet();

    const handleTrade = async (params: {
        side: 'buy' | 'sell';
        amountIn: number;
        tokenIn: string;
        tokenOut: string;
    }) => {
        try {
            // TODO: Implement actual trading via radfiApi
            console.log('Trading:', params);

            // Simulate trade for now
            await new Promise(resolve => setTimeout(resolve, 2000));

            // Play success sound
            playTradeSound(params.side);
            playSuccessFanfare();

        } catch (error) {
            console.error('Trade failed:', error);
            playTradeFailSound();
            throw error;
        }
    };

    return (
        <div className="space-y-6">
            {/* Jackpot Banner */}
            <JackpotBanner />

            {/* Main Trade Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
                {/* Chart - Takes 3 columns */}
                <div className="lg:col-span-3">
                    <TokenChart />
                </div>

                {/* Trade Panel - Takes 1 column */}
                <div>
                    <TradePanel
                        onTrade={handleTrade}
                        btcBalance={balance?.btcBalance || 0}
                        tokenBalance="0"
                    />
                </div>
            </div>

            {/* Wallet Status */}
            {!wallet && (
                <div className="glass-card p-6 text-center">
                    <h3 className="text-lg font-semibold gradient-text mb-2">
                        Connect Your Wallet
                    </h3>
                    <p className="text-text-muted mb-4">
                        Connect your wallet to start trading on RadFi
                    </p>
                    <button className="btn-neon">
                        Connect Wallet
                    </button>
                </div>
            )}
        </div>
    );
}

export default TradePage;
