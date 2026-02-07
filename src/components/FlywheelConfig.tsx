import { useMemo } from 'react';
import { Settings, TrendingUp, Coins, Building, Gift, Info } from 'lucide-react';
import {
  FLYWHEEL_PRESETS,
  formatBps,
  validateFlywheelAllocation,
  getCompetitiveInfo,
} from '../services/affiliateFees';
import type { FlywheelConfig as FlywheelConfigType } from '../types';

interface FlywheelConfigProps {
  config: FlywheelConfigType;
  onChange: (config: FlywheelConfigType) => void;
}

export function FlywheelConfig({ config, onChange }: FlywheelConfigProps) {
  const validation = validateFlywheelAllocation(config.allocation);
  const competitiveInfo = useMemo(() => getCompetitiveInfo(), []);

  const handleAllocationChange = (key: keyof FlywheelConfigType['allocation'], value: number) => {
    onChange({
      ...config,
      allocation: {
        ...config.allocation,
        [key]: value,
      },
    });
  };

  const handlePresetSelect = (presetKey: keyof typeof FLYWHEEL_PRESETS) => {
    const preset = FLYWHEEL_PRESETS[presetKey];
    onChange(preset.config);
  };

  const handleFeeChange = (bps: number) => {
    onChange({
      ...config,
      affiliateFeeBps: bps,
    });
  };

  return (
    <div className="max-w-full mx-auto w-full">
      <div className="bg-bg-secondary rounded-xl border border-accent/30 overflow-hidden">
        {/* Header */}
        <div className="p-6 border-b border-accent/20">
          <h2 className="text-xl font-bold text-text-primary flex items-center gap-2">
            <Settings className="w-5 h-5 text-accent" />
            Flywheel Configuration
          </h2>
          <p className="text-text-secondary text-sm mt-1">
            Configure how affiliate fees power your token's growth
          </p>
        </div>

        <div className="p-6 space-y-6">
          {/* Enable Toggle */}
          <div className="flex items-center justify-between p-4 bg-bg-primary rounded-lg border border-accent/20">
            <div>
              <h3 className="font-medium text-text-primary">Enable Flywheel</h3>
              <p className="text-sm text-text-secondary">
                Collect fees on swaps to fund growth
              </p>
            </div>
            <label className="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                checked={config.enabled}
                onChange={(e) => onChange({ ...config, enabled: e.target.checked })}
                className="sr-only peer"
              />
              <div className="w-11 h-6 bg-bg-secondary peer-focus:outline-none peer-focus:ring-2 peer-focus:ring-accent/50 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-text-secondary after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-accent peer-checked:after:bg-bg-primary"></div>
            </label>
          </div>

          {config.enabled && (
            <>
              {/* Fee Rate */}
              <div>
                <label className="block text-sm font-medium text-text-primary mb-2">
                  Swap Fee Rate: {formatBps(config.affiliateFeeBps)}
                </label>
                <input
                  type="range"
                  min={5000}
                  max={30000}
                  step={5000}
                  value={config.affiliateFeeBps}
                  onChange={(e) => handleFeeChange(Number(e.target.value))}
                  className="w-full accent-accent"
                />
                <div className="flex justify-between text-xs text-text-secondary mt-1">
                  <span>0.5%</span>
                  <span>1%</span>
                  <span>1.5%</span>
                  <span>2%</span>
                  <span>2.5%</span>
                  <span>3%</span>
                </div>
              </div>

              {/* Presets */}
              <div>
                <label className="block text-sm font-medium text-text-primary mb-3">
                  Quick Presets
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {Object.entries(FLYWHEEL_PRESETS).map(([key, preset]) => (
                    <button
                      key={key}
                      onClick={() => handlePresetSelect(key as keyof typeof FLYWHEEL_PRESETS)}
                      className="p-3 bg-bg-primary border border-accent/20 rounded-lg text-left hover:border-accent/50 transition-colors"
                    >
                      <div className="font-medium text-text-primary text-sm">
                        {preset.name}
                      </div>
                      <div className="text-xs text-text-secondary mt-1">
                        {preset.description}
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Allocation Sliders */}
              <div className="space-y-4">
                <label className="block text-sm font-medium text-text-primary">
                  Fee Allocation (must total 100%)
                </label>

                {/* LP Rewards */}
                <div className="flex items-center gap-4">
                  <div className="w-8 h-8 rounded bg-blue-500/20 flex items-center justify-center">
                    <TrendingUp className="w-4 h-4 text-blue-400" />
                  </div>
                  <div className="flex-1">
                    <div className="flex justify-between text-sm mb-1">
                      <span className="text-text-secondary">LP Rewards</span>
                      <span className="text-text-primary font-mono">{config.allocation.lpRewards}%</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={config.allocation.lpRewards}
                      onChange={(e) => handleAllocationChange('lpRewards', Number(e.target.value))}
                      className="w-full accent-blue-500"
                    />
                  </div>
                </div>

                {/* Buybacks */}
                <div className="flex items-center gap-4">
                  <div className="w-8 h-8 rounded bg-green-500/20 flex items-center justify-center">
                    <Coins className="w-4 h-4 text-green-400" />
                  </div>
                  <div className="flex-1">
                    <div className="flex justify-between text-sm mb-1">
                      <span className="text-text-secondary">Token Buybacks</span>
                      <span className="text-text-primary font-mono">{config.allocation.buybacks}%</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={config.allocation.buybacks}
                      onChange={(e) => handleAllocationChange('buybacks', Number(e.target.value))}
                      className="w-full accent-green-500"
                    />
                  </div>
                </div>

                {/* Treasury */}
                <div className="flex items-center gap-4">
                  <div className="w-8 h-8 rounded bg-purple-500/20 flex items-center justify-center">
                    <Building className="w-4 h-4 text-purple-400" />
                  </div>
                  <div className="flex-1">
                    <div className="flex justify-between text-sm mb-1">
                      <span className="text-text-secondary">Treasury</span>
                      <span className="text-text-primary font-mono">{config.allocation.treasury}%</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={config.allocation.treasury}
                      onChange={(e) => handleAllocationChange('treasury', Number(e.target.value))}
                      className="w-full accent-purple-500"
                    />
                  </div>
                </div>

                {/* Holder Airdrops */}
                <div className="flex items-center gap-4">
                  <div className="w-8 h-8 rounded bg-yellow-500/20 flex items-center justify-center">
                    <Gift className="w-4 h-4 text-yellow-400" />
                  </div>
                  <div className="flex-1">
                    <div className="flex justify-between text-sm mb-1">
                      <span className="text-text-secondary">Holder Airdrops</span>
                      <span className="text-text-primary font-mono">{config.allocation.holderAirdrops}%</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={config.allocation.holderAirdrops}
                      onChange={(e) => handleAllocationChange('holderAirdrops', Number(e.target.value))}
                      className="w-full accent-yellow-500"
                    />
                  </div>
                </div>

                {/* Validation */}
                {!validation.valid && (
                  <p className="text-red-400 text-sm">{validation.error}</p>
                )}
              </div>

              {/* Summary */}
              <div className="p-4 bg-accent/10 rounded-lg border border-accent/30">
                <div className="flex items-center gap-2 mb-3">
                  <Info className="w-4 h-4 text-accent" />
                  <span className="text-sm font-semibold text-accent">How It Works</span>
                </div>
                <p className="text-sm text-text-secondary">
                  When users swap your token on RadFi, {formatBps(config.affiliateFeeBps)} of the swap amount
                  is collected as an affiliate fee. This fee is then distributed according to your allocation:
                </p>
                <ul className="mt-2 space-y-1 text-sm text-text-secondary">
                  <li>* {config.allocation.lpRewards}% rewards liquidity providers</li>
                  <li>* {config.allocation.buybacks}% buys back your token</li>
                  <li>* {config.allocation.treasury}% goes to your treasury</li>
                  <li>* {config.allocation.holderAirdrops}% rewards holders via airdrops</li>
                </ul>
              </div>
            </>
          )}

          {/* Competitive Comparison */}
          <div className="pt-4 border-t border-accent/20">
            <h3 className="text-sm font-semibold text-text-primary mb-3">
              Feature Comparison
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-text-secondary">
                    <th className="text-left py-2">Feature</th>
                    <th className="text-center py-2 text-accent">Our Launchpad</th>
                    <th className="text-center py-2">Competitors</th>
                  </tr>
                </thead>
                <tbody>
                  {competitiveInfo.map((row, i) => (
                    <tr key={i} className="border-t border-accent/10">
                      <td className="py-2 text-text-secondary">{row.feature}</td>
                      <td className="py-2 text-center text-accent font-mono">{row.ourLaunchpad}</td>
                      <td className="py-2 text-center text-text-secondary/70">{row.competitors}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default FlywheelConfig;
