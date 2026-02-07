/**
 * TradingDashboard Component
 *
 * RadLabs-style trading dashboard with casino aesthetics.
 * Includes Trade, Volume Bot, and Market Maker tabs.
 */

import { useState, Suspense } from 'react';
import { TrendingUp, Bot, Droplets, Wallet } from 'lucide-react';
import { TradePage } from './TradePage';
import { TradingWalletPanel } from './TradingWalletPanel';
import { VolumeBotPanel } from './VolumeBotPanel';
import { MarketMakerPanel } from './MarketMakerPanel';

type TradingTab = 'trade' | 'wallet' | 'volume' | 'liquidity';

function TabLoader() {
    return (
        <div className="flex items-center justify-center h-64">
            <div className="w-8 h-8 border-2 border-miami-cyan border-t-transparent rounded-full animate-spin"></div>
        </div>
    );
}

export function TradingDashboard() {
    const [activeTab, setActiveTab] = useState<TradingTab>('trade');

    const tabs: { id: TradingTab; label: string; icon: React.ReactNode }[] = [
        { id: 'trade', label: 'Trade', icon: <TrendingUp className="w-4 h-4" /> },
        { id: 'wallet', label: 'Wallet', icon: <Wallet className="w-4 h-4" /> },
        { id: 'volume', label: 'Volume Bot', icon: <Bot className="w-4 h-4" /> },
        { id: 'liquidity', label: 'Market Maker', icon: <Droplets className="w-4 h-4" /> },
    ];

    return (
        <div className="min-h-screen relative">
            {/* Content */}
            <div className="relative z-10 p-6 space-y-6 max-w-full mx-auto w-full">
                {/* Header */}
                <div className="text-center mb-4">
                    <h1 className="text-3xl font-bold gradient-text mb-2">
                        RadFi Trading
                    </h1>
                    <p className="text-text-muted">
                        Trade, generate volume, and provide liquidity
                    </p>
                </div>

                {/* Tab Navigation - Casino Style */}
                <div className="flex justify-center">
                    <div className="tabs-casino overflow-x-auto whitespace-nowrap scrollbar-hide max-w-[90vw] md:max-w-none mx-auto no-scrollbar">
                        {tabs.map(tab => (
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

                {/* Tab Content */}
                <Suspense fallback={<TabLoader />}>
                    {activeTab === 'trade' && (
                        <TradePage />
                    )}

                    {activeTab === 'wallet' && (
                        <div className="max-w-4xl mx-auto">
                            <TradingWalletPanel />
                        </div>
                    )}

                    {activeTab === 'volume' && (
                        <div className="max-w-6xl mx-auto">
                            <VolumeBotPanel />
                        </div>
                    )}

                    {activeTab === 'liquidity' && (
                        <div className="max-w-4xl mx-auto">
                            <MarketMakerPanel />
                        </div>
                    )}
                </Suspense>

                {/* Beta Notice */}
                <div className="glass-card p-4 text-center max-w-2xl mx-auto">
                    <p className="text-yellow-400 text-sm flex items-center justify-center gap-2">
                        ⚠️ Trading features are in beta. Only trade with funds you can afford to lose.
                    </p>
                </div>
            </div>
        </div>
    );
}

export default TradingDashboard;
