/**
 * TokenList Component
 *
 * Displays a searchable, sortable list of RadFi tokens with prices, volume, and market cap.
 */

import { useState } from 'react';
import { Search, RefreshCw, ChevronUp, ChevronDown, Coins } from 'lucide-react';
import { useTokens, type SortField } from '../hooks/useTokens';
import { formatPrice, formatLargeNumber } from '../services/tokenService';

interface TokenListProps {
    onSelectToken?: (runeId: string) => void;
}

function SortIcon({
    field,
    sortBy,
    sortDescending
}: {
    field: SortField
    sortBy: SortField
    sortDescending: boolean
}) {
    if (sortBy !== field) return null;
    return sortDescending ? (
        <ChevronDown className="w-4 h-4" />
    ) : (
        <ChevronUp className="w-4 h-4" />
    );
}

export function TokenList({ onSelectToken }: TokenListProps) {
    const {
        filteredTokens,
        isLoading,
        error,
        searchQuery,
        sortBy,
        sortDescending,
        setSearchQuery,
        setSortBy,
        toggleSortDirection,
        refresh,
    } = useTokens();

    const [isRefreshing, setIsRefreshing] = useState(false);

    const handleRefresh = async () => {
        setIsRefreshing(true);
        await refresh();
        setIsRefreshing(false);
    };

    const handleSort = (field: SortField) => {
        if (sortBy === field) {
            toggleSortDirection();
        } else {
            setSortBy(field);
        }
    };

    if (error) {
        return (
            <div className="max-w-4xl mx-auto">
                <div className="bg-bg-secondary rounded-xl border border-red-500/30 p-8 text-center">
                    <div className="text-red-400 mb-4">Error loading tokens: {error}</div>
                    <button
                        onClick={handleRefresh}
                        className="px-4 py-2 bg-accent/20 text-accent rounded-lg hover:bg-accent/30 transition-colors"
                    >
                        Try Again
                    </button>
                </div>
            </div>
        );
    }

    return (
        <div className="max-w-full mx-auto w-full">
            <div className="bg-bg-secondary rounded-xl border border-accent/30 overflow-hidden">
                {/* Header */}
                <div className="p-4 border-b border-accent/20">
                    <div className="flex flex-col sm:flex-row gap-4 items-center justify-between">
                        <div className="flex items-center gap-2">
                            <Coins className="w-5 h-5 text-accent" />
                            <h2 className="text-lg font-semibold text-text-primary">All Tokens</h2>
                            <span className="text-sm text-text-secondary">
                                ({filteredTokens.length})
                            </span>
                        </div>

                        <div className="flex items-center gap-3 w-full sm:w-auto">
                            {/* Search Input */}
                            <div className="relative flex-1 sm:flex-none sm:w-64">
                                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-secondary" />
                                <input
                                    type="text"
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                    placeholder="Search tokens..."
                                    className="w-full pl-10 pr-4 py-2 bg-bg-primary border border-accent/30 rounded-lg text-sm text-text-primary placeholder:text-text-secondary focus:outline-none focus:border-accent transition-colors"
                                />
                            </div>

                            {/* Refresh Button */}
                            <button
                                onClick={handleRefresh}
                                disabled={isRefreshing}
                                className="p-2 bg-bg-primary border border-accent/30 rounded-lg hover:border-accent transition-colors disabled:opacity-50"
                                title="Refresh"
                            >
                                <RefreshCw className={`w-4 h-4 text-accent ${isRefreshing ? 'animate-spin' : ''}`} />
                            </button>
                        </div>
                    </div>
                </div>

                {/* Table */}
                <div className="overflow-x-auto">
                    <table className="w-full">
                        <thead>
                            <tr className="border-b border-accent/20 text-left text-sm text-text-secondary">
                                <th className="px-4 py-3 font-medium">
                                    <button
                                        onClick={() => handleSort('name')}
                                        className="flex items-center gap-1 hover:text-text-primary transition-colors"
                                    >
                                        Token
                                        <SortIcon field="name" sortBy={sortBy} sortDescending={sortDescending} />
                                    </button>
                                </th>
                                <th className="px-4 py-3 font-medium text-right">
                                    <button
                                        onClick={() => handleSort('price')}
                                        className="flex items-center gap-1 ml-auto hover:text-text-primary transition-colors"
                                    >
                                        Price
                                        <SortIcon field="price" sortBy={sortBy} sortDescending={sortDescending} />
                                    </button>
                                </th>
                                <th className="px-4 py-3 font-medium text-right hidden sm:table-cell">
                                    <button
                                        onClick={() => handleSort('volume')}
                                        className="flex items-center gap-1 ml-auto hover:text-text-primary transition-colors"
                                    >
                                        24h Volume
                                        <SortIcon field="volume" sortBy={sortBy} sortDescending={sortDescending} />
                                    </button>
                                </th>
                                <th className="px-4 py-3 font-medium text-right hidden md:table-cell">
                                    <button
                                        onClick={() => handleSort('marketCap')}
                                        className="flex items-center gap-1 ml-auto hover:text-text-primary transition-colors"
                                    >
                                        Market Cap
                                        <SortIcon field="marketCap" sortBy={sortBy} sortDescending={sortDescending} />
                                    </button>
                                </th>
                                <th className="px-4 py-3 font-medium text-right">
                                    Action
                                </th>
                            </tr>
                        </thead>
                        <tbody>
                            {isLoading && filteredTokens.length === 0 ? (
                                // Loading skeleton
                                Array.from({ length: 5 }).map((_, i) => (
                                    <tr key={i} className="border-b border-accent/10">
                                        <td className="px-4 py-4">
                                            <div className="flex items-center gap-3">
                                                <div className="w-8 h-8 bg-accent/20 rounded-full animate-pulse" />
                                                <div className="space-y-1">
                                                    <div className="w-24 h-4 bg-accent/20 rounded animate-pulse" />
                                                    <div className="w-16 h-3 bg-accent/10 rounded animate-pulse" />
                                                </div>
                                            </div>
                                        </td>
                                        <td className="px-4 py-4 text-right">
                                            <div className="w-16 h-4 bg-accent/20 rounded animate-pulse ml-auto" />
                                        </td>
                                        <td className="px-4 py-4 text-right hidden sm:table-cell">
                                            <div className="w-20 h-4 bg-accent/20 rounded animate-pulse ml-auto" />
                                        </td>
                                        <td className="px-4 py-4 text-right hidden md:table-cell">
                                            <div className="w-20 h-4 bg-accent/20 rounded animate-pulse ml-auto" />
                                        </td>
                                        <td className="px-4 py-4 text-right">
                                            <div className="w-16 h-8 bg-accent/20 rounded animate-pulse ml-auto" />
                                        </td>
                                    </tr>
                                ))
                            ) : filteredTokens.length === 0 ? (
                                <tr>
                                    <td colSpan={5} className="px-4 py-12 text-center text-text-secondary">
                                        {searchQuery ? 'No tokens match your search' : 'No tokens available'}
                                    </td>
                                </tr>
                            ) : (
                                filteredTokens.map((token) => (
                                    <tr
                                        key={token.runeId}
                                        className="border-b border-accent/10 hover:bg-accent/5 transition-colors cursor-pointer"
                                        onClick={() => onSelectToken?.(token.runeId)}
                                    >
                                        <td className="px-4 py-4">
                                            <div className="flex items-center gap-3">
                                                <div className="w-8 h-8 bg-accent/20 rounded-full flex items-center justify-center text-accent font-bold text-sm">
                                                    {token.symbol?.charAt(0) || 'R'}
                                                </div>
                                                <div>
                                                    <div className="font-medium text-text-primary">
                                                        {token.displayTicker || token.symbol}
                                                    </div>
                                                    <div className="text-xs text-text-secondary">
                                                        {token.runeName}
                                                    </div>
                                                </div>
                                            </div>
                                        </td>
                                        <td className="px-4 py-4 text-right">
                                            <span className="text-text-primary font-medium">
                                                {formatPrice(token.priceUsd)}
                                            </span>
                                        </td>
                                        <td className="px-4 py-4 text-right hidden sm:table-cell">
                                            <span className="text-text-secondary">
                                                {formatLargeNumber(token.volume24h)}
                                            </span>
                                        </td>
                                        <td className="px-4 py-4 text-right hidden md:table-cell">
                                            <span className="text-text-secondary">
                                                {formatLargeNumber(token.marketCap)}
                                            </span>
                                        </td>
                                        <td className="px-4 py-4 text-right">
                                            <button
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    onSelectToken?.(token.runeId);
                                                }}
                                                className="px-3 py-1.5 bg-accent/20 text-accent text-sm rounded-lg hover:bg-accent/30 transition-colors"
                                            >
                                                View
                                            </button>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>

                {/* Footer */}
                {filteredTokens.length > 0 && (
                    <div className="px-4 py-3 border-t border-accent/20 text-sm text-text-secondary">
                        Showing {filteredTokens.length} tokens • Prices update every 30 seconds
                    </div>
                )}
            </div>
        </div>
    );
}

export default TokenList;
