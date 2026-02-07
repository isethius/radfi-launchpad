import { Wallet, Download, Shield, AlertCircle } from 'lucide-react';

interface WalletConnectProps {
  onConnect: () => void;
  onInstall: () => void;
  isInstalled: boolean;
  isConnecting: boolean;
  error: string | null;
}

export function WalletConnect({
  onConnect,
  onInstall,
  isInstalled,
  isConnecting,
  error,
}: WalletConnectProps) {
  return (
    <div className="flex justify-center items-center min-h-[60vh] w-full">
      <div className="max-w-md w-full mx-auto">
        <div className="glass-card-neon p-8 text-center relative overflow-hidden">
          {/* Glow effect behind logo */}
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-32 h-32 bg-miami-pink/20 blur-[50px] rounded-full pointer-events-none" />

          <div className="relative z-10">
            <div className="w-20 h-20 rounded-full bg-black/40 border border-white/10 flex items-center justify-center mx-auto mb-6 backdrop-blur-md">
              <Wallet className="w-10 h-10 text-miami-cyan drop-shadow-[0_0_10px_rgba(0,212,255,0.6)]" />
            </div>
            <h2 className="text-2xl font-bold gradient-text mb-3 uppercase tracking-wide">
              Connect Your Wallet
            </h2>
            <p className="text-text-secondary mb-8 leading-relaxed">
              Connect your Xverse wallet to access the full RadFi casino experience.
            </p>

            {error && (
              <div className="mb-6 p-4 bg-red-500/10 border border-red-500/30 rounded-xl flex items-start gap-3 text-left">
                <AlertCircle className="w-5 h-5 text-red-400 flex-shrink-0 mt-0.5" />
                <p className="text-sm text-red-400">{error}</p>
              </div>
            )}

            {isInstalled ? (
              <button
                onClick={onConnect}
                disabled={isConnecting}
                className="btn-neon w-full flex items-center justify-center gap-3 py-4 text-base"
              >
                {isConnecting ? (
                  <>
                    <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    CONNECTING...
                  </>
                ) : (
                  <>
                    <Shield className="w-5 h-5" />
                    CONNECT XVERSE WALLET
                  </>
                )}
              </button>
            ) : (
              <button
                onClick={onInstall}
                className="btn-neon w-full flex items-center justify-center gap-3 py-4 text-base"
              >
                <Download className="w-5 h-5" />
                INSTALL XVERSE WALLET
              </button>
            )}

            <div className="mt-8 pt-8 border-t border-white/10">
              <h3 className="text-xs font-bold text-text-muted mb-4 uppercase tracking-widest">
                XVERSE FEATURES
              </h3>
              <ul className="space-y-3 text-sm text-text-secondary text-left pl-4">
                <li className="flex items-center gap-3">
                  <span className="w-1.5 h-1.5 rounded-full bg-miami-pink shadow-[0_0_5px_#ff2d92]" />
                  Native Bitcoin L1 support
                </li>
                <li className="flex items-center gap-3">
                  <span className="w-1.5 h-1.5 rounded-full bg-miami-cyan shadow-[0_0_5px_#00d4ff]" />
                  Runes & Ordinals compatible
                </li>
                <li className="flex items-center gap-3">
                  <span className="w-1.5 h-1.5 rounded-full bg-matrix-green shadow-[0_0_5px_#00ff41]" />
                  Secure PSBT signing
                </li>
              </ul>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default WalletConnect;
