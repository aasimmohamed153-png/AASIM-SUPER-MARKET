export type Language = 'en' | 'ta';

export type OrderStatus = 'placed' | 'packed' | 'out_for_delivery' | 'delivered' | 'cancelled';
export type PaymentMethod = 'cod' | 'upi' | 'razorpay';
export type PaymentStatus = 'pending' | 'paid' | 'failed';

export interface ProductVariant {
  label: string;
  weight: string;
  priceDelta: number;
  mrpDelta: number;
}

export interface Product {
  id: string;
  sku: string;
  slug: string;
  name: string;
  nameTa: string;
  description: string;
  descriptionTa: string;
  categoryId: string;
  brand: string;
  price: number;
  mrp: number;
  gstRate: number;
  stock: number;
  unit: string;
  origin: string;
  imageUrl: string;
  rating: number;
  featured: boolean;
  bestseller: boolean;
  specialOffer: boolean;
  variants?: ProductVariant[];
  tags?: string[];
}

export interface Category {
  id: string;
  name: string;
  nameTa: string;
  description: string;
  descriptionTa: string;
  imageUrl: string;
  sortOrder: number;
}

export interface Brand {
  id: string;
  name: string;
  origin: string;
  specialty: string;
}

export interface Coupon {
  id: string;
  code: string;
  type: 'percent' | 'flat';
  value: number;
  minOrder: number;
  maxDiscount?: number;
  active: boolean;
  description: string;
}

export interface CartItem {
  key: string;
  productId: string;
  slug: string;
  name: string;
  nameTa: string;
  imageUrl: string;
  brand: string;
  variant: string;
  unitPrice: number;
  mrp: number;
  gstRate: number;
  quantity: number;
  stock: number;
}

export interface Address {
  id: string;
  userId: string;
  label: string;
  recipient: string;
  phone: string;
  line1: string;
  city: string;
  pincode: string;
  isDefault?: boolean;
}

export interface OrderItem {
  id?: string;
  productId: string;
  name: string;
  variant?: string;
  imageUrl?: string;
  quantity: number;
  unitPrice: number;
  gstRate: number;
  lineTotal: number;
}

export interface Order {
  id: string;
  orderNumber: string;
  userId: string;
  customerName: string;
  customerEmail?: string;
  customerPhone: string;
  addressLine: string;
  city: string;
  pincode: string;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  status: OrderStatus;
  couponCode?: string;
  subtotal: number;
  discount: number;
  gstTotal: number;
  deliveryFee: number;
  grandTotal: number;
  itemCount: number;
  trackingNote?: string;
  notificationConsent?: boolean;
  createdAt: Date | null;
  updatedAt: Date | null;
  items?: OrderItem[];
}

export type SmartSmsStatus =
  | 'pending'
  | 'simulated_sent'
  | 'sent'
  | 'failed'
  | 'skipped_duplicate'
  | 'skipped_not_needed'
  | 'skipped_no_consent';

export type SmartVoiceStatus =
  | 'pending'
  | 'simulated_ringing'
  | 'answered'
  | 'no-answer'
  | 'busy'
  | 'rejected'
  | 'failed'
  | 'skipped_duplicate'
  | 'skipped_not_packed_transition'
  | 'skipped_no_consent';

export interface SmartNotificationLogEntry {
  id: string;
  orderId: string;
  orderNumber: string;
  userId: string;
  customerName?: string;
  customerPhone: string;
  adminPhone?: string;
  deliveryLocation?: string;
  grandTotal?: number;
  notificationConsent: boolean;
  adminSmsStatus: SmartSmsStatus;
  adminSmsProviderId?: string;
  adminSmsError?: string;
  voiceCallStatus: SmartVoiceStatus;
  voiceCallSid?: string;
  voiceCallError?: string;
  fallbackSmsStatus: SmartSmsStatus;
  fallbackSmsProviderId?: string;
  fallbackSmsError?: string;
  lastError?: string;
  testMode: boolean;
  updatedAt: Date | null;
}

export interface Review {
  id: string;
  productId: string;
  authorId: string;
  authorName: string;
  rating: number;
  comment: string;
  createdAt: Date | null;
}

export interface UserProfile {
  userId: string;
  displayName: string;
  email?: string;
  phone?: string;
  language?: Language;
  membershipTier?: 'standard' | 'emerald_gold';
  updatedAt?: Date | null;
}

export interface StoreSettings {
  announcement: string;
  announcementTa: string;
  freeDeliveryThreshold: number;
  deliveryFee: number;
  supportPhone: string;
  supportEmail: string;
  storeAddress?: string;
}
