import { useState, useCallback } from 'react';
import { Send, Upload, AlertCircle, CheckCircle, Download, Users } from 'lucide-react';
import {
  parseRecipientsInput,
  normalizeRecipients,
  executeAirdrop,
  calculateTotalAmount,
  fromBaseUnits,
  getAirdropLimits,
  exportAirdropPayload,
} from '../services/airdropService';
import type { RawRecipient, NormalizedRecipient, AirdropProgress } from '../types';

export function AirdropTool() {
  const [runeId, setRuneId] = useState('');
  const [decimals, setDecimals] = useState(2);
  const [uniformAmount, setUniformAmount] = useState('');
  const [recipientsText, setRecipientsText] = useState('');
  const [parsedRecipients, setParsedRecipients] = useState<RawRecipient[]>([]);
  const [normalizedRecipients, setNormalizedRecipients] = useState<NormalizedRecipient[]>([]);
  const [parseStats, setParseStats] = useState<{ duplicates: number; invalid: number } | null>(null);
  const [normalizeErrors, setNormalizeErrors] = useState<{ address: string; error: string }[]>([]);

  const [isParsing, setIsParsing] = useState(false);
  const [isNormalizing, setIsNormalizing] = useState(false);
  const [isAirdropping, setIsAirdropping] = useState(false);
  const [progress, setProgress] = useState<AirdropProgress | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [successCount, setSuccessCount] = useState<number | null>(null);

  const limits = getAirdropLimits();

  const handleParse = useCallback(() => {
    if (!recipientsText.trim()) {
      setError('Please enter recipient addresses');
      return;
    }

    setIsParsing(true);
    setError(null);

    try {
      const result = parseRecipientsInput(recipientsText);
      setParsedRecipients(result.recipients);
      setParseStats({
        duplicates: result.duplicatesRemoved,
        invalid: result.invalidLinesSkipped,
      });
      setNormalizedRecipients([]);
      setNormalizeErrors([]);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Parse failed';
      setError(errorMessage);
    } finally {
      setIsParsing(false);
    }
  }, [recipientsText]);

  const handleNormalize = useCallback(async () => {
    if (parsedRecipients.length === 0) {
      setError('No recipients parsed');
      return;
    }

    if (!uniformAmount && parsedRecipients.some(r => !r.rawAmount)) {
      setError('Please set a uniform amount or include amounts with each address');
      return;
    }

    setIsNormalizing(true);
    setError(null);

    try {
      const result = await normalizeRecipients({
        runeId,
        recipients: parsedRecipients,
        uniformAmount: uniformAmount || undefined,
        decimals,
      });

      setNormalizedRecipients(result.normalized);
      setNormalizeErrors(result.errors);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Normalization failed';
      setError(errorMessage);
    } finally {
      setIsNormalizing(false);
    }
  }, [parsedRecipients, uniformAmount, runeId, decimals]);

  const handleAirdrop = useCallback(async () => {
    if (normalizedRecipients.length === 0) {
      setError('No recipients to airdrop');
      return;
    }

    if (!runeId) {
      setError('Please enter the Rune ID');
      return;
    }

    setIsAirdropping(true);
    setError(null);
    setProgress(null);
    setSuccessCount(null);

    try {
      const result = await executeAirdrop(runeId, normalizedRecipients, (p) => {
        setProgress(p);
      });

      setSuccessCount(result.totalSent);

      if (result.totalFailed > 0) {
        setError(`${result.totalFailed} transfers failed`);
      }
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Airdrop failed';
      setError(errorMessage);
    } finally {
      setIsAirdropping(false);
    }
  }, [normalizedRecipients, runeId]);

  const handleExport = useCallback(() => {
    if (normalizedRecipients.length === 0) return;

    const payload = exportAirdropPayload(runeId, normalizedRecipients, decimals);
    const blob = new Blob([payload], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `airdrop-${runeId}-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }, [normalizedRecipients, runeId, decimals]);

  const handleFileUpload = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const text = event.target?.result as string;
      setRecipientsText(text);
    };
    reader.readAsText(file);
  }, []);

  const totalAmount = normalizedRecipients.length > 0
    ? fromBaseUnits(calculateTotalAmount(normalizedRecipients), decimals)
    : '0';

  return (
    <div className="max-w-full mx-auto w-full">
      <div className="bg-bg-secondary rounded-xl border border-accent/30 overflow-hidden">
        {/* Header */}
        <div className="p-6 border-b border-accent/20">
          <h2 className="text-xl font-bold text-text-primary flex items-center gap-2">
            <Send className="w-5 h-5 text-accent" />
            Airdrop Tool
          </h2>
          <p className="text-text-secondary text-sm mt-1">
            Distribute tokens to multiple recipients
          </p>
        </div>

        <div className="p-6 space-y-6">
          {/* Configuration */}
          <div className="grid grid-cols-3 gap-4">
            <div>
              <label className="block text-sm font-medium text-text-primary mb-2">
                Rune ID *
              </label>
              <input
                type="text"
                value={runeId}
                onChange={(e) => setRuneId(e.target.value)}
                placeholder="840000:123"
                className="w-full px-4 py-2 bg-bg-primary border border-accent/30 rounded-lg text-text-primary placeholder:text-text-secondary/50 focus:outline-none focus:ring-2 focus:ring-accent/50 font-mono"
                disabled={isAirdropping}
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-text-primary mb-2">
                Decimals
              </label>
              <input
                type="number"
                value={decimals}
                onChange={(e) => setDecimals(Number(e.target.value))}
                min={0}
                max={18}
                className="w-full px-4 py-2 bg-bg-primary border border-accent/30 rounded-lg text-text-primary focus:outline-none focus:ring-2 focus:ring-accent/50"
                disabled={isAirdropping}
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-text-primary mb-2">
                Uniform Amount
              </label>
              <input
                type="text"
                value={uniformAmount}
                onChange={(e) => setUniformAmount(e.target.value)}
                placeholder="100"
                className="w-full px-4 py-2 bg-bg-primary border border-accent/30 rounded-lg text-text-primary placeholder:text-text-secondary/50 focus:outline-none focus:ring-2 focus:ring-accent/50"
                disabled={isAirdropping}
              />
            </div>
          </div>

          {/* Recipients Input */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-sm font-medium text-text-primary">
                Recipient Addresses
              </label>
              <label className="flex items-center gap-2 text-sm text-accent cursor-pointer hover:underline">
                <Upload className="w-4 h-4" />
                Upload CSV
                <input
                  type="file"
                  accept=".csv,.txt"
                  onChange={handleFileUpload}
                  className="hidden"
                  disabled={isAirdropping}
                />
              </label>
            </div>
            <textarea
              value={recipientsText}
              onChange={(e) => setRecipientsText(e.target.value)}
              placeholder={`One Taproot address per line (bc1p...):\n\nbc1p... 100\nbc1p... 200\nbc1p...`}
              rows={8}
              className="w-full px-4 py-3 bg-bg-primary border border-accent/30 rounded-lg text-text-primary placeholder:text-text-secondary/50 focus:outline-none focus:ring-2 focus:ring-accent/50 font-mono text-sm resize-none"
              disabled={isAirdropping}
            />
            <p className="mt-1 text-xs text-text-secondary">
              Max {limits.maxRecipientsPerBatch} recipients per batch
            </p>
          </div>

          {/* Parse Button */}
          <button
            onClick={handleParse}
            disabled={isParsing || isAirdropping || !recipientsText.trim()}
            className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-bg-primary border border-accent/30 rounded-lg text-text-primary hover:bg-accent/10 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isParsing ? (
              <>
                <div className="w-4 h-4 border-2 border-text-primary/30 border-t-text-primary rounded-full animate-spin" />
                Parsing...
              </>
            ) : (
              <>
                <Users className="w-4 h-4" />
                Parse Recipients
              </>
            )}
          </button>

          {/* Parse Results */}
          {parsedRecipients.length > 0 && (
            <div className="p-4 bg-accent/10 rounded-lg border border-accent/30">
              <div className="flex items-center justify-between mb-2">
                <span className="text-accent font-medium">
                  {parsedRecipients.length} recipients parsed
                </span>
                {parseStats && (parseStats.duplicates > 0 || parseStats.invalid > 0) && (
                  <span className="text-text-secondary text-sm">
                    {parseStats.duplicates > 0 && `${parseStats.duplicates} duplicates removed`}
                    {parseStats.duplicates > 0 && parseStats.invalid > 0 && ', '}
                    {parseStats.invalid > 0 && `${parseStats.invalid} invalid skipped`}
                  </span>
                )}
              </div>
              <button
                onClick={handleNormalize}
                disabled={isNormalizing || isAirdropping}
                className="w-full flex items-center justify-center gap-2 px-4 py-2 bg-accent text-bg-primary rounded-lg hover:bg-accent/90 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isNormalizing ? 'Validating...' : 'Validate & Prepare'}
              </button>
            </div>
          )}

          {/* Normalized Results */}
          {normalizedRecipients.length > 0 && (
            <div className="p-4 bg-green-500/10 rounded-lg border border-green-500/30">
              <div className="flex items-center gap-2 mb-3">
                <CheckCircle className="w-5 h-5 text-green-400" />
                <span className="text-green-400 font-medium">
                  {normalizedRecipients.length} recipients ready
                </span>
              </div>
              <div className="grid grid-cols-2 gap-4 text-sm mb-4">
                <div>
                  <span className="text-text-secondary">Total Amount:</span>
                  <span className="ml-2 text-text-primary font-mono">{totalAmount}</span>
                </div>
                {normalizeErrors.length > 0 && (
                  <div>
                    <span className="text-yellow-400">{normalizeErrors.length} errors</span>
                  </div>
                )}
              </div>
              <div className="flex gap-2">
                <button
                  onClick={handleAirdrop}
                  disabled={isAirdropping}
                  className="flex-1 flex items-center justify-center gap-2 px-4 py-3 bg-accent text-bg-primary font-semibold rounded-lg hover:bg-accent/90 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isAirdropping ? (
                    <>
                      <div className="w-4 h-4 border-2 border-bg-primary/30 border-t-bg-primary rounded-full animate-spin" />
                      Sending...
                    </>
                  ) : (
                    <>
                      <Send className="w-4 h-4" />
                      Execute Airdrop
                    </>
                  )}
                </button>
                <button
                  onClick={handleExport}
                  className="px-4 py-3 bg-bg-primary border border-accent/30 rounded-lg text-text-primary hover:bg-accent/10 transition-colors"
                  title="Export JSON"
                >
                  <Download className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {/* Progress */}
          {progress && (
            <div className="p-4 bg-blue-500/10 rounded-lg border border-blue-500/30">
              <div className="flex items-center justify-between mb-2">
                <span className="text-blue-400 font-medium">
                  Progress: {progress.completed}/{progress.total}
                </span>
                <span className="text-text-secondary text-sm">
                  {progress.successful} sent, {progress.failed} failed
                </span>
              </div>
              <div className="w-full h-2 bg-bg-primary rounded-full overflow-hidden">
                <div
                  className="h-full bg-accent transition-all duration-300"
                  style={{ width: `${(progress.completed / progress.total) * 100}%` }}
                />
              </div>
              {progress.currentRecipient && (
                <p className="mt-2 text-xs text-text-secondary font-mono truncate">
                  Current: {progress.currentRecipient}
                </p>
              )}
            </div>
          )}

          {/* Success */}
          {successCount !== null && (
            <div className="p-4 bg-green-500/10 rounded-lg border border-green-500/30">
              <div className="flex items-center gap-2">
                <CheckCircle className="w-5 h-5 text-green-400" />
                <span className="text-green-400 font-medium">
                  Airdrop Complete! {successCount} tokens sent.
                </span>
              </div>
            </div>
          )}

          {/* Error */}
          {error && (
            <div className="p-4 bg-red-500/10 rounded-lg border border-red-500/30">
              <div className="flex items-start gap-2">
                <AlertCircle className="w-5 h-5 text-red-400 flex-shrink-0 mt-0.5" />
                <p className="text-red-400">{error}</p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default AirdropTool;
