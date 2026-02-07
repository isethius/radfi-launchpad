/**
 * Airdrop Service
 *
 * Handles batch token distribution via RadFi API.
 * Adapted from YenTecSolutions airdrop service.
 */

import { logger } from '../utils/logger';
import { radfiApi } from './radfiApi';
import { signPsbt, getWalletState } from './walletService';
import type { RawRecipient, NormalizedRecipient, AirdropConfig, AirdropProgress, AirdropResult, TransferResult } from '../types';

// Configuration
const MAX_RECIPIENTS_PER_BATCH = 500;
const TRANSFER_DELAY_MS = 500;

// ============================================
// Address Validation
// ============================================

/**
 * Validates Taproot address format (bc1p...).
 */
export function isTaprootAddress(address: string): boolean {
  const taprootRegex = /^bc1p[ac-hj-np-z02-9]{58}$/i;
  return taprootRegex.test(address);
}

/**
 * Validates a recipient address.
 */
export function isValidRecipientAddress(address: string): boolean {
  return isTaprootAddress(address);
}

// ============================================
// Amount Conversion
// ============================================

/**
 * Converts human-readable amount to base units (BigInt).
 */
export function toBaseUnits(amount: string, decimals: number): bigint {
  const cleanAmount = amount.replace(/,/g, '').trim();

  if (!cleanAmount || isNaN(Number(cleanAmount))) {
    throw new Error(`Invalid amount: "${amount}"`);
  }

  const numAmount = parseFloat(cleanAmount);
  if (numAmount <= 0) {
    throw new Error('Amount must be greater than 0');
  }

  if (numAmount > 1_000_000_000_000) {
    throw new Error('Amount exceeds maximum (1 trillion)');
  }

  const [integerPart, decimalPart = ''] = cleanAmount.split('.');
  const paddedDecimal = decimalPart.padEnd(decimals, '0').slice(0, decimals);
  return BigInt(integerPart + paddedDecimal);
}

/**
 * Converts base units to human-readable format.
 */
export function fromBaseUnits(baseUnits: bigint, decimals: number): string {
  const str = baseUnits.toString().padStart(decimals + 1, '0');
  const integerPart = str.slice(0, -decimals) || '0';
  const decimalPart = str.slice(-decimals);
  const trimmedDecimal = decimalPart.replace(/0+$/, '');
  return trimmedDecimal ? `${integerPart}.${trimmedDecimal}` : integerPart;
}

// ============================================
// CSV Parsing
// ============================================

/**
 * Cleans CSV input by removing artifacts.
 */
function cleanCSVInput(text: string): string {
  return text
    .replace(/^\uFEFF/, '')
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .replace(/^[,;\t\s]+$/gm, '')
    .replace(/^[,;\t]+|[,;\t]+$/gm, '')
    .replace(/[,;\t]{2,}/g, ',')
    .replace(/\n{2,}/g, '\n')
    .trim();
}

/**
 * Extracts a valid address from text.
 */
function extractAddress(text: string): string | null {
  const taprootMatch = text.match(/bc1p[ac-hj-np-z02-9]{58}/i);
  if (taprootMatch) {
    return taprootMatch[0].toLowerCase();
  }
  return null;
}

/**
 * Parses CSV/text input into recipient array.
 */
