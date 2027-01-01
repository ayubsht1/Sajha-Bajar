import React, { useEffect, useState } from 'react';
import { Check, Copy, Upload, FileImage, AlertCircle } from 'lucide-react';
import { toast } from 'sonner';
import type { BankDetails, PaymentReceipt, PaymentStatus } from '@/src/types';
import { formatDateTime, formatNPR } from '@/src/lib/utils';
import { Button } from '@/src/components/ui/Button';
import { Input, Textarea } from '@/src/components/ui/Input';
import { OrderStatusBadge } from './OrderStatusBadge';
import { VendorQrCode } from './VendorQrCode';
import { marketplaceService } from '@/src/services/marketplaceService';
import { getApiErrorMessage } from '@/src/services/api';

interface PaymentInstructionsProps {
  vendorOrderId?: string;
  vendorName: string;
  amountPayable: number;
  bankDetails: BankDetails;
  paymentStatus?: PaymentStatus;
  paymentReceipt?: PaymentReceipt;
  allowUpload?: boolean;
  onSubmitReceipt?: (payload: {
    file: File;
    referenceNumber: string;
    paymentAmount: number;
    transactionDate: string;
    note?: string;
  }) => Promise<void>;
}

function localDateValue(date = new Date()) {
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
}

export function PaymentInstructions({
  vendorOrderId,
  vendorName,
  amountPayable,
  bankDetails,
  paymentStatus,
  paymentReceipt,
  allowUpload = false,
  onSubmitReceipt,
}: PaymentInstructionsProps) {
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [referenceNumber, setReferenceNumber] = useState(
    paymentReceipt?.referenceNumber || ''
  );
  const [note, setNote] = useState(paymentReceipt?.note || '');
  const [paymentAmount, setPaymentAmount] = useState(String(amountPayable));
  const [transactionDate, setTransactionDate] = useState(localDateValue());
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [receiptImageUrl, setReceiptImageUrl] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!file) {
      setPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  useEffect(() => {
    if (!paymentReceipt?.id) {
      setReceiptImageUrl(null);
      return;
    }
    let imageUrl: string | null = null;
    marketplaceService.getCustomerPaymentReceiptFile(paymentReceipt.id)
      .then((url) => {
        imageUrl = url;
        setReceiptImageUrl(url);
      })
      .catch(() => setReceiptImageUrl(null));
    return () => {
      if (imageUrl) URL.revokeObjectURL(imageUrl);
    };
  }, [paymentReceipt?.id]);

  const handleCopy = async (label: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(label);
      toast.success(`${label} copied`);
      setTimeout(() => setCopiedField(null), 1800);
    } catch {
      toast.error('Could not copy to clipboard');
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      setError('Please upload an image file (PNG, JPG, or WEBP).');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError('Receipt image must be smaller than 5 MB.');
      return;
    }
    setError(null);
    setFile(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onSubmitReceipt) return;
    if (!referenceNumber.trim()) {
      setError('Please enter your bank transaction reference number.');
      return;
    }
    if (!file) {
      setError('Please attach a screenshot or photo of your transfer receipt.');
      return;
    }
    const parsedAmount = Number(paymentAmount);
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setError('Enter the amount transferred.');
      return;
    }
    if (!transactionDate) {
      setError('Enter the transaction date.');
      return;
    }
    setError(null);
    setUploading(true);
    try {
      await onSubmitReceipt({
        file,
        referenceNumber: referenceNumber.trim(),
        paymentAmount: parsedAmount,
        transactionDate: new Date(`${transactionDate}T00:00:00`).toISOString(),
        note: note.trim(),
      });
      setFile(null);
      toast.success('Payment proof submitted for vendor verification');
    } catch (submitError) {
      setError(getApiErrorMessage(submitError, 'Could not submit payment proof.'));
    } finally {
      setUploading(false);
    }
  };

  const hasBankInstructions = [
    bankDetails?.bankName,
    bankDetails?.accountHolderName,
    bankDetails?.accountNumber,
    bankDetails?.branchName,
  ].every((value) => typeof value === 'string' && value.trim().length > 0);
  const canSubmit =
    allowUpload &&
    hasBankInstructions &&
    onSubmitReceipt &&
    (paymentStatus === 'Awaiting Payment' || paymentStatus === 'Rejected');

  return (
    <div className="bg-white border border-zinc-200 rounded-xl p-5 space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-zinc-100">
        <div>
          <p className="text-xs text-zinc-500">
            Direct Bank Transfer {vendorOrderId ? `· ${vendorOrderId}` : ''}
          </p>
          <h4 className="text-base font-semibold text-zinc-900 font-display mt-0.5">
            Pay {vendorName}
          </h4>
        </div>
        <div className="text-right">
          <p className="text-xs text-zinc-500">Amount Payable</p>
          <p className="text-lg font-semibold text-zinc-900 font-mono tabular-nums">
            {formatNPR(amountPayable)}
          </p>
        </div>
      </div>

      {paymentStatus && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs py-2.5 px-3 rounded-lg bg-zinc-50 border border-zinc-200/70">
          <span className="text-zinc-600">Verification Status</span>
          <OrderStatusBadge status={paymentStatus} />
        </div>
      )}

      {paymentStatus === 'Rejected' && paymentReceipt?.rejectionReason && (
        <div className="flex items-start gap-2.5 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
          <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold">Receipt rejected by vendor</p>
            <p className="mt-0.5">{paymentReceipt.rejectionReason}</p>
          </div>
        </div>
      )}

      {hasBankInstructions ? (
        <div className="grid grid-cols-1 md:grid-cols-[1fr_auto] gap-6 items-start">
          <dl className="space-y-3 text-sm">
            <div className="flex items-center justify-between gap-3 border-b border-zinc-100 pb-2.5">
              <dt className="text-zinc-500 text-xs">Bank Name</dt>
              <dd className="font-medium text-zinc-900 text-right">{bankDetails.bankName}</dd>
            </div>
            <div className="flex items-center justify-between gap-3 border-b border-zinc-100 pb-2.5">
              <dt className="text-zinc-500 text-xs">Account Holder</dt>
              <dd className="font-medium text-zinc-900 text-right">
                {bankDetails.accountHolderName}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3 border-b border-zinc-100 pb-2.5">
              <dt className="text-zinc-500 text-xs">Account Number</dt>
              <dd className="flex items-center gap-2 font-mono font-semibold text-zinc-900 tabular-nums">
                <span>{bankDetails.accountNumber}</span>
                <button
                  type="button"
                  onClick={() => handleCopy('Account number', bankDetails.accountNumber)}
                  className="p-1 text-zinc-400 hover:text-zinc-900 rounded"
                  aria-label="Copy account number"
                >
                  {copiedField === 'Account number' ? (
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                </button>
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3 border-b border-zinc-100 pb-2.5">
              <dt className="text-zinc-500 text-xs">Branch</dt>
              <dd className="text-zinc-800 text-right">{bankDetails.branchName}</dd>
            </div>
            {bankDetails.paymentNote && (
              <p className="text-xs text-zinc-500 leading-relaxed pt-1">
                Note: {bankDetails.paymentNote}
              </p>
            )}
          </dl>

          <div className="flex justify-center md:justify-end">
            <VendorQrCode
              qrCodeUrl={bankDetails.qrCodeUrl || undefined}
              accountNumber={bankDetails.accountNumber}
              vendorName={vendorName}
              bankName={bankDetails.bankName}
              size={140}
            />
          </div>
        </div>
      ) : (
        <p className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
          Payment instructions are unavailable for this order. Contact the store before transferring money.
        </p>
      )}

      {/* Existing submitted receipt summary */}
      {paymentReceipt && paymentStatus !== 'Awaiting Payment' && !canSubmit && (
        <div className="pt-4 border-t border-zinc-100 flex flex-col sm:flex-row gap-4 items-start">
          {receiptImageUrl && (
            <img
              src={receiptImageUrl}
              alt={`Payment receipt ${paymentReceipt.referenceNumber}`}
              className="w-24 h-28 object-cover rounded-lg border border-zinc-200 bg-zinc-50 shrink-0"
            />
          )}
          <div className="space-y-1 text-xs">
            <p className="font-semibold text-zinc-900">Submitted Transfer Proof</p>
            <p className="text-zinc-600">
              Reference:{' '}
              <span className="font-mono font-medium text-zinc-900">
                {paymentReceipt.referenceNumber}
              </span>
            </p>
            <p className="text-zinc-500">
              Submitted {formatDateTime(paymentReceipt.submittedAt)}
            </p>
            {paymentReceipt.paymentAmount != null && (
              <p className="text-zinc-500">
                Amount {formatNPR(paymentReceipt.paymentAmount)}
                {paymentReceipt.transactionDate && ` · ${formatDateTime(paymentReceipt.transactionDate)}`}
              </p>
            )}
            {paymentReceipt.note && (
              <p className="text-zinc-600 pt-1">“{paymentReceipt.note}”</p>
            )}
            {paymentReceipt.verifiedAt && (
              <p className="text-emerald-700 font-medium pt-1">
                Verified by {paymentReceipt.verifiedBy || vendorName} on{' '}
                {formatDateTime(paymentReceipt.verifiedAt)}
              </p>
            )}
            {paymentStatus === 'Verification Pending' && (
              <p className="text-amber-700 pt-1">
                Your payment will not be marked successful until the vendor reviews and approves this transfer slip.
              </p>
            )}
          </div>
        </div>
      )}

      {/* Upload receipt form */}
      {canSubmit && (
        <form onSubmit={handleSubmit} className="pt-4 border-t border-zinc-100 space-y-4">
          <div className="flex items-center justify-between">
            <h5 className="text-sm font-semibold text-zinc-900">
              {paymentStatus === 'Rejected'
                ? 'Re-upload Payment Proof'
                : 'Submit Payment Screenshot & Reference'}
            </h5>
            <span className="text-xs text-zinc-500">Manual verification required</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-4">
              <Input
                label="Transaction Reference Number"
                placeholder="e.g. NBL-2026-994120"
                value={referenceNumber}
                onChange={(e) => setReferenceNumber(e.target.value)}
                required
              />
              <Input
                type="number"
                min="0.01"
                step="0.01"
                label="Amount Transferred (NPR)"
                value={paymentAmount}
                onChange={(e) => setPaymentAmount(e.target.value)}
                required
              />
              <Input
                type="date"
                label="Transaction Date"
                value={transactionDate}
                onChange={(e) => setTransactionDate(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-zinc-700">
                Payment Screenshot / Slip
              </label>
              <label className="flex items-center justify-center gap-2 h-10 px-3 text-xs font-medium text-zinc-700 bg-zinc-50 border border-dashed border-zinc-300 rounded-lg hover:bg-zinc-100 hover:border-zinc-400 transition-colors cursor-pointer">
                {file ? (
                  <>
                    <FileImage className="w-4 h-4 text-[#0F5132] shrink-0" />
                    <span className="truncate">{file.name}</span>
                  </>
                ) : (
                  <>
                    <Upload className="w-4 h-4 text-zinc-500 shrink-0" />
                    <span>Upload Receipt Image</span>
                  </>
                )}
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleFileChange}
                  className="sr-only"
                />
              </label>
            </div>
          </div>

          {previewUrl && file && (
            <div className="flex items-center gap-3 p-2.5 bg-zinc-50 border border-zinc-200 rounded-lg">
              <img
                src={previewUrl}
                alt="Uploaded receipt preview"
                className="w-12 h-14 object-cover rounded border border-zinc-200 bg-white"
              />
              <div className="text-xs text-zinc-600">
                <p className="font-medium text-zinc-900">Screenshot attached</p>
                <p>{file.name}</p>
              </div>
            </div>
          )}

          <Textarea
            label="Transfer Remarks (Optional)"
            placeholder="Name of sender account or transfer timing..."
            rows={2}
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />

          {error && <p className="text-xs text-red-600">{error}</p>}

          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-zinc-500">
              Submitting sets status to <strong className="font-medium text-zinc-700">Verification Pending</strong>.
            </p>
            <Button type="submit" size="sm" loading={uploading}>
              Submit for Verification
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}
