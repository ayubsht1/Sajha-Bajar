import React, { useState } from 'react';
import { Check, Copy, Upload, FileImage, AlertCircle } from 'lucide-react';
import { toast } from 'sonner';
import type { BankDetails, PaymentReceipt, PaymentStatus } from '@/src/types';
import { fileToDataUrl, formatDateTime, formatNPR } from '@/src/lib/utils';
import { Button } from '@/src/components/ui/Button';
import { Input, Textarea } from '@/src/components/ui/Input';
import { OrderStatusBadge } from './OrderStatusBadge';
import { VendorQrCode } from './VendorQrCode';

interface PaymentInstructionsProps {
  vendorOrderId?: string;
  vendorName: string;
  amountPayable: number;
  bankDetails: BankDetails;
  paymentStatus?: PaymentStatus;
  paymentReceipt?: PaymentReceipt;
  allowUpload?: boolean;
  onSubmitReceipt?: (payload: {
    imageUrl: string;
    fileName: string;
    referenceNumber: string;
    note?: string;
  }) => void;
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
  const [imageUrl, setImageUrl] = useState<string>(paymentReceipt?.imageUrl || '');
  const [fileName, setFileName] = useState<string>(paymentReceipt?.fileName || '');
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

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
    if (!file.type.startsWith('image/')) {
      setError('Please upload an image file (PNG, JPG, or WEBP).');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError('Receipt image must be smaller than 5 MB.');
      return;
    }
    setError(null);
    const dataUrl = await fileToDataUrl(file);
    setImageUrl(dataUrl);
    setFileName(file.name);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onSubmitReceipt) return;
    if (!referenceNumber.trim()) {
      setError('Please enter your bank transaction reference number.');
      return;
    }
    if (!imageUrl) {
      setError('Please attach a screenshot or photo of your transfer receipt.');
      return;
    }
    setError(null);
    setUploading(true);
    await new Promise((r) => setTimeout(r, 250));
    onSubmitReceipt({
      imageUrl,
      fileName: fileName || 'transfer-receipt.png',
      referenceNumber: referenceNumber.trim(),
      note: note.trim(),
    });
    setUploading(false);
    toast.success('Payment proof submitted for vendor verification');
  };

  const canSubmit =
    allowUpload &&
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
            qrCodeUrl={bankDetails.qrCodeUrl}
            accountNumber={bankDetails.accountNumber}
            vendorName={vendorName}
            bankName={bankDetails.bankName}
            size={140}
          />
        </div>
      </div>

      {/* Existing submitted receipt summary */}
      {paymentReceipt && paymentStatus !== 'Awaiting Payment' && !canSubmit && (
        <div className="pt-4 border-t border-zinc-100 flex flex-col sm:flex-row gap-4 items-start">
          <img
            src={paymentReceipt.imageUrl}
            alt={`Payment receipt ${paymentReceipt.referenceNumber}`}
            referrerPolicy="no-referrer"
            className="w-24 h-28 object-cover rounded-lg border border-zinc-200 bg-zinc-50 shrink-0"
          />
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
            <Input
              label="Transaction Reference Number"
              placeholder="e.g. NBL-2026-994120"
              value={referenceNumber}
              onChange={(e) => setReferenceNumber(e.target.value)}
              required
            />
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-zinc-700">
                Payment Screenshot / Slip
              </label>
              <label className="flex items-center justify-center gap-2 h-10 px-3 text-xs font-medium text-zinc-700 bg-zinc-50 border border-dashed border-zinc-300 rounded-lg hover:bg-zinc-100 hover:border-zinc-400 transition-colors cursor-pointer">
                {fileName ? (
                  <>
                    <FileImage className="w-4 h-4 text-[#0F5132] shrink-0" />
                    <span className="truncate">{fileName}</span>
                  </>
                ) : (
                  <>
                    <Upload className="w-4 h-4 text-zinc-500 shrink-0" />
                    <span>Upload Receipt Image</span>
                  </>
                )}
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleFileChange}
                  className="sr-only"
                />
              </label>
            </div>
          </div>

          {imageUrl && (
            <div className="flex items-center gap-3 p-2.5 bg-zinc-50 border border-zinc-200 rounded-lg">
              <img
                src={imageUrl}
                alt="Uploaded receipt preview"
                className="w-12 h-14 object-cover rounded border border-zinc-200 bg-white"
              />
              <div className="text-xs text-zinc-600">
                <p className="font-medium text-zinc-900">Screenshot attached</p>
                <p>{fileName || 'receipt-image.png'}</p>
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