export function parseRecipientsInput(text: string): {
  recipients: RawRecipient[];
  duplicatesRemoved: number;
  invalidLinesSkipped: number;
} {
  logger.log('airdropService.ts: Parsing recipients...');

  const cleanedText = cleanCSVInput(text);
  const lines = cleanedText.split('\n');
  const recipients: RawRecipient[] = [];
  const seenAddresses = new Set<string>();
  let duplicatesRemoved = 0;
  let invalidLinesSkipped = 0;

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;

    // Skip headers
    if (/^(address|recipient|wallet|taproot|#|index|row)/i.test(trimmed)) {
      continue;
    }

    const address = extractAddress(trimmed);

    if (!address) {
      if (trimmed.replace(/[,;\t\s]/g, '').length > 0) {
        invalidLinesSkipped++;
      }
      continue;
    }

    if (seenAddresses.has(address)) {
      duplicatesRemoved++;
      continue;
    }

    // Try to find amount
    let amount: string | undefined;
    const parts = trimmed.split(/[,;\t]+/).map(p => p.trim());

    for (const part of parts) {
      if (part.toLowerCase().includes(address.substring(0, 10))) continue;
      const cleanPart = part.replace(/[,"']/g, '');
      if (cleanPart.match(/^\d+\.?\d*$/) && parseFloat(cleanPart) > 0) {
        amount = cleanPart;
        break;
      }
    }

    seenAddresses.add(address);
    recipients.push({ rawAddress: address, rawAmount: amount });
  }

  // Enforce limit
  if (recipients.length > MAX_RECIPIENTS_PER_BATCH) {
    recipients.length = MAX_RECIPIENTS_PER_BATCH;
  }

  logger.log(`airdropService.ts: Parsed ${recipients.length} recipients`);
  return { recipients, duplicatesRemoved, invalidLinesSkipped };
}

// ============================================
// Recipient Normalization
// ============================================

/**
 * Normalizes all recipients for airdrop.
 */
export async function normalizeRecipients(
  config: AirdropConfig,
  onProgress?: (current: number, total: number, message: string) => void
): Promise<{ normalized: NormalizedRecipient[]; errors: { address: string; error: string }[] }> {
  logger.log(`airdropService.ts: Normalizing ${config.recipients.length} recipients...`);

  const normalized: NormalizedRecipient[] = [];
  const errors: { address: string; error: string }[] = [];
  const total = config.recipients.length;

  for (let i = 0; i < total; i++) {
    const recipient = config.recipients[i];

    try {
      // Validate address
      if (!isValidRecipientAddress(recipient.rawAddress)) {
        throw new Error('Invalid address format');
      }

      // Determine amount
      const amountStr = recipient.rawAmount || config.uniformAmount;
      if (!amountStr) {
        throw new Error('No amount specified');
      }

      // Convert to base units
      const tokenAmount = toBaseUnits(amountStr, config.decimals);

      normalized.push({
        receiverAddress: recipient.rawAddress, // Taproot address (bc1p...)
        tokenAmount,
        originalAddress: recipient.rawAddress,
        humanReadableAmount: amountStr,
      });

      onProgress?.(i + 1, total, `Processed ${recipient.rawAddress.substring(0, 12)}...`);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Unknown error';
      errors.push({ address: recipient.rawAddress, error: errorMessage });
    }
  }

  logger.log(`airdropService.ts: Normalized ${normalized.length}, errors: ${errors.length}`);
  return { normalized, errors };
}

// ============================================
// Airdrop Execution
// ============================================

/**
 * Executes an airdrop by sending tokens to all recipients.
 */
export async function executeAirdrop(
  runeId: string,
  recipients: NormalizedRecipient[],
  onProgress: (progress: AirdropProgress) => void
): Promise<AirdropResult> {
  logger.log(`airdropService.ts: Starting airdrop to ${recipients.length} recipients`);

  const wallet = getWalletState();
  if (!wallet.connected) {
    throw new Error('Wallet not connected');
  }

  const results: TransferResult[] = [];
  let successful = 0;
  let failed = 0;

  for (let i = 0; i < recipients.length; i++) {
    const recipient = recipients[i];

    try {
      // Build transfer transaction via RadFi API
      const tx = await radfiApi.createTransaction('transfer', {
        runeId,
        toAddress: recipient.originalAddress,
        amount: recipient.tokenAmount.toString(),
      });

      if (!tx.success || !tx.data) {
        throw new Error(tx.error || 'Failed to create transfer transaction');
      }

      // Sign PSBT
      const signedPsbt = await signPsbt(tx.data.psbtBase64, tx.data.inputsToSign);

      // Submit transaction
      const result = await radfiApi.signAndBroadcast(wallet.ordinalsAddress, signedPsbt);

      if (!result.success || !result.data) {
        throw new Error(result.error || 'Failed to broadcast transaction');
      }

      results.push({
        success: true,
        recipient: recipient.originalAddress,
        amount: recipient.humanReadableAmount,
        txId: result.data.txId,
      });

      successful++;
      logger.log(`airdropService.ts: Transfer ${i + 1}/${recipients.length} successful`);
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Transfer failed';
      results.push({
        success: false,
        recipient: recipient.originalAddress,
        amount: recipient.humanReadableAmount,
        error: errorMessage,
      });
      failed++;
      logger.error(`airdropService.ts: Transfer ${i + 1} failed:`, errorMessage);
    }

    onProgress({
      completed: i + 1,
      total: recipients.length,
      successful,
      failed,
      currentRecipient: recipient.originalAddress,
    });

    // Rate limiting delay between transfers
    if (i < recipients.length - 1) {
      await new Promise(resolve => setTimeout(resolve, TRANSFER_DELAY_MS));
    }
  }

  logger.log(`airdropService.ts: Airdrop complete - ${successful} successful, ${failed} failed`);

  return {
    success: failed === 0,
    totalSent: successful,
    totalFailed: failed,
    results,
  };
}

// ============================================
// Utility Functions
// ============================================

/**
 * Calculates total amount to be distributed.
 */
export function calculateTotalAmount(recipients: NormalizedRecipient[]): bigint {
  return recipients.reduce((sum, r) => sum + r.tokenAmount, BigInt(0));
}

/**
 * Generates JSON export of airdrop payload.
 */
export function exportAirdropPayload(
  runeId: string,
  recipients: NormalizedRecipient[],
  decimals: number
): string {
  const total = calculateTotalAmount(recipients);
  const payload = {
    runeId,
    decimals,
    totalRecipients: recipients.length,
    totalAmount: total.toString(),
    totalAmountHuman: fromBaseUnits(total, decimals),
    transfers: recipients.map(r => ({
      address: r.originalAddress,
      amount: r.tokenAmount.toString(),
      humanAmount: r.humanReadableAmount,
    })),
    generatedAt: new Date().toISOString(),
    generatedBy: 'RadFi Launchpad',
  };
  return JSON.stringify(payload, null, 2);
}

/**
 * Returns airdrop configuration limits.
 */
export function getAirdropLimits() {
  return {
    maxRecipientsPerBatch: MAX_RECIPIENTS_PER_BATCH,
    transferDelayMs: TRANSFER_DELAY_MS,
  };
}
