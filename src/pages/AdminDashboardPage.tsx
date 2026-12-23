import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import {
  AlertCircle,
  ArrowLeft,
  BarChart3,
  BellRing,
  CheckCircle2,
  Database,
  Download,
  Loader2,
  Mail,
  Package,
  Pencil,
  Plus,
  RefreshCw,
  Send,
  Settings,
  ShoppingBag,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { BrandMark } from '../components/BrandMark';
import {
  ProductImageManager,
  createInitialImageValue,
  resolvePrimaryImageUrl,
  type ProductImageValue,
} from '../components/ProductImageManager';
import { ResilientImage } from '../components/ResilientImage';
import { SmartNotificationHistoryPanel } from '../components/SmartNotificationHistoryPanel';
import { useStore } from '../context/StoreContext';
import { ADMIN_EMAIL, OperationType, db, handleFirestoreError, isEmbeddedIframe } from '../lib/firebase';
import { downloadCSV, formatDateShort, formatINR, sanitizeId } from '../lib/format';
import { deleteStorageImageSafe, validateImageUrl } from '../lib/productImages';
import { Order, OrderStatus, Product } from '../types/store';

type AdminTab = 'overview' | 'orders' | 'inventory' | 'customers' | 'notifications' | 'smart_notifications' | 'settings';

interface NotificationLogEntry {
  id: string;
  orderId: string;
  orderNumber: string;
  userId: string;
  recipient: string;
  status: 'sending' | 'sent' | 'failed' | 'skipped' | 'disabled';
  channel: 'cloud_function' | 'server_api';
  providerId?: string;
  errorMessage?: string;
  attempts: number;
  sentAt: Date | null;
  updatedAt: Date | null;
}

interface EmailStatusInfo {
  enabled?: boolean;
  disabled?: boolean;
  resendConfigured: boolean;
  fromConfigured: boolean;
  senderDomainStatus?: string;
  adminConfigured: boolean;
  recipientHint: string;
  fromSender?: string;
}

export function AdminDashboardPage() {
  const {
    user,
    authReady,
    authBusy,
    authError,
    clearAuthError,
    isAdmin,
    signInWithGoogle,
    signInWithGoogleRedirect,
    signOut,
    products,
    categories,
    settings,
    catalogSource,
    refreshCatalog,
    seedFirestoreCatalog,
    showToast,
  } = useStore();

  const [tab, setTab] = useState<AdminTab>('overview');
  const [orders, setOrders] = useState<Order[]>([]);
  const [customers, setCustomers] = useState<Array<{ id: string; name: string; email: string }>>([]);
  const [notificationLogs, setNotificationLogs] = useState<NotificationLogEntry[]>([]);
  const [emailStatus, setEmailStatus] = useState<EmailStatusInfo | null>(null);
  const [sendingTest, setSendingTest] = useState(false);
  const [retryingOrderId, setRetryingOrderId] = useState<string | null>(null);
  const [testResult, setTestResult] = useState<{ ok: boolean; message: string } | null>(null);
  const [loadingOrders, setLoadingOrders] = useState(false);
  const [seeding, setSeeding] = useState(false);

  // Add Product Form State
  const [pName, setPName] = useState('');
  const [pNameTa, setPNameTa] = useState('');
  const [pBrand, setPBrand] = useState('Aasim Reserve');
  const [pCat, setPCat] = useState('pantry-spices');
  const [pPrice, setPPrice] = useState('350');
  const [pMrp, setPMrp] = useState('420');
  const [pGst, setPGst] = useState('5');
  const [pStock, setPStock] = useState('40');
  const [pUnit, setPUnit] = useState('500 g pack');
  const [pImage, setPImage] = useState<ProductImageValue>(() => createInitialImageValue());
  const [pImageUploading, setPImageUploading] = useState(false);

  // Edit Product Modal State
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [eName, setEName] = useState('');
  const [eNameTa, setENameTa] = useState('');
  const [eBrand, setEBrand] = useState('');
  const [eCat, setECat] = useState('pantry-spices');
  const [ePrice, setEPrice] = useState('');
  const [eMrp, setEMrp] = useState('');
  const [eGst, setEGst] = useState('5');
  const [eStock, setEStock] = useState('0');
  const [eUnit, setEUnit] = useState('');
  const [eDescription, setEDescription] = useState('');
  const [eImage, setEImage] = useState<ProductImageValue>(() => createInitialImageValue());
  const [eImageUploading, setEImageUploading] = useState(false);
  const [ePublished, setEPublished] = useState(true);
  const [savingEdit, setSavingEdit] = useState(false);

  // Inventory filter & search state
  const [inventoryFilter, setInventoryFilter] = useState<'all' | 'published' | 'pending' | 'no_image'>('all');
  const [inventoryBrand, setInventoryBrand] = useState('all');
  const [inventorySearch, setInventorySearch] = useState('');

  // Store settings form
  const [sAnnouncement, setSAnnouncement] = useState(settings.announcement);
  const [sThreshold, setSThreshold] = useState(String(settings.freeDeliveryThreshold));
  const [sFee, setSFee] = useState(String(settings.deliveryFee));
  const [sPhone, setSPhone] = useState(settings.supportPhone);
  const [sAddress, setSAddress] = useState(settings.storeAddress || '');

  useEffect(() => {
    setSAnnouncement(settings.announcement);
    setSThreshold(String(settings.freeDeliveryThreshold));
    setSFee(String(settings.deliveryFee));
    setSPhone(settings.supportPhone);
    setSAddress(settings.storeAddress || '');
  }, [settings]);

  useEffect(() => {
    if (!isAdmin) return;
    let cancelled = false;
    async function loadAdminData() {
      setLoadingOrders(true);
      try {
        const orderSnap = await getDocs(
          query(collection(db, 'orders'), orderBy('createdAt', 'desc'), limit(100))
        );
        if (!cancelled) {
          setOrders(
            orderSnap.docs.map((d) => {
              const data = d.data() as Record<string, unknown>;
              const cAt = data.createdAt as { toDate?: () => Date } | undefined;
              const uAt = data.updatedAt as { toDate?: () => Date } | undefined;
              return {
                id: d.id,
                orderNumber: String(data.orderNumber ?? d.id),
                userId: String(data.userId ?? ''),
                customerName: String(data.customerName ?? ''),
                customerEmail: String(data.customerEmail ?? ''),
                customerPhone: String(data.customerPhone ?? ''),
                addressLine: String(data.addressLine ?? ''),
                city: String(data.city ?? ''),
                pincode: String(data.pincode ?? ''),
                paymentMethod: (data.paymentMethod as Order['paymentMethod']) || 'cod',
                paymentStatus: (data.paymentStatus as Order['paymentStatus']) || 'pending',
                status: (data.status as OrderStatus) || 'placed',
                subtotal: Number(data.subtotal ?? 0),
                discount: Number(data.discount ?? 0),
                gstTotal: Number(data.gstTotal ?? 0),
                deliveryFee: Number(data.deliveryFee ?? 0),
                grandTotal: Number(data.grandTotal ?? 0),
                itemCount: Number(data.itemCount ?? 0),
                trackingNote: data.trackingNote ? String(data.trackingNote) : undefined,
                notificationConsent:
                  typeof data.notificationConsent === 'boolean'
                    ? data.notificationConsent
                    : undefined,
                createdAt: cAt?.toDate ? cAt.toDate() : null,
                updatedAt: uAt?.toDate ? uAt.toDate() : null,
              };
            })
          );
        }

        const userSnap = await getDocs(query(collection(db, 'users'), limit(100)));
        if (!cancelled) {
          setCustomers(
            userSnap.docs.map((d) => {
              const data = d.data() as Record<string, unknown>;
              return {
                id: d.id,
                name: String(data.displayName ?? 'Customer'),
                email: String(data.email ?? ''),
              };
            })
          );
        }

        try {
          const logSnap = await getDocs(
            query(collection(db, 'notificationLogs'), orderBy('updatedAt', 'desc'), limit(50))
          );
          if (!cancelled) {
            setNotificationLogs(
              logSnap.docs.map((d) => {
                const data = d.data() as Record<string, unknown>;
                const sAt = data.sentAt as { toDate?: () => Date } | undefined;
                const uAt = data.updatedAt as { toDate?: () => Date } | undefined;
                return {
                  id: d.id,
                  orderId: String(data.orderId ?? d.id),
                  orderNumber: String(data.orderNumber ?? d.id),
                  userId: String(data.userId ?? ''),
                  recipient: String(data.recipient ?? ADMIN_EMAIL),
                  status: (data.status as NotificationLogEntry['status']) || 'failed',
                  channel: (data.channel as NotificationLogEntry['channel']) || 'server_api',
                  providerId: data.providerId ? String(data.providerId) : undefined,
                  errorMessage: data.errorMessage ? String(data.errorMessage) : undefined,
                  attempts: Number(data.attempts ?? 1),
                  sentAt: sAt?.toDate ? sAt.toDate() : null,
                  updatedAt: uAt?.toDate ? uAt.toDate() : null,
                };
              })
            );
          }
        } catch (logErr) {
          console.warn('Notification logs load warning:', logErr);
        }

        if (user) {
          try {
            const idToken = await user.getIdToken();
            const statusRes = await fetch('/api/notifications/status', {
              headers: { Authorization: `Bearer ${idToken}` },
            });
            if (statusRes.ok && !cancelled) {
              setEmailStatus((await statusRes.json()) as EmailStatusInfo);
            }
          } catch {
            // non-blocking
          }
        }
      } catch (err) {
        console.warn('Admin load warning:', err);
      } finally {
        if (!cancelled) setLoadingOrders(false);
      }
    }
    loadAdminData();
    return () => {
      cancelled = true;
    };
  }, [isAdmin, user]);

  const kpis = useMemo(() => {
    const activeOrders = orders.filter((o) => o.status !== 'cancelled');
    const revenue = activeOrders.reduce((sum, o) => sum + o.grandTotal, 0);
    const lowStock = products.filter((p) => p.stock <= 10).length;
    return {
      revenue,
      totalOrders: orders.length,
      customers: customers.length,
      lowStock,
    };
  }, [orders, products, customers]);

  const revenueChartData = useMemo(() => {
    const map = new Map<string, number>();
    orders.forEach((o) => {
      if (o.status === 'cancelled' || !o.createdAt) return;
      const key = new Intl.DateTimeFormat('en-IN', { day: '2-digit', month: 'short' }).format(
        o.createdAt
      );
      map.set(key, (map.get(key) || 0) + o.grandTotal);
    });
    return Array.from(map.entries()).map(([date, revenue]) => ({ date, revenue }));
  }, [orders]);

  const inventoryBrandOptions = useMemo(() => {
    const map = new Map<string, string>();
    products.forEach((p) => {
      const b = p.brand.trim();
      if (b) map.set(b.toLowerCase(), b);
    });
    return Array.from(map.values()).sort((a, b) => a.localeCompare(b));
  }, [products]);

  const inventoryCounts = useMemo(() => {
    const published = products.filter((p) => p.published !== false).length;
    const pending = products.filter((p) => p.published === false).length;
    const noImage = products.filter((p) => !p.imageUrl?.trim()).length;
    return { total: products.length, published, pending, noImage };
  }, [products]);

  const filteredInventory = useMemo(() => {
    const tokens = inventorySearch.trim().toLowerCase().split(/\s+/).filter(Boolean);
    return products.filter((p) => {
      if (inventoryFilter === 'published' && p.published === false) return false;
      if (inventoryFilter === 'pending' && p.published !== false) return false;
      if (inventoryFilter === 'no_image' && p.imageUrl?.trim()) return false;
      if (inventoryBrand !== 'all' && p.brand.toLowerCase() !== inventoryBrand.toLowerCase()) return false;
      if (tokens.length > 0) {
        const hay = `${p.name} ${p.nameTa} ${p.brand} ${p.sku} ${p.categoryId}`.toLowerCase();
        if (!tokens.every((t) => hay.includes(t))) return false;
      }
      return true;
    });
  }, [products, inventoryFilter, inventoryBrand, inventorySearch]);

  const handleSeed = async () => {
    setSeeding(true);
    try {
      const count = await seedFirestoreCatalog();
      showToast(
        count > 0
          ? `Synced ${count} new catalog records to Firestore (existing records preserved)`
          : 'Catalog is already up to date in Firestore'
      );
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Sync failed');
    } finally {
      setSeeding(false);
    }
  };

  const handleUpdateOrderStatus = async (order: Order, nextStatus: OrderStatus) => {
    try {
      const buildStatusPayload = (includeConsent: boolean) => ({
        orderNumber: order.orderNumber,
        userId: order.userId,
        customerName: order.customerName,
        customerEmail: order.customerEmail || '',
        customerPhone: order.customerPhone,
        addressLine: order.addressLine,
        city: order.city,
        pincode: order.pincode,
        paymentMethod: order.paymentMethod,
        paymentStatus: nextStatus === 'delivered' ? 'paid' : order.paymentStatus,
        status: nextStatus,
        subtotal: order.subtotal,
        discount: order.discount,
        gstTotal: order.gstTotal,
        deliveryFee: order.deliveryFee,
        grandTotal: order.grandTotal,
        itemCount: order.itemCount,
        trackingNote: `Updated to ${nextStatus.replace(/_/g, ' ')}`,
        ...(includeConsent && typeof order.notificationConsent === 'boolean'
          ? { notificationConsent: order.notificationConsent }
          : {}),
        createdAt: order.createdAt || serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      try {
        await updateDoc(doc(db, 'orders', order.id), buildStatusPayload(true));
      } catch (updateErr) {
        const errCode =
          typeof updateErr === 'object' && updateErr !== null && 'code' in updateErr
            ? String((updateErr as { code?: unknown }).code || '')
            : '';
        const errMsg = updateErr instanceof Error ? updateErr.message : String(updateErr);
        const isPermDenied =
          errCode === 'permission-denied' ||
          /permission[-_ ]denied|missing or insufficient permissions/i.test(errMsg);
        if (isPermDenied && typeof order.notificationConsent === 'boolean') {
          console.warn(
            '[AdminOrders] Retrying order status update without notificationConsent; deploy firestore.rules to persist consent updates.'
          );
          await updateDoc(doc(db, 'orders', order.id), buildStatusPayload(false));
        } else {
          throw updateErr;
        }
      }
      setOrders((prev) =>
        prev.map((o) =>
          o.id === order.id
            ? { ...o, status: nextStatus, paymentStatus: nextStatus === 'delivered' ? 'paid' : o.paymentStatus }
            : o
        )
      );
      showToast(`Order ${order.orderNumber} updated to ${nextStatus}`);
    } catch (error) {
      try {
        handleFirestoreError(error, OperationType.UPDATE, `orders/${order.id}`);
      } catch {
        showToast(
          error instanceof Error
            ? `Unable to update order: ${error.message}`
            : 'Unable to update order status right now.'
        );
      }
    }
  };

  const handleCreateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (pImageUploading) {
      showToast('Please wait for the image upload to finish.');
      return;
    }
    const urlCheck = validateImageUrl(pImage.externalUrl);
    if (pImage.externalUrl.trim() && !urlCheck.valid && !pImage.uploadedUrl.trim()) {
      showToast(urlCheck.reason || 'Please enter a valid image URL.');
      return;
    }
    const id = sanitizeId(pName);
    if (!id) return;
    const dup = products.find(
      (p) =>
        p.id === id ||
        (p.brand.trim().toLowerCase() === pBrand.trim().toLowerCase() &&
          p.name.trim().toLowerCase() === pName.trim().toLowerCase())
    );
    if (dup) {
      showToast(`"${dup.name}" (${dup.brand}) already exists. Edit the existing record instead.`);
      return;
    }
    const finalImageUrl = resolvePrimaryImageUrl(pImage);
    const parsedPrice = Number(pPrice) || 0;
    const isPublishReady = parsedPrice > 0 && pUnit.trim().length > 0 && pUnit.trim().toLowerCase() !== 'pending';
    try {
      await setDoc(doc(db, 'products', id), {
        sku: `ASM-${id.slice(0, 5).toUpperCase()}`,
        slug: id,
        name: pName.trim().slice(0, 140),
        nameTa: (pNameTa.trim() || pName.trim()).slice(0, 180),
        description: `${pName.trim()} curated for AASIM SUPER MARKET.`,
        descriptionTa: pNameTa.trim() || pName.trim(),
        categoryId: pCat,
        brand: pBrand.trim().slice(0, 80),
        price: parsedPrice,
        mrp: Math.max(parsedPrice, Number(pMrp) || 0),
        gstRate: Number(pGst) || 0,
        stock: Number(pStock) || 0,
        unit: pUnit.trim().slice(0, 40) || 'Pending',
        origin: '',
        imageUrl: finalImageUrl,
        rating: 0,
        featured: false,
        bestseller: false,
        specialOffer: false,
        published: isPublishReady,
        updatedAt: serverTimestamp(),
      });
      setPName('');
      setPNameTa('');
      setPImage(createInitialImageValue());
      await refreshCatalog();
      showToast(isPublishReady ? 'Product saved to Firestore' : 'Saved as Pending Details (set price & unit to publish)');
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `products/${id}`);
    }
  };

  const openEditProduct = (product: Product) => {
    setEditingProduct(product);
    setEName(product.name);
    setENameTa(product.nameTa || '');
    setEBrand(product.brand);
    setECat(product.categoryId);
    setEPrice(String(product.price));
    setEMrp(String(product.mrp));
    setEGst(String(product.gstRate));
    setEStock(String(product.stock));
    setEUnit(product.unit);
    setEDescription(product.description || '');
    setEImage(createInitialImageValue(product.imageUrl));
    setEPublished(product.published !== false);
  };

  const closeEditProduct = () => {
    // Discard any unsaved newly uploaded Storage file if admin cancels editing
    if (editingProduct && eImage.uploadedPath && eImage.uploadedUrl !== editingProduct.imageUrl) {
      void deleteStorageImageSafe(eImage.uploadedPath);
    }
    setEditingProduct(null);
  };

  const handleSaveEditProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProduct) return;
    if (eImageUploading) {
      showToast('Please wait for the image upload to finish.');
      return;
    }
    const urlCheck = validateImageUrl(eImage.externalUrl);
    if (eImage.externalUrl.trim() && !urlCheck.valid && eImage.primarySource === 'url') {
      showToast(urlCheck.reason || 'Please enter a valid HTTP/HTTPS image URL.');
      return;
    }
    const finalImageUrl = resolvePrimaryImageUrl(eImage);
    const previousImageUrl = editingProduct.imageUrl;
    const parsedPrice = Number(ePrice) || 0;
    const cleanedUnit = eUnit.trim().slice(0, 40);
    if (ePublished && (parsedPrice <= 0 || !cleanedUnit || cleanedUnit.toLowerCase() === 'pending')) {
      showToast('Enter a valid price (> ₹0) and pack weight/unit before publishing.');
      return;
    }

    setSavingEdit(true);
    try {
      await setDoc(doc(db, 'products', editingProduct.id), {
        sku: editingProduct.sku,
        slug: editingProduct.slug,
        name: eName.trim().slice(0, 140),
        nameTa: (eNameTa.trim() || eName.trim()).slice(0, 180),
        description: eDescription.trim().slice(0, 800),
        descriptionTa: (editingProduct.descriptionTa || '').slice(0, 1000),
        categoryId: eCat,
        brand: eBrand.trim().slice(0, 80),
        price: parsedPrice,
        mrp: Math.max(parsedPrice, Number(eMrp) || 0),
        gstRate: Number(eGst) || 0,
        stock: Math.max(0, Number(eStock) || 0),
        unit: cleanedUnit || 'Pending',
        origin: editingProduct.origin || '',
        imageUrl: finalImageUrl,
        rating: editingProduct.rating ?? 0,
        featured: Boolean(editingProduct.featured),
        bestseller: Boolean(editingProduct.bestseller),
        specialOffer: Boolean(editingProduct.specialOffer),
        published: ePublished,
        updatedAt: serverTimestamp(),
      });

      // Clean up replaced/removed Storage image only after Firestore update succeeds
      if (previousImageUrl && previousImageUrl !== finalImageUrl) {
        void deleteStorageImageSafe(previousImageUrl);
      }

      setEditingProduct(null);
      await refreshCatalog();
      showToast(`Updated ${eName.trim()}`);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `products/${editingProduct.id}`);
    } finally {
      setSavingEdit(false);
    }
  };

  const handleAdjustStock = async (p: Product, nextStock: number) => {
    try {
      await setDoc(doc(db, 'products', p.id), {
        sku: p.sku,
        slug: p.slug,
        name: p.name,
        nameTa: p.nameTa,
        description: p.description,
        descriptionTa: p.descriptionTa,
        categoryId: p.categoryId,
        brand: p.brand,
        price: p.price,
        mrp: p.mrp,
        gstRate: p.gstRate,
        stock: Math.max(0, nextStock),
        unit: p.unit,
        origin: p.origin,
        imageUrl: p.imageUrl,
        rating: p.rating,
        featured: p.featured,
        bestseller: p.bestseller,
        specialOffer: p.specialOffer,
        published: p.published !== false,
        updatedAt: serverTimestamp(),
      });
      await refreshCatalog();
      showToast(`Stock updated for ${p.name}`);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `products/${p.id}`);
    }
  };

  const handleDeleteProduct = async (product: Product) => {
    try {
      await deleteDoc(doc(db, 'products', product.id));
      if (product.imageUrl) {
        void deleteStorageImageSafe(product.imageUrl);
      }
      await refreshCatalog();
      showToast('Product removed');
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `products/${product.id}`);
    }
  };

  const refreshNotificationLogs = async () => {
    try {
      const logSnap = await getDocs(
        query(collection(db, 'notificationLogs'), orderBy('updatedAt', 'desc'), limit(50))
      );
      setNotificationLogs(
        logSnap.docs.map((d) => {
          const data = d.data() as Record<string, unknown>;
          const sAt = data.sentAt as { toDate?: () => Date } | undefined;
          const uAt = data.updatedAt as { toDate?: () => Date } | undefined;
          return {
            id: d.id,
            orderId: String(data.orderId ?? d.id),
            orderNumber: String(data.orderNumber ?? d.id),
            userId: String(data.userId ?? ''),
            recipient: String(data.recipient ?? ADMIN_EMAIL),
            status: (data.status as NotificationLogEntry['status']) || 'failed',
            channel: (data.channel as NotificationLogEntry['channel']) || 'server_api',
            providerId: data.providerId ? String(data.providerId) : undefined,
            errorMessage: data.errorMessage ? String(data.errorMessage) : undefined,
            attempts: Number(data.attempts ?? 1),
            sentAt: sAt?.toDate ? sAt.toDate() : null,
            updatedAt: uAt?.toDate ? uAt.toDate() : null,
          };
        })
      );
      if (user) {
        const idToken = await user.getIdToken();
        const statusRes = await fetch('/api/notifications/status', {
          headers: { Authorization: `Bearer ${idToken}` },
        });
        if (statusRes.ok) {
          setEmailStatus((await statusRes.json()) as EmailStatusInfo);
        }
      }
    } catch {
      showToast('Unable to refresh notification logs');
    }
  };

  const handleSendTestEmail = async () => {
    if (!user) return;
    setSendingTest(true);
    setTestResult(null);
    try {
      const idToken = await user.getIdToken();
      const res = await fetch('/api/notifications/test', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
      });
      const data = (await res.json()) as {
        ok?: boolean;
        providerId?: string;
        recipient?: string;
        orderNumber?: string;
        error?: string;
      };
      if (res.ok && data.ok) {
        setTestResult({
          ok: true,
          message: `Test email (${data.orderNumber}) accepted by Resend for ${data.recipient}. Provider ID: ${data.providerId || 'n/a'}. Please confirm arrival in your inbox.`,
        });
      } else {
        setTestResult({
          ok: false,
          message: data.error || `Request failed with HTTP ${res.status}.`,
        });
      }
    } catch (err) {
      setTestResult({
        ok: false,
        message: err instanceof Error ? err.message : 'Unable to reach notification server.',
      });
    } finally {
      setSendingTest(false);
    }
  };

  const handleRetryOrderEmail = async (log: NotificationLogEntry) => {
    if (!user) return;
    setRetryingOrderId(log.orderId);
    try {
      const orderDoc = await getDoc(doc(db, 'orders', log.orderId));
      if (!orderDoc.exists()) {
        showToast('Order document not found');
        return;
      }
      const orderData = orderDoc.data() as Record<string, unknown>;
      const itemsSnap = await getDocs(collection(db, 'orders', log.orderId, 'items'));
      const items = itemsSnap.docs.map((d) => d.data());
      const cAt = orderData.createdAt as { toDate?: () => Date } | undefined;

      const idToken = await user.getIdToken();
      const res = await fetch('/api/notifications/new-order', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          orderId: log.orderId,
          orderNumber: String(orderData.orderNumber ?? log.orderNumber),
          userId: String(orderData.userId ?? log.userId),
          customerName: String(orderData.customerName ?? ''),
          customerEmail: String(orderData.customerEmail ?? ''),
          customerPhone: String(orderData.customerPhone ?? ''),
          addressLine: String(orderData.addressLine ?? ''),
          city: String(orderData.city ?? ''),
          pincode: String(orderData.pincode ?? ''),
          paymentMethod: String(orderData.paymentMethod ?? 'cod'),
          paymentStatus: String(orderData.paymentStatus ?? 'pending'),
          ...(orderData.couponCode ? { couponCode: String(orderData.couponCode) } : {}),
          subtotal: Number(orderData.subtotal ?? 0),
          discount: Number(orderData.discount ?? 0),
          gstTotal: Number(orderData.gstTotal ?? 0),
          deliveryFee: Number(orderData.deliveryFee ?? 0),
          grandTotal: Number(orderData.grandTotal ?? 0),
          orderDateIso: cAt?.toDate ? cAt.toDate().toISOString() : undefined,
          items,
          forceRetry: true,
        }),
      });
      const data = (await res.json()) as {
        status?: 'sent' | 'failed' | 'skipped' | 'disabled';
        providerId?: string;
        recipient?: string;
        error?: string;
      };
      const nextStatus: NotificationLogEntry['status'] =
        data.status === 'sent'
          ? 'sent'
          : data.status === 'disabled'
          ? 'disabled'
          : data.status === 'skipped'
          ? 'skipped'
          : 'failed';

      await setDoc(doc(db, 'notificationLogs', log.orderId), {
        orderId: log.orderId,
        orderNumber: String(orderData.orderNumber ?? log.orderNumber),
        userId: String(orderData.userId ?? log.userId),
        recipient: String(data.recipient || log.recipient || ADMIN_EMAIL).slice(0, 160),
        status: nextStatus,
        channel: 'server_api',
        ...(data.providerId ? { providerId: data.providerId.slice(0, 120) } : {}),
        ...(data.error ? { errorMessage: data.error.slice(0, 400) } : {}),
        attempts: Math.min(50, (log.attempts || 1) + 1),
        ...(nextStatus === 'sent' ? { sentAt: serverTimestamp() } : {}),
        updatedAt: serverTimestamp(),
      });

      await refreshNotificationLogs();
      showToast(
        nextStatus === 'sent'
          ? `Order alert resent for ${log.orderNumber}`
          : data.error || 'Retry failed'
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Retry failed');
    } finally {
      setRetryingOrderId(null);
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await setDoc(doc(db, 'settings', 'store'), {
        announcement: sAnnouncement.trim().slice(0, 180),
        announcementTa: settings.announcementTa,
        freeDeliveryThreshold: Number(sThreshold) || 499,
        deliveryFee: Number(sFee) || 29,
        supportPhone: sPhone.trim().slice(0, 30),
        supportEmail: settings.supportEmail,
        storeAddress: sAddress.trim().slice(0, 240),
        updatedAt: serverTimestamp(),
      });
      await refreshCatalog();
      showToast('Store settings updated');
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'settings/store');
    }
  };

  if (!authReady) {
    return <div className="p-10 text-sm text-[#4F4560]">Checking admin credentials...</div>;
  }

  if (!user || !isAdmin) {
    const inIframe = isEmbeddedIframe();
    return (
      <div className="min-h-screen bg-[#F8F6FC] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-[#E3D9F0] rounded-2xl p-8 text-center space-y-5 shadow-luxury">
          <BrandMark className="h-14 w-[76px] mx-auto" />
          <h1 className="font-display text-2xl font-semibold text-[#32105F]">Admin Console</h1>
          <p className="text-sm text-[#4F4560] leading-relaxed">
            Restricted to verified store administrator accounts ({ADMIN_EMAIL}).
          </p>
          {user && !isAdmin && (
            <p className="text-xs text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] p-3 rounded-lg">
              Signed in as {user.email}. This account does not have admin privileges.
            </p>
          )}
          {authError && (
            <div
              role="alert"
              className="text-left text-xs text-[#991B1B] bg-[#FEF2F2] border border-[#FECACA] rounded-lg p-3 flex items-start gap-2"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <div className="flex-1 leading-relaxed">{authError}</div>
              <button
                type="button"
                onClick={clearAuthError}
                aria-label="Dismiss error"
                className="text-[#991B1B]/70 hover:text-[#991B1B] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
          <div className="flex flex-col gap-2">
            <button
              type="button"
              disabled={authBusy}
              onClick={signInWithGoogle}
              className="w-full py-2.5 bg-[#32105F] text-white text-sm font-medium rounded-lg hover:bg-[#7138B8] disabled:opacity-60 disabled:cursor-not-allowed flex items-center justify-center gap-2 cursor-pointer transition-colors"
            >
              {authBusy && <Loader2 className="w-4 h-4 animate-spin" />}
              {authBusy ? 'Opening Google Sign-In...' : 'Sign In as Administrator'}
            </button>
            {!inIframe && (
              <button
                type="button"
                disabled={authBusy}
                onClick={signInWithGoogleRedirect}
                className="w-full py-2 border border-[#D5C7E8] text-[#32105F] text-xs font-medium rounded-lg hover:bg-[#EEE7F8] disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer transition-colors"
              >
                Popup blocked? Sign in with redirect
              </button>
            )}
            {user && !isAdmin && (
              <button
                type="button"
                disabled={authBusy}
                onClick={signOut}
                className="w-full py-2 text-xs font-medium text-[#4F4560] hover:text-[#32105F] cursor-pointer"
              >
                Sign out of {user.email}
              </button>
            )}
            <Link to="/" className="text-xs text-[#4F4560] hover:text-[#32105F] py-2">
              Return to Storefront
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-[#F8F6FC]">
      {/* Sidebar */}
      <aside className="w-full lg:w-64 bg-[#1D0B38] text-white p-5 flex flex-col justify-between shrink-0">
        <div>
          <div className="flex items-center gap-3 pb-6 border-b border-white/10">
            <BrandMark variant="dark" className="h-10 w-[54px]" />
            <div>
              <p className="font-display text-sm font-semibold leading-tight">AASIM ADMIN</p>
              <p className="text-[11px] text-[#D8C3F5]">Operations Suite</p>
            </div>
          </div>

          <nav className="mt-6 space-y-1 text-sm">
            {(
              [
                { id: 'overview', label: 'Overview', icon: BarChart3 },
                { id: 'orders', label: 'Orders', icon: ShoppingBag },
                { id: 'inventory', label: 'Inventory', icon: Package },
                { id: 'customers', label: 'Customers', icon: Users },
                { id: 'notifications', label: 'Email Alerts', icon: Mail },
                { id: 'smart_notifications', label: 'Notification History', icon: BellRing },
                { id: 'settings', label: 'Settings', icon: Settings },
              ] as const
            ).map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg transition-colors cursor-pointer ${
                    tab === item.id
                      ? 'bg-[#7138B8] text-white font-medium'
                      : 'text-[#EDE5FA] hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  {item.label}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="pt-6 border-t border-white/10 space-y-2 mt-6">
          <button
            type="button"
            disabled={seeding}
            onClick={handleSeed}
            className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium bg-white text-[#32105F] rounded-lg hover:bg-[#EEE7F8] cursor-pointer disabled:opacity-50 transition-colors"
          >
            <Database className="w-3.5 h-3.5" />
            {seeding ? 'Seeding...' : 'Seed Store Catalog'}
          </button>
          <Link
            to="/"
            className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs text-[#CBBCE6] hover:text-white"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Back to Store
          </Link>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 p-6 lg:p-10 space-y-8 overflow-x-hidden">
        <header className="flex flex-wrap items-center justify-between gap-4 pb-6 border-b border-[#E3D9F0]">
          <div>
            <p className="text-xs text-[#6D637E]">
              Admin / {tab.charAt(0).toUpperCase() + tab.slice(1)} · Catalog Source:{' '}
              {catalogSource === 'firestore' ? 'Live Firestore' : 'Initial Preset (Click Seed to sync)'}
            </p>
            <h1 className="font-display text-2xl font-semibold text-[#32105F] mt-0.5">
              {tab === 'overview' && 'Sales & Operations Overview'}
              {tab === 'orders' && 'Order Fulfillment Queue'}
              {tab === 'inventory' && 'Catalog & Stock Inventory'}
              {tab === 'customers' && 'Registered Customers'}
              {tab === 'notifications' && 'New Order Email Alerts'}
              {tab === 'smart_notifications' && 'Customer Email Notification History'}
              {tab === 'settings' && 'Storefront Settings'}
            </h1>
          </div>

          <button
            type="button"
            onClick={() =>
              downloadCSV(
                `aasim-orders-${new Date().toISOString().slice(0, 10)}.csv`,
                orders.map((o) => ({
                  orderNumber: o.orderNumber,
                  customer: o.customerName,
                  city: o.city,
                  status: o.status,
                  payment: o.paymentMethod,
                  totalINR: o.grandTotal,
                }))
              )
            }
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-white border border-[#D5C7E8] text-[#32105F] rounded-lg hover:border-[#32105F] cursor-pointer transition-colors"
          >
            <Download className="w-3.5 h-3.5" /> Export Orders CSV
          </button>
        </header>

        {tab === 'overview' && (
          <div className="space-y-8">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {[
                { label: 'Total Revenue', val: formatINR(kpis.revenue) },
                { label: 'Total Orders', val: String(kpis.totalOrders) },
                { label: 'Customers', val: String(kpis.customers) },
                { label: 'Low Stock SKUs', val: String(kpis.lowStock) },
              ].map((stat) => (
                <div key={stat.label} className="bg-white border border-[#E3D9F0] rounded-xl p-5 shadow-luxury">
                  <p className="text-xs text-[#6D637E] mb-1">{stat.label}</p>
                  <p className="font-display text-2xl font-semibold text-[#32105F] tabular-nums">
                    {stat.val}
                  </p>
                </div>
              ))}
            </div>

            <div className="bg-white border border-[#E3D9F0] rounded-xl p-6 shadow-luxury">
              <h2 className="font-display text-base font-semibold text-[#32105F] mb-4">
                Daily Revenue (Live Firestore Orders)
              </h2>
              {revenueChartData.length === 0 ? (
                <p className="text-sm text-[#6D637E] py-12 text-center">
                  No orders recorded yet. Once customers check out, live daily sales bars will render here.
                </p>
              ) : (
                <div className="h-72">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={revenueChartData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E3D9F0" />
                      <XAxis dataKey="date" tick={{ fontSize: 12 }} />
                      <YAxis tick={{ fontSize: 12 }} />
                      <Tooltip formatter={(val: unknown) => formatINR(Number(val))} />
                      <Bar dataKey="revenue" fill="#32105F" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>
          </div>
        )}

        {tab === 'orders' && (
          <div className="bg-white border border-[#E3D9F0] rounded-xl overflow-x-auto shadow-luxury">
            <table className="w-full text-sm text-left">
              <thead className="bg-[#EEE7F8] text-xs text-[#4F4560] uppercase">
                <tr>
                  <th className="px-4 py-3">Order</th>
                  <th className="px-4 py-3">Customer</th>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3 text-right">Total</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E3D9F0]">
                {loadingOrders ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center text-[#6D637E]">
                      Loading orders...
                    </td>
                  </tr>
                ) : orders.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center text-[#6D637E]">
                      No orders placed yet.
                    </td>
                  </tr>
                ) : (
                  orders.map((o) => (
                    <tr key={o.id} className="hover:bg-[#F8F6FC]">
                      <td className="px-4 py-3 font-mono text-xs text-[#32105F]">{o.orderNumber}</td>
                      <td className="px-4 py-3">
                        <p className="font-medium text-[#1B1426]">{o.customerName}</p>
                        <p className="text-xs text-[#6D637E]">{o.city} · {o.pincode}</p>
                      </td>
                      <td className="px-4 py-3 text-xs text-[#6D637E]">{formatDateShort(o.createdAt)}</td>
                      <td className="px-4 py-3 text-right font-semibold tabular-nums">{formatINR(o.grandTotal)}</td>
                      <td className="px-4 py-3">
                        <select
                          value={o.status}
                          onChange={(e) => handleUpdateOrderStatus(o, e.target.value as OrderStatus)}
                          className="text-xs border border-[#D5C7E8] rounded-md px-2 py-1 bg-white text-[#1B1426]"
                        >
                          <option value="placed">Placed</option>
                          <option value="packed">Packed</option>
                          <option value="out_for_delivery">Out for Delivery</option>
                          <option value="delivered">Delivered</option>
                          <option value="cancelled">Cancelled</option>
                        </select>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}

        {tab === 'inventory' && (
          <div className="space-y-8">
            <form onSubmit={handleCreateProduct} className="bg-white border border-[#E3D9F0] rounded-xl p-6 space-y-4 shadow-luxury">
              <div className="flex items-center gap-2 text-[#32105F]">
                <Plus className="w-4 h-4" />
                <h2 className="font-display text-base font-semibold">Add New Product</h2>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm">
                <input
                  required
                  value={pName}
                  onChange={(e) => setPName(e.target.value)}
                  placeholder="Product Name (EN)"
                  className="px-3 py-2 bg-[#F8F6FC] border border-[#D5C7E8] rounded-lg"
                />
                <input
                  value={pNameTa}
                  onChange={(e) => setPNameTa(e.target.value)}
                  placeholder="Tamil Name (optional)"
                  className="px-3 py-2 bg-[#F8F6FC] border border-[#D5C7E8] rounded-lg"
                />
                <select
                  value={pCat}
                  onChange={(e) => setPCat(e.target.value)}
                  className="px-3 py-2 bg-[#F8F6FC] border border-[#D5C7E8] rounded-lg"
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
                <input
                  value={pBrand}
                  onChange={(e) => setPBrand(e.target.value)}
                  placeholder="Brand"
                  className="px-3 py-2 bg-[#F8F6FC] border border-[#D5C7E8] rounded-lg"
                />
                <input
                  value={pUnit}
                  onChange={(e) => setPUnit(e.target.value)}
                  placeholder="Unit (e.g., 500 g)"
                  className="px-3 py-2 bg-[#F8F6FC] border border-[#D5C7E8] rounded-lg"
                />
                <div className="grid grid-cols-4 gap-2">
                  <input type="number" value={pPrice} onChange={(e) => setPPrice(e.target.value)} placeholder="₹" className="px-2 py-2 bg-[#F8F6FC] border border-[#D5C7E8] rounded-lg tabular-nums" />
                  <input type="number" value={pMrp} onChange={(e) => setPMrp(e.target.value)} placeholder="MRP" className="px-2 py-2 bg-[#F8F6FC] border border-[#D5C7E8] rounded-lg tabular-nums" />
                  <input type="number" value={pGst} onChange={(e) => setPGst(e.target.value)} placeholder="GST%" className="px-2 py-2 bg-[#F8F6FC] border border-[#D5C7E8] rounded-lg tabular-nums" />
                  <input type="number" value={pStock} onChange={(e) => setPStock(e.target.value)} placeholder="Qty" className="px-2 py-2 bg-[#F8F6FC] border border-[#D5C7E8] rounded-lg tabular-nums" />
                </div>
              </div>
              <ProductImageManager
                value={pImage}
                onChange={setPImage}
                productSlug={sanitizeId(pName) || 'new-product'}
                productLabel={pName.trim() || 'New Product'}
                onUploadingChange={setPImageUploading}
              />
              <button
                type="submit"
                disabled={pImageUploading}
                className="px-5 py-2 bg-[#32105F] text-white text-xs font-medium rounded-lg hover:bg-[#7138B8] disabled:opacity-50 cursor-pointer transition-colors"
              >
                {pImageUploading ? 'Waiting for Image Upload...' : 'Save Product to Firestore'}
              </button>
            </form>

            <div className="bg-white border border-[#E3D9F0] rounded-xl p-4 sm:p-5 space-y-4 shadow-luxury">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  {(
                    [
                      ['all', `All (${inventoryCounts.total})`],
                      ['published', `Published (${inventoryCounts.published})`],
                      ['pending', `Pending Details (${inventoryCounts.pending})`],
                      ['no_image', `Needs Image (${inventoryCounts.noImage})`],
                    ] as const
                  ).map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setInventoryFilter(key)}
                      className={`px-3.5 py-1.5 rounded-full font-medium transition-all cursor-pointer whitespace-nowrap ${
                        inventoryFilter === key
                          ? 'bg-[#32105F] text-white'
                          : 'bg-[#F8F6FC] border border-[#E3D9F0] text-[#4F4560] hover:border-[#7138B8]'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={handleSeed}
                  disabled={seeding}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[#EEE7F8] text-[#32105F] border border-[#D5C7E8] rounded-lg hover:bg-[#32105F] hover:text-white transition-colors disabled:opacity-50 cursor-pointer whitespace-nowrap"
                >
                  {seeding ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Database className="w-3.5 h-3.5" />}
                  {seeding ? 'Syncing...' : 'Sync Brand Catalog'}
                </button>
              </div>
              <div className="flex flex-col sm:flex-row gap-2.5 text-sm">
                <input
                  type="text"
                  value={inventorySearch}
                  onChange={(e) => setInventorySearch(e.target.value)}
                  placeholder="Search by product name, brand, or SKU..."
                  className="flex-1 px-3 py-2 text-xs bg-[#F8F6FC] border border-[#D5C7E8] rounded-lg focus:outline-none focus:border-[#7138B8]"
                />
                <select
                  value={inventoryBrand}
                  onChange={(e) => setInventoryBrand(e.target.value)}
                  aria-label="Filter inventory by brand"
                  className="px-3 py-2 text-xs bg-[#F8F6FC] border border-[#D5C7E8] rounded-lg focus:outline-none focus:border-[#7138B8]"
                >
                  <option value="all">All Brands ({inventoryBrandOptions.length})</option>
                  {inventoryBrandOptions.map((b) => (
                    <option key={b} value={b}>{b}</option>
                  ))}
                </select>
              </div>
              <p className="text-[11px] text-[#6D637E]">
                Showing {filteredInventory.length} of {products.length} products. Sync never overwrites or deletes existing Firestore records.
              </p>
            </div>

            <div className="bg-white border border-[#E3D9F0] rounded-xl overflow-x-auto shadow-luxury">
              <table className="w-full text-sm text-left">
                <thead className="bg-[#EEE7F8] text-xs text-[#4F4560] uppercase">
                  <tr>
                    <th className="px-4 py-3">SKU</th>
                    <th className="px-4 py-3">Product</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Price</th>
                    <th className="px-4 py-3 text-right">Stock</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E3D9F0]">
                  {filteredInventory.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-10 text-center text-xs text-[#6D637E]">
                        No products match your current filter.
                      </td>
                    </tr>
                  ) : (
                    filteredInventory.map((p) => (
                      <tr key={p.id} className="hover:bg-[#F8F6FC]">
                        <td className="px-4 py-3 font-mono text-xs text-[#6D637E] whitespace-nowrap">{p.sku}</td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-3">
                            <div className="w-11 h-11 rounded-lg overflow-hidden bg-[#F8F6FC] border border-[#E3D9F0] shrink-0">
                              <ResilientImage src={p.imageUrl} alt={p.name} fallbackBrand={p.brand} />
                            </div>
                            <div className="min-w-0">
                              <p className="font-medium text-[#1B1426] truncate">{p.name}</p>
                              <p className="text-xs text-[#6D637E]">
                                {p.brand} · {p.unit}
                                {!p.imageUrl?.trim() && <span className="text-[#7138B8]"> · No image</span>}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <span
                            className={`text-[11px] font-semibold px-2.5 py-1 rounded-full ${
                              p.published === false
                                ? 'bg-[#EEE7F8] text-[#7138B8]'
                                : 'bg-[#E6F4EC] text-[#15603E]'
                            }`}
                          >
                            {p.published === false ? 'Pending' : 'Published'}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right tabular-nums whitespace-nowrap">
                          {p.price > 0 ? formatINR(p.price) : <span className="text-xs text-[#6D637E]">—</span>}
                        </td>
                        <td className="px-4 py-3 text-right tabular-nums">
                          <span className={p.published !== false && p.stock <= 10 ? 'text-[#B91C1C] font-semibold' : ''}>
                            {p.stock}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right space-x-3 whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => openEditProduct(p)}
                            className="inline-flex items-center gap-1 text-xs font-medium text-[#32105F] hover:underline cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" /> Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => handleAdjustStock(p, p.stock + 10)}
                            className="text-xs text-[#7138B8] underline cursor-pointer"
                          >
                            +10 Stock
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteProduct(p)}
                            aria-label={`Delete ${p.name}`}
                            className="text-[#6D637E] hover:text-[#B91C1C] cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4 inline" />
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {/* Edit Product Modal */}
            {editingProduct && (
              <div
                className="fixed inset-0 z-50 flex items-center justify-center bg-[#1D0B38]/60 p-4 overflow-y-auto"
                role="dialog"
                aria-modal="true"
                aria-label={`Edit ${editingProduct.name}`}
              >
                <div className="bg-white border border-[#E3D9F0] rounded-2xl w-full max-w-3xl max-h-[92vh] overflow-y-auto shadow-2xl">
                  <div className="flex items-center justify-between px-6 py-4 border-b border-[#E3D9F0] sticky top-0 bg-white z-10">
                    <div>
                      <p className="text-[11px] font-mono text-[#7138B8]">{editingProduct.sku}</p>
                      <h2 className="font-display text-lg font-semibold text-[#32105F]">
                        Edit Product
                      </h2>
                    </div>
                    <button
                      type="button"
                      onClick={closeEditProduct}
                      aria-label="Close edit modal"
                      className="p-2 rounded-lg text-[#4F4560] hover:bg-[#EEE7F8] cursor-pointer"
                    >
                      <X className="w-5 h-5" />
                    </button>
                  </div>

                  <form onSubmit={handleSaveEditProduct} className="p-6 space-y-5 text-sm">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-medium text-[#4F4560] mb-1">Product Name (EN)</label>
                        <input
                          required
                          value={eName}
                          onChange={(e) => setEName(e.target.value)}
                          className="w-full px-3 py-2 bg-[#F8F6FC] border border-[#D5C7E8] rounded-lg"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#4F4560] mb-1">Tamil Name</label>
                        <input
                          value={eNameTa}
                          onChange={(e) => setENameTa(e.target.value)}
                          className="w-full px-3 py-2 bg-[#F8F6FC] border border-[#D5C7E8] rounded-lg"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#4F4560] mb-1">Category</label>
                        <select
                          value={eCat}
                          onChange={(e) => setECat(e.target.value)}
                          className="w-full px-3 py-2 bg-[#F8F6FC] border border-[#D5C7E8] rounded-lg"
                        >
                          {categories.map((c) => (
                            <option key={c.id} value={c.id}>{c.name}</option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#4F4560] mb-1">Brand</label>
                        <input
                          required
                          value={eBrand}
                          onChange={(e) => setEBrand(e.target.value)}
                          className="w-full px-3 py-2 bg-[#F8F6FC] border border-[#D5C7E8] rounded-lg"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#4F4560] mb-1">Unit</label>
                        <input
                          required
                          value={eUnit}
                          onChange={(e) => setEUnit(e.target.value)}
                          className="w-full px-3 py-2 bg-[#F8F6FC] border border-[#D5C7E8] rounded-lg"
                        />
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                        <div>
                          <label className="block text-[11px] text-[#4F4560] mb-1">Price (₹)</label>
                          <input type="number" value={ePrice} onChange={(e) => setEPrice(e.target.value)} className="w-full px-2 py-2 bg-[#F8F6FC] border border-[#D5C7E8] rounded-lg tabular-nums" />
                        </div>
                        <div>
                          <label className="block text-[11px] text-[#4F4560] mb-1">MRP (₹)</label>
                          <input type="number" value={eMrp} onChange={(e) => setEMrp(e.target.value)} className="w-full px-2 py-2 bg-[#F8F6FC] border border-[#D5C7E8] rounded-lg tabular-nums" />
                        </div>
                        <div>
                          <label className="block text-[11px] text-[#4F4560] mb-1">GST %</label>
                          <input type="number" value={eGst} onChange={(e) => setEGst(e.target.value)} className="w-full px-2 py-2 bg-[#F8F6FC] border border-[#D5C7E8] rounded-lg tabular-nums" />
                        </div>
                        <div>
                          <label className="block text-[11px] text-[#4F4560] mb-1">Stock</label>
                          <input type="number" value={eStock} onChange={(e) => setEStock(e.target.value)} className="w-full px-2 py-2 bg-[#F8F6FC] border border-[#D5C7E8] rounded-lg tabular-nums" />
                        </div>
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-[#4F4560] mb-1">Description</label>
                      <textarea
                        rows={2}
                        value={eDescription}
                        onChange={(e) => setEDescription(e.target.value)}
                        className="w-full px-3 py-2 bg-[#F8F6FC] border border-[#D5C7E8] rounded-lg"
                      />
                    </div>

                    <ProductImageManager
                      value={eImage}
                      onChange={setEImage}
                      productSlug={editingProduct.slug}
                      productLabel={eName.trim() || editingProduct.name}
                      onUploadingChange={setEImageUploading}
                      initialStorageUrl={editingProduct.imageUrl}
                    />

                    <label className="flex items-start gap-2.5 bg-[#F8F6FC] border border-[#E3D9F0] rounded-xl p-3.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={ePublished}
                        onChange={(e) => setEPublished(e.target.checked)}
                        className="mt-0.5 accent-[#32105F]"
                      />
                      <span className="text-xs">
                        <strong className="text-[#1D0B38] block">Publish on Storefront</strong>
                        <span className="text-[#6D637E]">
                          Requires a valid selling price (&gt; ₹0) and pack weight/unit. Unpublished items remain hidden from customers.
                        </span>
                      </span>
                    </label>

                    <div className="flex flex-wrap items-center justify-end gap-3 pt-2 border-t border-[#E3D9F0]">
                      <button
                        type="button"
                        onClick={closeEditProduct}
                        className="px-4 py-2 text-xs font-medium border border-[#D5C7E8] text-[#4F4560] rounded-lg hover:bg-[#EEE7F8] cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={savingEdit || eImageUploading}
                        className="px-5 py-2 bg-[#32105F] text-white text-xs font-medium rounded-lg hover:bg-[#7138B8] disabled:opacity-50 cursor-pointer transition-colors"
                      >
                        {eImageUploading
                          ? 'Uploading Image...'
                          : savingEdit
                          ? 'Saving Changes...'
                          : 'Save Changes'}
                      </button>
                    </div>
                  </form>
                </div>
              </div>
            )}
          </div>
        )}

        {tab === 'customers' && (
          <div className="bg-white border border-[#E3D9F0] rounded-xl overflow-x-auto shadow-luxury">
            <table className="w-full text-sm text-left">
              <thead className="bg-[#EEE7F8] text-xs text-[#4F4560] uppercase">
                <tr>
                  <th className="px-4 py-3">Name</th>
                  <th className="px-4 py-3">Email</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E3D9F0]">
                {customers.length === 0 ? (
                  <tr>
                    <td colSpan={2} className="px-4 py-8 text-center text-[#6D637E]">
                      No registered customer profiles yet.
                    </td>
                  </tr>
                ) : (
                  customers.map((c) => (
                    <tr key={c.id} className="hover:bg-[#F8F6FC]">
                      <td className="px-4 py-3 font-medium text-[#1B1426]">{c.name}</td>
                      <td className="px-4 py-3 text-[#4F4560]">{c.email}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}

        {tab === 'notifications' && (
          <div className="space-y-6">
            {/* Status Cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="bg-white border border-[#E3D9F0] rounded-xl p-5 shadow-luxury">
                <p className="text-xs text-[#6D637E] mb-1">Admin Email</p>
                <p className="font-mono text-sm font-medium text-[#32105F] break-all">
                  {emailStatus?.recipientHint || ADMIN_EMAIL}
                </p>
                <p className="text-[11px] text-[#6D637E] mt-1">
                  Preserved for store administration
                </p>
              </div>
              <div className="bg-white border border-[#E3D9F0] rounded-xl p-5 shadow-luxury">
                <p className="text-xs text-[#6D637E] mb-1">Resend Email Delivery</p>
                <p
                  className={`font-display text-lg font-semibold ${
                    emailStatus?.enabled ? 'text-[#32105F]' : 'text-[#6D637E]'
                  }`}
                >
                  {emailStatus?.enabled ? 'Enabled' : 'Disabled'}
                </p>
                <p className="text-[11px] text-[#6D637E] mt-1">
                  {emailStatus?.enabled
                    ? 'Server-side only (never exposed to browser)'
                    : 'No API key or custom domain required'}
                </p>
              </div>
              <div className="bg-white border border-[#E3D9F0] rounded-xl p-5 shadow-luxury">
                <p className="text-xs text-[#6D637E] mb-1">Customer Order Emails</p>
                <p className="font-display text-lg font-semibold text-[#6D637E]">
                  {emailStatus?.enabled ? 'Active' : 'Disabled'}
                </p>
                <p className="text-[11px] text-[#6D637E] mt-1">
                  {emailStatus?.enabled
                    ? emailStatus?.fromSender || 'Custom domain configured'
                    : 'Customer emails stay saved on orders'}
                </p>
              </div>
            </div>

            {!emailStatus?.enabled ? (
              <div className="bg-[#EEE7F8] border border-[#D5C7E8] rounded-xl p-6 space-y-2 text-xs text-[#4F4560] leading-relaxed">
                <h2 className="font-display text-base font-semibold text-[#32105F]">
                  Email Notifications Are Disabled
                </h2>
                <p>
                  Resend production email delivery and automatic customer order emails are turned off.
                  Orders, checkout, Firebase authentication, order status updates, and existing customer
                  email addresses stored on orders continue to work normally without requiring a custom
                  domain or paid email service.
                </p>
                <p className="text-[#6D637E]">
                  Historical records remain viewable in the Audit Log below and in the Notification History tab.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-5 bg-white border border-[#E3D9F0] rounded-xl p-6 space-y-4 shadow-luxury">
                  <div className="flex items-center gap-2 text-[#32105F]">
                    <Send className="w-4 h-4" />
                    <h2 className="font-display text-base font-semibold">Inbox Verification Test</h2>
                  </div>
                  <p className="text-xs text-[#4F4560] leading-relaxed">
                    Send a clearly marked sample order alert to verify that Resend delivers the
                    branded HTML template to <strong>{ADMIN_EMAIL}</strong>.
                  </p>
                  <button
                    type="button"
                    disabled={sendingTest}
                    onClick={handleSendTestEmail}
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-[#32105F] text-white text-xs font-medium rounded-lg hover:bg-[#7138B8] disabled:opacity-50 cursor-pointer transition-colors"
                  >
                    <Send className="w-3.5 h-3.5" />
                    {sendingTest ? 'Sending Test Alert...' : 'Send Test Order Email'}
                  </button>
                  {testResult && (
                    <div
                      className={`p-3 rounded-lg text-xs flex items-start gap-2 leading-relaxed ${
                        testResult.ok
                          ? 'bg-[#EEE7F8] border border-[#D5C7E8] text-[#32105F]'
                          : 'bg-[#FEF2F2] border border-[#FECACA] text-[#991B1B]'
                      }`}
                    >
                      {testResult.ok ? (
                        <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                      ) : (
                        <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                      )}
                      <span>{testResult.message}</span>
                    </div>
                  )}
                </div>

                <div className="lg:col-span-7 bg-[#EEE7F8] border border-[#D5C7E8] rounded-xl p-6 space-y-3 text-xs text-[#4F4560] leading-relaxed">
                  <h2 className="font-display text-base font-semibold text-[#32105F]">
                    Active Configuration
                  </h2>
                  <p>
                    Resend email notifications are currently enabled via server configuration.
                    If email delivery fails, customer orders remain safely saved in Firestore and are
                    never cancelled or deleted.
                  </p>
                </div>
              </div>
            )}

            {/* Delivery Audit Logs */}
            <div className="bg-white border border-[#E3D9F0] rounded-xl overflow-hidden shadow-luxury">
              <div className="flex items-center justify-between px-5 py-4 border-b border-[#E3D9F0]">
                <div>
                  <h2 className="font-display text-base font-semibold text-[#32105F]">
                    Email Delivery Audit Log
                  </h2>
                  <p className="text-xs text-[#6D637E]">
                    Tracks every order alert with idempotency lock (1 alert per order)
                  </p>
                </div>
                <button
                  type="button"
                  onClick={refreshNotificationLogs}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-[#D5C7E8] text-[#32105F] rounded-lg hover:border-[#32105F] cursor-pointer transition-colors"
                >
                  <RefreshCw className="w-3.5 h-3.5" /> Refresh
                </button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="bg-[#EEE7F8] text-xs text-[#4F4560] uppercase">
                    <tr>
                      <th className="px-4 py-3">Order</th>
                      <th className="px-4 py-3">Recipient</th>
                      <th className="px-4 py-3">Channel</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3">Details</th>
                      <th className="px-4 py-3">Updated</th>
                      <th className="px-4 py-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E3D9F0]">
                    {notificationLogs.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="px-4 py-8 text-center text-[#6D637E]">
                          No order notification logs recorded yet. Place a test order to populate this log.
                        </td>
                      </tr>
                    ) : (
                      notificationLogs.map((log) => (
                        <tr key={log.id} className="hover:bg-[#F8F6FC]">
                          <td className="px-4 py-3 font-mono text-xs text-[#32105F]">
                            {log.orderNumber}
                          </td>
                          <td className="px-4 py-3 text-xs text-[#4F4560]">{log.recipient}</td>
                          <td className="px-4 py-3 text-xs text-[#6D637E]">
                            {log.channel === 'cloud_function' ? 'Cloud Function' : 'Server API'}
                          </td>
                          <td className="px-4 py-3 text-xs font-semibold uppercase">
                            <span
                              className={
                                log.status === 'sent'
                                  ? 'text-[#32105F]'
                                  : log.status === 'failed'
                                  ? 'text-[#B91C1C]'
                                  : log.status === 'disabled'
                                  ? 'text-[#6D637E]'
                                  : 'text-[#92400E]'
                              }
                            >
                              {log.status}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-xs text-[#6D637E] max-w-xs truncate">
                            {log.status === 'sent' && log.providerId
                              ? `ID: ${log.providerId}`
                              : log.errorMessage || `Attempts: ${log.attempts}`}
                          </td>
                          <td className="px-4 py-3 text-xs text-[#6D637E] whitespace-nowrap">
                            {formatDateShort(log.updatedAt)}
                          </td>
                          <td className="px-4 py-3 text-right">
                            {emailStatus?.enabled && log.status === 'failed' && (
                              <button
                                type="button"
                                disabled={retryingOrderId === log.orderId}
                                onClick={() => handleRetryOrderEmail(log)}
                                className="text-xs font-medium text-[#32105F] underline disabled:opacity-45 cursor-pointer"
                              >
                                {retryingOrderId === log.orderId ? 'Retrying...' : 'Retry'}
                              </button>
                            )}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {tab === 'smart_notifications' && user && (
          <SmartNotificationHistoryPanel user={user} showToast={showToast} />
        )}

        {tab === 'settings' && (
          <form onSubmit={handleSaveSettings} className="max-w-xl bg-white border border-[#E3D9F0] rounded-xl p-6 space-y-4 text-sm shadow-luxury">
            <div>
              <label className="block text-xs font-medium text-[#4F4560] mb-1">Announcement Bar Copy</label>
              <input
                value={sAnnouncement}
                onChange={(e) => setSAnnouncement(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-[#F8F6FC] border border-[#D5C7E8] rounded-lg"
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#4F4560] mb-1">Free Delivery Above (₹)</label>
                <input
                  type="number"
                  value={sThreshold}
                  onChange={(e) => setSThreshold(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-[#F8F6FC] border border-[#D5C7E8] rounded-lg tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#4F4560] mb-1">Flat Delivery Fee (₹)</label>
                <input
                  type="number"
                  value={sFee}
                  onChange={(e) => setSFee(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-[#F8F6FC] border border-[#D5C7E8] rounded-lg tabular-nums"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#4F4560] mb-1">Support Phone</label>
              <input
                value={sPhone}
                onChange={(e) => setSPhone(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-[#F8F6FC] border border-[#D5C7E8] rounded-lg tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#4F4560] mb-1">Official Store Address</label>
              <textarea
                rows={2}
                value={sAddress}
                onChange={(e) => setSAddress(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-[#F8F6FC] border border-[#D5C7E8] rounded-lg"
              />
            </div>
            <button
              type="submit"
              className="px-5 py-2.5 bg-[#32105F] text-white text-xs font-medium rounded-lg hover:bg-[#7138B8] cursor-pointer transition-colors"
            >
              Save Store Settings
            </button>
          </form>
        )}
      </main>
    </div>
  );
}
