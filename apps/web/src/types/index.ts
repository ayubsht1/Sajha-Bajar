export type UserRole = 'customer' | 'vendor' | 'admin';

export type PaymentStatus =
  | 'Awaiting Payment'
  | 'Verification Pending'
  | 'Verified'
  | 'Rejected'
  | 'Refunded';

export type OrderStatus =
  | 'Pending'
  | 'Confirmed'
  | 'Processing'
  | 'Shipped'
  | 'Delivered'
  | 'Cancelled';

export type VendorStatus = 'Active' | 'Pending Approval' | 'Suspended';

export type ProductStatus = 'Active' | 'Draft' | 'Pending Review' | 'Archived';

export type DisputeStatus = 'Open' | 'Under Review' | 'Resolved';

export interface BankDetails {
  bankName: string;
  accountHolderName: string;
  accountNumber: string;
  branchName: string;
  qrCodeUrl?: string | null;
  paymentNote?: string;
  enabled?: boolean;
}

export interface Vendor {
  id: string;
  slug: string;
  name: string;
  tagline: string;
  description: string;
  city: string;
  logoInitials: string;
  logoUrl?: string;
  email: string;
  phone: string;
  status: VendorStatus;
  rating: number;
  reviewCount: number;
  joinedDate: string;
  featured: boolean;
  commissionRate: number; // Override or platform default (%)
  bankDetails: BankDetails;
  ownerId: string;
}

export interface Category {
  id: string;
  slug: string;
  name: string;
  description: string;
  productCount?: number;
  image?: string;
  accentTone: string;
}

export interface Product {
  id: string;
  slug: string;
  vendorId: string;
  categoryId: string;
  name: string;
  brand: string;
  description: string;
  highlights: string[];
  price: number; // NPR
  compareAtPrice?: number;
  stock: number;
  sku: string;
  images: string[];
  artworkVariant?: 'shawl' | 'satchel' | 'teaset' | 'headphones' | 'lamp' | 'tea' | 'candle' | 'bowl' | 'kurta' | 'stand' | 'wallet' | 'beanie';
  rating: number;
  reviewCount: number;
  status: ProductStatus;
  featured?: boolean;
  trending?: boolean;
  bestSeller?: boolean;
  createdAt: string;
  vendorName?: string;
  vendorSlug?: string;
  categoryName?: string;
  variants?: Array<{
    id: string;
    sku: string;
    attributes: Record<string, unknown>;
    price: number;
    compareAtPrice?: number | null;
    stock: number;
    active: boolean;
  }>;
}

export interface Review {
  id: string;
  productId: string;
  userId: string;
  userName: string;
  rating: number;
  title: string;
  comment: string;
  createdAt: string;
  verifiedPurchase: boolean;
}

export interface Address {
  id: string;
  userId: string;
  label: string;
  fullName: string;
  phone: string;
  province: string;
  district: string;
  city: string;
  streetAddress: string;
  postalCode?: string;
  isDefault: boolean;
}

export interface User {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: UserRole;
  vendorId?: string;
  status: 'Active' | 'Suspended';
  joinedDate: string;
}

export interface CartItem {
  id?: string;
  productId: string;
  vendorId: string;
  variantId?: string;
  quantity: number;
  unitPrice: number;
}

export interface PaymentReceipt {
  id: string;
  vendorOrderId: string;
  fileUrl?: string | null;
  fileName: string;
  referenceNumber: string;
  paymentAmount?: number | null;
  transactionDate?: string | null;
  status?: string;
  imageUrl?: string;
  submittedAt: string;
  note?: string;
  verifiedAt?: string;
  verifiedBy?: string;
  rejectionReason?: string;
}

export interface OrderItem {
  productId: string;
  productName: string;
  productImage: string;
  artworkVariant?: Product['artworkVariant'];
  sku: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
}

export interface VendorOrder {
  id: string;
  orderNumber?: string;
  parentOrderId: string;
  vendorId: string;
  vendorName: string;
  customerId: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  shippingAddress: Omit<Address, 'id' | 'userId' | 'isDefault'>;
  items: OrderItem[];
  subtotal: number;
  shippingFee: number;
  total: number;
  commissionRate: number;
  commissionAmount: number;
  paymentStatus: PaymentStatus;
  orderStatus: OrderStatus;
  bankDetailsSnapshot: BankDetails;
  paymentReceipt?: PaymentReceipt;
  paymentReceipts?: PaymentReceipt[];
  paymentEvents?: Array<{
    id: string;
    action: string;
    fromStatus: string | null;
    toStatus: string;
    note?: string | null;
    createdAt: string;
    actor: { id: string; name: string; role: string };
  }>;
  trackingNumber?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ParentOrder {
  id: string;
  customerId: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  shippingAddress: Omit<Address, 'id' | 'userId' | 'isDefault'>;
  vendorOrderIds: string[];
  grandTotal: number;
  totalShipping: number;
  createdAt: string;
  notes?: string;
}

export interface PaymentDispute {
  id: string;
  vendorOrderId: string;
  parentOrderId: string;
  customerId: string;
  customerName: string;
  vendorId: string;
  vendorName: string;
  amount: number;
  reason: string;
  status: DisputeStatus;
  resolutionNote?: string;
  createdAt: string;
  updatedAt: string;
}

export interface PlatformSettings {
  platformName: string;
  supportEmail: string;
  supportPhone: string;
  defaultCommissionRate: number; // %
  defaultShippingFee: number; // NPR per vendor order
  freeShippingThreshold: number; // NPR per vendor order
  announcementText: string;
  showAnnouncement: boolean;
  allowNewVendorRegistrations: boolean;
}
