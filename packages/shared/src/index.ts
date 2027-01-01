import { z } from 'zod';

export const userRoleSchema = z.enum(['customer', 'vendor', 'admin']);
export type UserRole = z.infer<typeof userRoleSchema>;

export const paymentStatusSchema = z.enum([
  'Awaiting Payment',
  'Verification Pending',
  'Verified',
  'Rejected',
  'Refunded',
]);
export type PaymentStatus = z.infer<typeof paymentStatusSchema>;

export const orderStatusSchema = z.enum([
  'Pending',
  'Confirmed',
  'Processing',
  'Shipped',
  'Delivered',
  'Cancelled',
]);
export type OrderStatus = z.infer<typeof orderStatusSchema>;

export const vendorStatusSchema = z.enum([
  'Active',
  'Pending Approval',
  'Suspended',
]);
export type VendorStatus = z.infer<typeof vendorStatusSchema>;

export const productStatusSchema = z.enum([
  'Active',
  'Draft',
  'Pending Review',
  'Archived',
]);
export type ProductStatus = z.infer<typeof productStatusSchema>;

export const disputeStatusSchema = z.enum(['Open', 'Under Review', 'Resolved']);
export type DisputeStatus = z.infer<typeof disputeStatusSchema>;

export interface ApiSuccessResponse<T> {
  data: T;
}

export interface ApiErrorResponse {
  error: {
    code: string;
    message: string;
    details?: Array<{
      path: Array<string | number>;
      message: string;
    }>;
  };
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  totalPages: number;
}
