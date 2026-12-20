import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import {
  BarChart3,
  Database,
  Download,
  Package,
  Plus,
  Settings,
  ShoppingBag,
  Trash2,
  Users,
  ArrowLeft,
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
import { useStore } from '../context/StoreContext';
import { MEDIA } from '../data/catalog';
import { ADMIN_EMAIL, OperationType, db, handleFirestoreError } from '../lib/firebase';
import { downloadCSV, formatDateShort, formatINR, sanitizeId } from '../lib/format';
import { Order, OrderStatus, Product } from '../types/store';

type AdminTab = 'overview' | 'orders' | 'inventory' | 'customers' | 'settings';

export function AdminDashboardPage() {
  const {
    user,
    authReady,
    isAdmin,
    signInWithGoogle,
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

  // Store settings form
  const [sAnnouncement, setSAnnouncement] = useState(settings.announcement);
  const [sThreshold, setSThreshold] = useState(String(settings.freeDeliveryThreshold));
  const [sFee, setSFee] = useState(String(settings.deliveryFee));
  const [sPhone, setSPhone] = useState(settings.supportPhone);

  useEffect(() => {
    setSAnnouncement(settings.announcement);
    setSThreshold(String(settings.freeDeliveryThreshold));
    setSFee(String(settings.deliveryFee));
    setSPhone(settings.supportPhone);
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
  }, [isAdmin]);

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

  const handleSeed = async () => {
    setSeeding(true);
    try {
      const count = await seedFirestoreCatalog();
      showToast(`Seeded ${count} documents into Firestore`);
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Seed failed');
    } finally {
      setSeeding(false);
    }
  };

  const handleUpdateOrderStatus = async (order: Order, nextStatus: OrderStatus) => {
    try {
      await updateDoc(doc(db, 'orders', order.id), {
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
        createdAt: order.createdAt || serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setOrders((prev) =>
        prev.map((o) =>
          o.id === order.id
            ? { ...o, status: nextStatus, paymentStatus: nextStatus === 'delivered' ? 'paid' : o.paymentStatus }
            : o
        )
      );
      showToast(`Order ${order.orderNumber} updated to ${nextStatus}`);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `orders/${order.id}`);
    }
  };

  const handleCreateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    const id = sanitizeId(pName);
    if (!id) return;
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
        price: Number(pPrice) || 0,
        mrp: Math.max(Number(pPrice) || 0, Number(pMrp) || 0),
        gstRate: Number(pGst) || 0,
        stock: Number(pStock) || 0,
        unit: pUnit.trim().slice(0, 40),
        origin: 'Tamil Nadu',
        imageUrl: MEDIA.pantry,
        rating: 4.8,
        featured: false,
        bestseller: false,
        specialOffer: false,
        updatedAt: serverTimestamp(),
      });
      setPName('');
      setPNameTa('');
      await refreshCatalog();
      showToast('Product saved to Firestore');
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `products/${id}`);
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
        updatedAt: serverTimestamp(),
      });
      await refreshCatalog();
      showToast(`Stock updated for ${p.name}`);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `products/${p.id}`);
    }
  };

  const handleDeleteProduct = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'products', id));
      await refreshCatalog();
      showToast('Product removed');
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `products/${id}`);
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
        updatedAt: serverTimestamp(),
      });
      await refreshCatalog();
      showToast('Store settings updated');
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'settings/store');
    }
  };

  if (!authReady) {
    return <div className="p-10 text-sm text-[#4B524F]">Checking admin credentials...</div>;
  }

  if (!user || !isAdmin) {
    return (
      <div className="min-h-screen bg-[#FAF8F3] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-[#E4DFD2] rounded-2xl p-8 text-center space-y-5">
          <BrandMark className="w-9 h-9 mx-auto" />
          <h1 className="font-display text-2xl font-semibold text-[#063729]">Admin Console</h1>
          <p className="text-sm text-[#4B524F] leading-relaxed">
            Restricted to verified store administrator accounts ({ADMIN_EMAIL}).
          </p>
          {user && !isAdmin && (
            <p className="text-xs text-[#B91C1C] bg-[#FEF2F2] p-3 rounded-lg">
              Signed in as {user.email}. This account does not have admin privileges.
            </p>
          )}
          <div className="flex flex-col gap-2">
            <button
              type="button"
              onClick={signInWithGoogle}
              className="w-full py-2.5 bg-[#063729] text-white text-sm font-medium rounded-lg hover:bg-[#0B4F3B] cursor-pointer"
            >
              Sign In as Administrator
            </button>
            <Link to="/" className="text-xs text-[#4B524F] hover:text-[#063729] py-2">
              Return to Storefront
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-[#FAF8F3]">
      {/* Sidebar */}
      <aside className="w-full lg:w-64 bg-[#063729] text-[#FAF8F3] p-5 flex flex-col justify-between shrink-0">
        <div>
          <div className="flex items-center gap-2.5 pb-6 border-b border-white/10">
            <BrandMark className="w-7 h-7" />
            <div>
              <p className="font-display text-sm font-semibold leading-tight">AASIM ADMIN</p>
              <p className="text-[11px] text-[#C6A25E]">Operations Suite</p>
            </div>
          </div>

          <nav className="mt-6 space-y-1 text-sm">
            {(
              [
                { id: 'overview', label: 'Overview', icon: BarChart3 },
                { id: 'orders', label: 'Orders', icon: ShoppingBag },
                { id: 'inventory', label: 'Inventory', icon: Package },
                { id: 'customers', label: 'Customers', icon: Users },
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
                      ? 'bg-[#0E5B44] text-white font-medium'
                      : 'text-[#D6D2C6] hover:bg-white/5 hover:text-white'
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
            className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium bg-[#C6A25E] text-[#06241B] rounded-lg hover:bg-[#D4B374] cursor-pointer disabled:opacity-50"
          >
            <Database className="w-3.5 h-3.5" />
            {seeding ? 'Seeding...' : 'Seed Store Catalog'}
          </button>
          <Link
            to="/"
            className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs text-[#DFD7C4] hover:text-white"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Back to Store
          </Link>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 p-6 lg:p-10 space-y-8 overflow-x-hidden">
        <header className="flex flex-wrap items-center justify-between gap-4 pb-6 border-b border-[#E4DFD2]">
          <div>
            <p className="text-xs text-[#666E6A]">
              Admin / {tab.charAt(0).toUpperCase() + tab.slice(1)} · Catalog Source:{' '}
              {catalogSource === 'firestore' ? 'Live Firestore' : 'Initial Preset (Click Seed to sync)'}
            </p>
            <h1 className="font-display text-2xl font-semibold text-[#063729] mt-0.5">
              {tab === 'overview' && 'Sales & Operations Overview'}
              {tab === 'orders' && 'Order Fulfillment Queue'}
              {tab === 'inventory' && 'Catalog & Stock Inventory'}
              {tab === 'customers' && 'Registered Customers'}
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
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-white border border-[#D8D1C2] rounded-lg hover:border-[#063729] cursor-pointer"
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
                <div key={stat.label} className="bg-white border border-[#E4DFD2] rounded-xl p-5">
                  <p className="text-xs text-[#666E6A] mb-1">{stat.label}</p>
                  <p className="font-display text-2xl font-semibold text-[#063729] tabular-nums">
                    {stat.val}
                  </p>
                </div>
              ))}
            </div>

            <div className="bg-white border border-[#E4DFD2] rounded-xl p-6">
              <h2 className="font-display text-base font-semibold text-[#063729] mb-4">
                Daily Revenue (Live Firestore Orders)
              </h2>
              {revenueChartData.length === 0 ? (
                <p className="text-sm text-[#666E6A] py-12 text-center">
                  No orders recorded yet. Once customers check out, live daily sales bars will render here.
                </p>
              ) : (
                <div className="h-72">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={revenueChartData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E4DFD2" />
                      <XAxis dataKey="date" tick={{ fontSize: 12 }} />
                      <YAxis tick={{ fontSize: 12 }} />
                      <Tooltip formatter={(val: unknown) => formatINR(Number(val))} />
                      <Bar dataKey="revenue" fill="#063729" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>
          </div>
        )}

        {tab === 'orders' && (
          <div className="bg-white border border-[#E4DFD2] rounded-xl overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-[#F2EEE4] text-xs text-[#4B524F] uppercase">
                <tr>
                  <th className="px-4 py-3">Order</th>
                  <th className="px-4 py-3">Customer</th>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3 text-right">Total</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0ECE2]">
                {loadingOrders ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center text-[#666E6A]">
                      Loading orders...
                    </td>
                  </tr>
                ) : orders.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center text-[#666E6A]">
                      No orders placed yet.
                    </td>
                  </tr>
                ) : (
                  orders.map((o) => (
                    <tr key={o.id} className="hover:bg-[#FAF8F3]">
                      <td className="px-4 py-3 font-mono text-xs text-[#063729]">{o.orderNumber}</td>
                      <td className="px-4 py-3">
                        <p className="font-medium text-[#161918]">{o.customerName}</p>
                        <p className="text-xs text-[#666E6A]">{o.city} · {o.pincode}</p>
                      </td>
                      <td className="px-4 py-3 text-xs text-[#666E6A]">{formatDateShort(o.createdAt)}</td>
                      <td className="px-4 py-3 text-right font-semibold tabular-nums">{formatINR(o.grandTotal)}</td>
                      <td className="px-4 py-3">
                        <select
                          value={o.status}
                          onChange={(e) => handleUpdateOrderStatus(o, e.target.value as OrderStatus)}
                          className="text-xs border border-[#D8D1C2] rounded-md px-2 py-1 bg-white"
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
            <form onSubmit={handleCreateProduct} className="bg-white border border-[#E4DFD2] rounded-xl p-6 space-y-4">
              <div className="flex items-center gap-2 text-[#063729]">
                <Plus className="w-4 h-4" />
                <h2 className="font-display text-base font-semibold">Add New Product</h2>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm">
                <input
                  required
                  value={pName}
                  onChange={(e) => setPName(e.target.value)}
                  placeholder="Product Name (EN)"
                  className="px-3 py-2 bg-[#FAF8F3] border border-[#D8D1C2] rounded-lg"
                />
                <input
                  value={pNameTa}
                  onChange={(e) => setPNameTa(e.target.value)}
                  placeholder="Tamil Name (optional)"
                  className="px-3 py-2 bg-[#FAF8F3] border border-[#D8D1C2] rounded-lg"
                />
                <select
                  value={pCat}
                  onChange={(e) => setPCat(e.target.value)}
                  className="px-3 py-2 bg-[#FAF8F3] border border-[#D8D1C2] rounded-lg"
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
                <input
                  value={pBrand}
                  onChange={(e) => setPBrand(e.target.value)}
                  placeholder="Brand"
                  className="px-3 py-2 bg-[#FAF8F3] border border-[#D8D1C2] rounded-lg"
                />
                <input
                  value={pUnit}
                  onChange={(e) => setPUnit(e.target.value)}
                  placeholder="Unit (e.g., 500 g)"
                  className="px-3 py-2 bg-[#FAF8F3] border border-[#D8D1C2] rounded-lg"
                />
                <div className="grid grid-cols-4 gap-2">
                  <input type="number" value={pPrice} onChange={(e) => setPPrice(e.target.value)} placeholder="₹" className="px-2 py-2 bg-[#FAF8F3] border border-[#D8D1C2] rounded-lg tabular-nums" />
                  <input type="number" value={pMrp} onChange={(e) => setPMrp(e.target.value)} placeholder="MRP" className="px-2 py-2 bg-[#FAF8F3] border border-[#D8D1C2] rounded-lg tabular-nums" />
                  <input type="number" value={pGst} onChange={(e) => setPGst(e.target.value)} placeholder="GST%" className="px-2 py-2 bg-[#FAF8F3] border border-[#D8D1C2] rounded-lg tabular-nums" />
                  <input type="number" value={pStock} onChange={(e) => setPStock(e.target.value)} placeholder="Qty" className="px-2 py-2 bg-[#FAF8F3] border border-[#D8D1C2] rounded-lg tabular-nums" />
                </div>
              </div>
              <button
                type="submit"
                className="px-5 py-2 bg-[#063729] text-white text-xs font-medium rounded-lg hover:bg-[#0B4F3B] cursor-pointer"
              >
                Save Product to Firestore
              </button>
            </form>

            <div className="bg-white border border-[#E4DFD2] rounded-xl overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-[#F2EEE4] text-xs text-[#4B524F] uppercase">
                  <tr>
                    <th className="px-4 py-3">SKU</th>
                    <th className="px-4 py-3">Product</th>
                    <th className="px-4 py-3 text-right">Price</th>
                    <th className="px-4 py-3 text-right">Stock</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F0ECE2]">
                  {products.map((p) => (
                    <tr key={p.id} className="hover:bg-[#FAF8F3]">
                      <td className="px-4 py-3 font-mono text-xs text-[#666E6A]">{p.sku}</td>
                      <td className="px-4 py-3">
                        <p className="font-medium text-[#161918]">{p.name}</p>
                        <p className="text-xs text-[#666E6A]">{p.brand} · {p.unit}</p>
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums">{formatINR(p.price)}</td>
                      <td className="px-4 py-3 text-right tabular-nums">
                        <span className={p.stock <= 10 ? 'text-[#B91C1C] font-semibold' : ''}>
                          {p.stock}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right space-x-2 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => handleAdjustStock(p, p.stock + 10)}
                          className="text-xs text-[#063729] underline cursor-pointer"
                        >
                          +10 Stock
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteProduct(p.id)}
                          aria-label={`Delete ${p.name}`}
                          className="text-[#7E8581] hover:text-[#B91C1C] cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4 inline" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {tab === 'customers' && (
          <div className="bg-white border border-[#E4DFD2] rounded-xl overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-[#F2EEE4] text-xs text-[#4B524F] uppercase">
                <tr>
                  <th className="px-4 py-3">Name</th>
                  <th className="px-4 py-3">Email</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0ECE2]">
                {customers.length === 0 ? (
                  <tr>
                    <td colSpan={2} className="px-4 py-8 text-center text-[#666E6A]">
                      No registered customer profiles yet.
                    </td>
                  </tr>
                ) : (
                  customers.map((c) => (
                    <tr key={c.id}>
                      <td className="px-4 py-3 font-medium text-[#161918]">{c.name}</td>
                      <td className="px-4 py-3 text-[#4B524F]">{c.email}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}

        {tab === 'settings' && (
          <form onSubmit={handleSaveSettings} className="max-w-xl bg-white border border-[#E4DFD2] rounded-xl p-6 space-y-4 text-sm">
            <div>
              <label className="block text-xs font-medium text-[#4B524F] mb-1">Announcement Bar Copy</label>
              <input
                value={sAnnouncement}
                onChange={(e) => setSAnnouncement(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-[#FAF8F3] border border-[#D8D1C2] rounded-lg"
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#4B524F] mb-1">Free Delivery Above (₹)</label>
                <input
                  type="number"
                  value={sThreshold}
                  onChange={(e) => setSThreshold(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-[#FAF8F3] border border-[#D8D1C2] rounded-lg tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#4B524F] mb-1">Flat Delivery Fee (₹)</label>
                <input
                  type="number"
                  value={sFee}
                  onChange={(e) => setSFee(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-[#FAF8F3] border border-[#D8D1C2] rounded-lg tabular-nums"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#4B524F] mb-1">Support Phone</label>
              <input
                value={sPhone}
                onChange={(e) => setSPhone(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-[#FAF8F3] border border-[#D8D1C2] rounded-lg tabular-nums"
              />
            </div>
            <button
              type="submit"
              className="px-5 py-2.5 bg-[#063729] text-white text-xs font-medium rounded-lg hover:bg-[#0B4F3B] cursor-pointer"
            >
              Save Store Settings
            </button>
          </form>
        )}
      </main>
    </div>
  );
}
