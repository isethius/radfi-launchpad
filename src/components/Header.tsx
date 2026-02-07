import { Wallet, LogOut, Zap } from 'lucide-react';
import type { ConnectedWallet } from '../types';
import { truncateAddress } from '../services/walletService';

interface HeaderProps {
  wallet: ConnectedWallet | null;
  isAuthenticated: boolean;
  onConnect: () => void;
  onDisconnect: () => void;
  isConnecting: boolean;
}

export function Header({
  wallet,
  isAuthenticated,
  onConnect,
  onDisconnect,
  isConnecting,
}: HeaderProps) {
  return (
    <header className="sticky top-0 z-50 px-4 pt-4">
      <div className="max-w-7xl mx-auto glass-card border-none backdrop-blur-md px-3 py-3 md:px-6 md:py-4 flex items-center justify-between">
        {/* Logo */}
        <div className="flex items-center gap-3 md:gap-4 shrink-0">
          <div className="w-10 h-10 md:w-12 md:h-12 rounded-xl bg-gradient-to-br from-miami-purple to-miami-cyan p-[1px]">
            <div className="w-full h-full bg-bg-primary rounded-[11px] flex items-center justify-center">
              <Zap className="w-5 h-5 md:w-6 md:h-6 text-miami-cyan drop-shadow-[0_0_8px_rgba(0,212,255,0.8)]" />
            </div>
          </div>
          <div>
            <h1 className="text-lg md:text-xl font-bold gradient-text tracking-tight uppercase leading-tight">
              RadFi <span className="hidden xs:inline">Launchpad</span>
            </h1>
            <p className="hidden md:block text-xs text-text-muted font-mono tracking-wider">
              POWERED BY YEN
            </p>
          </div>
        </div>

        {/* Wallet Connection */}
        <div className="flex items-center gap-2 md:gap-4">
          {wallet?.connected ? (
            <>
              {/* Auth Status - Hidden on Mobile */}
              <div className={`hidden md:block px-3 py-1.5 rounded-lg text-xs font-mono border ${isAuthenticated
                ? 'bg-miami-cyan/10 border-miami-cyan/30 text-miami-cyan'
                : 'bg-yellow-500/10 border-yellow-500/30 text-yellow-500'
                }`}>
                {isAuthenticated ? 'AUTHENTICATED' : 'NOT SIGNED IN'}
              </div>

              {/* Address Display - Compact on Mobile */}
              <div className="px-3 py-2 md:px-4 md:py-2 bg-black/40 rounded-xl border border-white/10 flex items-center gap-2 md:gap-3">
                <Wallet className="w-4 h-4 text-miami-pink" />
                <span className="font-mono text-sm text-text-primary matrix-number-dim">
                  <span className="md:hidden">{truncateAddress(wallet.ordinalsAddress, 4)}</span>
                  <span className="hidden md:inline">{truncateAddress(wallet.ordinalsAddress, 6)}</span>
                </span>
              </div>

              {/* Disconnect Button */}
              <button
                onClick={onDisconnect}
                className="p-2 hover:bg-red-500/20 hover:text-red-400 text-text-muted rounded-xl transition-all"
                title="Disconnect Wallet"
              >
                <LogOut className="w-5 h-5" />
              </button>
            </>
          ) : (
            <button
              onClick={onConnect}
              disabled={isConnecting}
              className="btn-neon flex items-center gap-2 px-3 py-2 md:px-6 md:py-3 text-sm"
            >
              <Wallet className="w-4 h-4" />
              <span className="hidden md:inline">{isConnecting ? 'CONNECTING...' : 'CONNECT WALLET'}</span>
              <span className="md:hidden">CONNECT</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
}

export default Header;
