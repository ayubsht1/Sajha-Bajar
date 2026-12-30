import { Prisma } from '@prisma/client';

const orderItemSelect = {
  id: true,
  productId: true,
  productName: true,
  productImage: true,
  artworkVariant: true,
  sku: true,
  quantity: true,
  unitPrice: true,
  lineTotal: true,
  productVariantId: true,
  variantAttributes: true,
} satisfies Prisma.OrderItemSelect;

export const customerOrderSelect = {
  id: true,
  orderNumber: true,
  status: true,
  customerName: true,
  customerEmail: true,
  customerPhone: true,
  shippingAddress: true,
  grandTotal: true,
  totalShipping: true,
  notes: true,
  createdAt: true,
  updatedAt: true,
  vendorOrders: {
    select: {
      id: true,
      orderNumber: true,
      vendorId: true,
      subtotal: true,
      shippingFee: true,
      total: true,
      orderStatus: true,
      trackingNumber: true,
      createdAt: true,
      updatedAt: true,
      vendor: { select: { id: true, name: true, slug: true } },
      items: { select: orderItemSelect },
    },
  },
} satisfies Prisma.ParentOrderSelect;

export const adminOrderSelect = {
  ...customerOrderSelect,
  userId: true,
  vendorOrders: {
    select: {
      ...customerOrderSelect.vendorOrders.select,
      commissionRate: true,
      commissionAmount: true,
    },
  },
} satisfies Prisma.ParentOrderSelect;

export const vendorOrderSelect = {
  id: true,
  orderNumber: true,
  parentOrderId: true,
  vendorId: true,
  subtotal: true,
  shippingFee: true,
  total: true,
  commissionRate: true,
  commissionAmount: true,
  orderStatus: true,
  trackingNumber: true,
  createdAt: true,
  updatedAt: true,
  items: { select: orderItemSelect },
  parentOrder: {
    select: {
      id: true,
      orderNumber: true,
      status: true,
      customerName: true,
      customerPhone: true,
      shippingAddress: true,
      createdAt: true,
    },
  },
} satisfies Prisma.VendorOrderSelect;

type CustomerOrder = Prisma.ParentOrderGetPayload<{ select: typeof customerOrderSelect }>;
type AdminOrder = Prisma.ParentOrderGetPayload<{ select: typeof adminOrderSelect }>;
type VendorOrder = Prisma.VendorOrderGetPayload<{ select: typeof vendorOrderSelect }>;

function formatItems<T extends { unitPrice: Prisma.Decimal; lineTotal: Prisma.Decimal }>(items: T[]) {
  return items.map((item) => ({
    ...item,
    unitPrice: item.unitPrice.toNumber(),
    lineTotal: item.lineTotal.toNumber(),
  }));
}

export function formatCustomerOrder(order: CustomerOrder) {
  return {
    ...order,
    grandTotal: order.grandTotal.toNumber(),
    totalShipping: order.totalShipping.toNumber(),
    vendorOrders: order.vendorOrders.map((vendorOrder) => ({
      ...vendorOrder,
      subtotal: vendorOrder.subtotal.toNumber(),
      shippingFee: vendorOrder.shippingFee.toNumber(),
      total: vendorOrder.total.toNumber(),
      items: formatItems(vendorOrder.items),
    })),
  };
}

export function formatAdminOrder(order: AdminOrder) {
  return {
    ...order,
    grandTotal: order.grandTotal.toNumber(),
    totalShipping: order.totalShipping.toNumber(),
    vendorOrders: order.vendorOrders.map((vendorOrder) => ({
      ...vendorOrder,
      subtotal: vendorOrder.subtotal.toNumber(),
      shippingFee: vendorOrder.shippingFee.toNumber(),
      total: vendorOrder.total.toNumber(),
      commissionRate: vendorOrder.commissionRate.toNumber(),
      commissionAmount: vendorOrder.commissionAmount.toNumber(),
      items: formatItems(vendorOrder.items),
    })),
  };
}

export function formatVendorOrder(order: VendorOrder) {
  return {
    ...order,
    subtotal: order.subtotal.toNumber(),
    shippingFee: order.shippingFee.toNumber(),
    total: order.total.toNumber(),
    commissionRate: order.commissionRate.toNumber(),
    commissionAmount: order.commissionAmount.toNumber(),
    items: formatItems(order.items),
  };
}
