import crypto from 'node:crypto';
import { mkdir, readFile, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ApiError } from '../middleware/api-error.js';

const imageExtensions: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};
const receiptKeyPattern = /^[0-9a-f-]{36}\.(jpg|png|webp)$/i;

function hasExpectedSignature(buffer: Buffer, contentType: string) {
  if (contentType === 'image/png') {
    return buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  }
  if (contentType === 'image/jpeg') {
    return buffer.subarray(0, 3).equals(Buffer.from([255, 216, 255]));
  }
  if (contentType === 'image/webp') {
    return buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WEBP';
  }
  return false;
}

export async function saveUploadedImage(
  buffer: Buffer,
  contentType: string | undefined,
  directory: 'vendors' | 'products',
  namePrefix: string
) {
  const extension = contentType ? imageExtensions[contentType] : undefined;
  if (
    !extension ||
    buffer.length === 0 ||
    buffer.length > 5 * 1024 * 1024 ||
    !hasExpectedSignature(buffer, contentType!)
  ) {
    throw new ApiError(400, 'INVALID_IMAGE', 'Upload a PNG, JPEG, or WebP image no larger than 5 MB.');
  }

  const fileName = `${namePrefix}-${crypto.randomUUID()}.${extension}`;
  const uploadDirectory = fileURLToPath(new URL(`../../uploads/${directory}/`, import.meta.url));
  await mkdir(uploadDirectory, { recursive: true });
  await writeFile(path.join(uploadDirectory, fileName), buffer, { flag: 'wx' });
  return `/uploads/${directory}/${fileName}`;
}

export async function savePrivatePaymentReceipt(buffer: Buffer, contentType: string | undefined) {
  const extension = contentType ? imageExtensions[contentType] : undefined;
  if (
    !extension ||
    buffer.length === 0 ||
    buffer.length > 5 * 1024 * 1024 ||
    !hasExpectedSignature(buffer, contentType!)
  ) {
    throw new ApiError(400, 'INVALID_IMAGE', 'Upload a PNG, JPEG, or WebP image no larger than 5 MB.');
  }

  const storageKey = `${crypto.randomUUID()}.${extension}`;
  const directory = fileURLToPath(new URL('../../private-uploads/payment-receipts/', import.meta.url));
  await mkdir(directory, { recursive: true });
  await writeFile(path.join(directory, storageKey), buffer, { flag: 'wx' });
  return { storageKey, contentType: contentType! };
}

export async function readPrivatePaymentReceipt(storageKey: string) {
  if (!receiptKeyPattern.test(storageKey)) {
    throw new ApiError(404, 'PAYMENT_RECEIPT_FILE_NOT_FOUND', 'Payment receipt file not found.');
  }
  const directory = fileURLToPath(new URL('../../private-uploads/payment-receipts/', import.meta.url));
  try {
    return await readFile(path.join(directory, storageKey));
  } catch (error) {
    if (typeof error === 'object' && error !== null && 'code' in error && error.code === 'ENOENT') {
      throw new ApiError(404, 'PAYMENT_RECEIPT_FILE_NOT_FOUND', 'Payment receipt file not found.');
    }
    throw error;
  }
}

export async function deletePrivatePaymentReceipt(storageKey: string) {
  if (!receiptKeyPattern.test(storageKey)) {
    throw new ApiError(500, 'INVALID_PAYMENT_RECEIPT_KEY', 'Could not clean up the uploaded payment receipt.');
  }
  const directory = fileURLToPath(new URL('../../private-uploads/payment-receipts/', import.meta.url));
  await unlink(path.join(directory, storageKey));
}
