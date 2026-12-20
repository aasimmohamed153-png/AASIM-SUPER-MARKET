import { CartItem, Coupon, OrderStatus } from '../types/store';

export function formatINR(value: number): string {
  const num = Number.isFinite(value) ? value : 0;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: num % 1 === 0 ? 0 : 2,
  }).format(num);
}

export function formatDateShort(date: Date | null | undefined): string {
  if (!date) return '—';
  return new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

export function calculateCartTotals(
  items: CartItem[],
  coupon: Coupon | null,
  freeDeliveryThreshold: number,
  flatDeliveryFee: number
) {
  const subtotal = items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
  const mrpTotal = items.reduce((sum, item) => sum + item.mrp * item.quantity, 0);
  const mrpSavings = Math.max(0, mrpTotal - subtotal);

  let discount = 0;
  if (coupon && coupon.active && subtotal >= coupon.minOrder) {
    if (coupon.type === 'percent') {
      discount = Math.round((subtotal * coupon.value) / 100);
      if (coupon.maxDiscount && discount > coupon.maxDiscount) {
        discount = coupon.maxDiscount;
      }
    } else {
      discount = Math.round(Math.min(coupon.value, subtotal));
    }
  }

  const taxableBase = Math.max(0, subtotal - discount);
  const gstRatio = subtotal > 0 ? taxableBase / subtotal : 0;
  const gstTotal = Math.round(
    items.reduce((sum, item) => {
      const lineNet = item.unitPrice * item.quantity * gstRatio;
      return sum + (lineNet * item.gstRate) / 100;
    }, 0)
  );

  const deliveryFee =
    subtotal === 0 ? 0 : subtotal >= freeDeliveryThreshold ? 0 : flatDeliveryFee;

  const grandTotal = Math.max(0, taxableBase + gstTotal + deliveryFee);
  const itemCount = items.reduce((sum, item) => sum + item.quantity, 0);
  const remainingForFreeDelivery = Math.max(0, freeDeliveryThreshold - subtotal);

  return {
    subtotal,
    mrpSavings,
    discount,
    gstTotal,
    deliveryFee,
    grandTotal,
    itemCount,
    remainingForFreeDelivery,
  };
}

export const ORDER_STATUS_META: Record<OrderStatus, { label: string; labelTa: string; step: number }> = {
  placed: { label: 'Order Placed', labelTa: 'ஆர்டர் பெறப்பட்டது', step: 1 },
  packed: { label: 'Packed & Chilled', labelTa: 'பேக் செய்யப்பட்டது', step: 2 },
  out_for_delivery: { label: 'Out for Delivery', labelTa: 'டெலிவரிக்கு புறப்பட்டது', step: 3 },
  delivered: { label: 'Delivered', labelTa: 'வழங்கப்பட்டது', step: 4 },
  cancelled: { label: 'Cancelled', labelTa: 'ரத்து செய்யப்பட்டது', step: 0 },
};

export function downloadCSV(filename: string, rows: Array<Record<string, unknown>>) {
  if (!rows.length) return;
  const headers = Object.keys(rows[0]);
  const escapeCell = (val: unknown) => {
    const str = val == null ? '' : String(val);
    if (/[",\n]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const csv = [
    headers.join(','),
    ...rows.map((r) => headers.map((h) => escapeCell(r[h])).join(',')),
  ].join('\n');

  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function sanitizeId(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
}
