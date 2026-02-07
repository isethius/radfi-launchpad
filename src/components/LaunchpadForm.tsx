import { useState, useMemo } from 'react';
import { Rocket, Info, AlertCircle, CheckCircle, ExternalLink } from 'lucide-react';
import { FEE_TIERS, getFeeTierLabel } from '../services/etchService';
import { getCompetitiveInfo, formatBps } from '../services/affiliateFees';
import { sanitizeUrl, sanitizeSocialHandle } from '../utils/sanitize';
import type { LaunchConfig, ConnectedWallet, FlywheelConfig } from '../types';

interface LaunchpadFormProps {
  wallet: ConnectedWallet;
  onLaunch: (config: LaunchConfig) => void;
  isLaunching: boolean;
  progress: string;
  progressDetail?: string;
  result: { success: boolean; runeId?: string; txId?: string; error?: string } | null;
  error: string | null;
  onValidateName: (name: string) => { valid: boolean; error?: string };
  onFormatName: (name: string) => string;
  flywheelConfig: FlywheelConfig;
  onFlywheelChange: (config: FlywheelConfig) => void;
  airdropEnabled: boolean;
  onAirdropToggle: (enabled: boolean) => void;
}

export function LaunchpadForm({
  wallet,
  onLaunch,
  isLaunching,
  progress,
  progressDetail,
  result,
  error,
  onValidateName,
  onFormatName,
  flywheelConfig,
  onFlywheelChange,
  airdropEnabled,
  onAirdropToggle,
}: LaunchpadFormProps) {
  const [runeName, setRuneName] = useState('');
  const [symbol, setSymbol] = useState('');
  const [description, setDescription] = useState('');
  const [feeTier, setFeeTier] = useState(5000); // 0.5% default
  const [diamondHandRate, setDiamondHandRate] = useState(50); // 50%
  const [lpAllocation, setLpAllocation] = useState(20); // 20%
  const [twitter, setTwitter] = useState('');
  const [telegram, setTelegram] = useState('');
  const [website, setWebsite] = useState('');
  const [nameError, setNameError] = useState<string | null>(null);

  const handleNameChange = (value: string) => {
    const formatted = onFormatName(value);
    setRuneName(formatted);

    if (formatted) {
      const validation = onValidateName(formatted);
      setNameError(validation.valid ? null : validation.error || null);
    } else {
      setNameError(null);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (nameError) return;

    const validation = onValidateName(runeName);
    if (!validation.valid) {
      setNameError(validation.error || 'Invalid rune name');
      return;
    }

    const config: LaunchConfig = {
      runeName,
      symbol: symbol || runeName.substring(0, 4),
      description,
      displayTicker: symbol || runeName,
      inscriptionType: 'text',
      inscriptionContent: description || `${runeName} - Launched via RadFi Launchpad`,
      feeTier,
      diamondHandRate: diamondHandRate / 100,
      lpAllocation: lpAllocation / 100,
      twitter: sanitizeSocialHandle(twitter),
      telegram: sanitizeSocialHandle(telegram),
      website: sanitizeUrl(website),
      userAddress: wallet.ordinalsAddress,
    };

    onLaunch(config);
  };

  const competitiveInfo = useMemo(() => getCompetitiveInfo(), []);

  return (
    <div className="max-w-full mx-auto w-full">
      <div className="glass-card overflow-hidden">
        {/* Header */}
        <div className="p-4 md:p-6 border-b border-white/5 bg-gradient-to-r from-miami-purple/10 to-miami-cyan/10">
          <h2 className="text-xl font-bold gradient-text flex items-center gap-2 uppercase tracking-wide">
            <Rocket className="w-5 h-5 text-miami-cyan" />
            Launch Your Rune
          </h2>
          <p className="text-text-secondary text-sm mt-1">
            Deploy a new rune token on Bitcoin L1 via RadFi
          </p>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-6">
          {/* Token Details */}
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-text-muted mb-2">
                Rune Name *
              </label>
              <div className={`input-casino ${nameError ? 'border-red-500' : ''}`}>
                <input
                  type="text"
                  value={runeName}
                  onChange={(e) => handleNameChange(e.target.value)}
                  placeholder="MYTOKENNAME"
                  className="w-full"
                  disabled={isLaunching}
                />
              </div>
              {nameError && (
                <p className="mt-1 text-sm text-red-500 flex items-center gap-1">
                  <AlertCircle className="w-3 h-3" />
                  {nameError}
                </p>
              )}
              <p className="mt-1 text-xs text-text-secondary">
                Uppercase letters A-Z only, 1-26 characters
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-text-muted mb-2">
                  Symbol
                </label>
                <div className="input-casino">
                  <input
                    type="text"
                    value={symbol}
                    onChange={(e) => setSymbol(e.target.value.toUpperCase())}
                    placeholder="TKN"
                    maxLength={10}
                    disabled={isLaunching}
                  />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-text-muted mb-2">
                  Pool Fee Tier
                </label>
                <div className="input-casino !p-0">
                  <select
                    value={feeTier}
                    onChange={(e) => setFeeTier(Number(e.target.value))}
                    className="w-full h-full px-4 py-3 bg-transparent border-none text-matrix-green focus:outline-none appearance-none cursor-pointer"
                    disabled={isLaunching}
                  >
                    {FEE_TIERS.map((tier) => (
                      <option key={tier.value} value={tier.value} className="bg-bg-primary text-text-primary">
                        {tier.label} {tier.value === 5000 && '(Lowest)'}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-text-muted mb-2">
                Description
              </label>
              <div className="input-casino">
                <textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Describe your token..."
                  rows={3}
                  className="w-full bg-transparent border-none text-matrix-green focus:outline-none resize-none placeholder:text-text-muted/50 text-base"
                  style={{ fontFamily: 'inherit' }}
                  disabled={isLaunching}
                />
              </div>
            </div>
          </div>

          {/* Allocation Settings */}
          <div className="space-y-4 pt-4 border-t border-white/10">
            <h3 className="text-sm font-semibold text-text-muted uppercase tracking-wider">Allocation Settings</h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="bg-white/5 p-4 rounded-xl border border-white/5">
                <label className="block text-sm text-miami-cyan mb-3 font-mono">
                  LP Allocation: <span className="text-white">{lpAllocation}%</span>
                </label>
                <input
                  type="range"
                  min="10"
                  max="50"
                  value={lpAllocation}
                  onChange={(e) => setLpAllocation(Number(e.target.value))}
                  disabled={isLaunching}
                />
              </div>
              <div className="bg-white/5 p-4 rounded-xl border border-white/5">
                <label className="block text-sm text-miami-pink mb-3 font-mono">
                  Diamond Hands: <span className="text-white">{diamondHandRate}%</span>
                </label>
                <input
                  type="range"
                  min="0"
                  max="100"
                  value={diamondHandRate}
                  onChange={(e) => setDiamondHandRate(Number(e.target.value))}
                  disabled={isLaunching}
                />
              </div>
            </div>
            <p className="text-xs text-text-muted text-center italic">
              Diamond Hands holders (1M+ tokens) receive {diamondHandRate}% of trading fees
            </p>
          </div>

          {/* Feature Toggles */}
          <div className="space-y-4 pt-4 border-t border-white/10">
            <label className="flex items-center gap-4 cursor-pointer group bg-black/20 p-3 rounded-xl border border-transparent hover:border-miami-cyan/30 transition-all">
              <input
                type="checkbox"
                checked={airdropEnabled}
                onChange={(e) => onAirdropToggle(e.target.checked)}
                disabled={isLaunching}
              />
              <span className="text-text-primary group-hover:text-miami-cyan transition-colors">Enable Automatic Airdrop on Launch</span>
            </label>

            <label className="flex items-center gap-4 cursor-pointer group bg-black/20 p-3 rounded-xl border border-transparent hover:border-miami-pink/30 transition-all">
              <input
                type="checkbox"
                checked={flywheelConfig.enabled}
                onChange={(e) => onFlywheelChange({ ...flywheelConfig, enabled: e.target.checked })}
                disabled={isLaunching}
              />
              <span className="text-text-primary group-hover:text-miami-pink transition-colors">
                Enable Flywheel (<span className="text-matrix-green">{formatBps(flywheelConfig.affiliateFeeBps)} swap fee</span>)
              </span>
            </label>
          </div>

          {/* Social Links */}
          <div className="space-y-4 pt-4 border-t border-white/10">
            <h3 className="text-sm font-semibold text-text-muted uppercase tracking-wider">Social Links (Optional)</h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="input-casino !py-2">
                <input
                  type="text"
                  value={twitter}
                  onChange={(e) => setTwitter(sanitizeSocialHandle(e.target.value))}
                  placeholder="Twitter/X"
                  className="!text-sm"
                  disabled={isLaunching}
                />
              </div>
              <div className="input-casino !py-2">
                <input
                  type="text"
                  value={telegram}
                  onChange={(e) => setTelegram(sanitizeSocialHandle(e.target.value))}
                  placeholder="Telegram"
                  className="!text-sm"
                  disabled={isLaunching}
                />
              </div>
              <div className="input-casino !py-2">
                <input
                  type="text"
                  value={website}
                  onChange={(e) => setWebsite(e.target.value)}
                  placeholder="Website"
                  className="!text-sm"
                  disabled={isLaunching}
                />
              </div>
            </div>
          </div>

          {/* Fee Summary */}
          <div className="p-4 bg-miami-cyan/5 rounded-xl border border-miami-cyan/10">
            <div className="flex items-center gap-2 mb-3">
              <Info className="w-4 h-4 text-miami-cyan" />
              <span className="text-sm font-bold text-miami-cyan uppercase">Fee Summary</span>
            </div>
            <div className="grid grid-cols-2 gap-2 text-sm">
              <div className="text-text-secondary">Launchpad Fee:</div>
              <div className="text-miami-cyan font-mono">0.5% (Lowest in market!)</div>
              <div className="text-text-secondary">Pool Fee:</div>
              <div className="text-white font-mono">{getFeeTierLabel(feeTier)}</div>
              <div className="text-text-secondary">Creator Receives:</div>
              <div className="text-matrix-green font-mono">99.5% of raised funds</div>
            </div>
          </div>

          {/* Progress / Result */}
          {isLaunching && (
            <div className="p-4 bg-blue-500/10 rounded-lg border border-blue-500/30">
              <div className="flex items-center gap-3">
                <div className="w-5 h-5 border-2 border-blue-500/30 border-t-blue-500 rounded-full animate-spin" />
                <div>
                  <p className="text-blue-400 font-medium">{progress}</p>
                  {progressDetail && (
                    <p className="text-blue-400/70 text-sm">{progressDetail}</p>
                  )}
                </div>
              </div>
            </div>
          )}

          {result && (
            <div className={`p-4 rounded-lg border ${result.success
              ? 'bg-green-500/10 border-green-500/30'
              : 'bg-red-500/10 border-red-500/30'
              }`}>
              {result.success ? (
                <div className="flex items-start gap-3">
                  <CheckCircle className="w-5 h-5 text-green-400 flex-shrink-0 mt-0.5" />
                  <div>
                    <p className="text-green-400 font-medium">Token Launched Successfully!</p>
                    <p className="text-green-400/70 text-sm mt-1">
                      Rune ID: {result.runeId}
                    </p>
                    {result.txId && (
                      <a
                        href={`https://mempool.space/tx/${result.txId}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-accent text-sm mt-2 hover:underline"
                      >
                        View Transaction <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                </div>
              ) : (
                <div className="flex items-start gap-3">
                  <AlertCircle className="w-5 h-5 text-red-400 flex-shrink-0 mt-0.5" />
                  <div>
                    <p className="text-red-400 font-medium">Launch Failed</p>
                    <p className="text-red-400/70 text-sm mt-1">{result.error}</p>
                  </div>
                </div>
              )}
            </div>
          )}

          {error && !result && (
            <div className="p-4 bg-red-500/10 rounded-lg border border-red-500/30">
              <div className="flex items-start gap-3">
                <AlertCircle className="w-5 h-5 text-red-400 flex-shrink-0 mt-0.5" />
                <p className="text-red-400">{error}</p>
              </div>
            </div>
          )}

          {/* Submit Button */}
          <button
            type="submit"
            disabled={isLaunching || !runeName || !!nameError}
            className="btn-neon w-full flex items-center justify-center gap-2 text-lg py-4"
          >
            <Rocket className="w-5 h-5" />
            {isLaunching ? 'LAUNCHING...' : 'LAUNCH TOKEN'}
          </button>
        </form>

        {/* Competitive Advantage Table */}
        <div className="p-4 md:p-6 bg-black/20 border-t border-white/5">
          <h3 className="text-sm font-semibold text-text-muted mb-4 uppercase tracking-wider">
            Why Launch With Us?
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-text-muted border-b border-white/10">
                  <th className="text-left py-3 font-medium">Feature</th>
                  <th className="text-center py-3 text-miami-cyan font-bold">Our Launchpad</th>
                  <th className="text-center py-3 text-text-muted/50 font-normal">Competitors</th>
                </tr>
              </thead>
              <tbody>
                {competitiveInfo.slice(0, 4).map((row, i) => (
                  <tr key={i} className="border-b border-white/5 last:border-0 hover:bg-white/5 transition-colors">
                    <td className="py-3 text-text-secondary">{row.feature}</td>
                    <td className="py-3 text-center text-miami-cyan font-mono shadow-cyan">{row.ourLaunchpad}</td>
                    <td className="py-3 text-center text-text-muted/40">{row.competitors}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}

export default LaunchpadForm;
