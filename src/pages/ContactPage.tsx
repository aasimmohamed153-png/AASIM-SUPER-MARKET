import { Mail, MapPin, Phone, Truck } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useStore } from '../context/StoreContext';
import { DEFAULT_SETTINGS } from '../data/catalog';

export function ContactPage() {
  const { settings } = useStore();
  const storeAddress = settings.storeAddress || DEFAULT_SETTINGS.storeAddress || '';
  const phoneHref = `tel:${settings.supportPhone.replace(/[^+\d]/g, '')}`;

  return (
    <div className="max-w-[960px] mx-auto px-4 sm:px-6 py-12">
      <div className="mb-10">
        <p className="text-xs font-semibold tracking-[0.14em] uppercase text-[#7138B8] mb-2">
          Official Store Contact
        </p>
        <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#1D0B38]">
          Contact AASIM SUPER MARKET
        </h1>
        <p className="text-sm text-[#4F4560] mt-2 leading-relaxed max-w-2xl">
          Reach our store desk directly for order inquiries, product availability, or delivery coordination.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
        <div className="bg-white border border-[#E3D9F0] rounded-2xl p-6 space-y-3 shadow-luxury">
          <div className="flex items-center gap-2 text-[#1D0B38]">
            <MapPin className="w-5 h-5 text-[#7138B8]" strokeWidth={1.6} />
            <h2 className="font-display text-lg font-semibold">Store Address</h2>
          </div>
          <p className="text-sm text-[#4F4560] leading-relaxed">{storeAddress}</p>
        </div>

        <div className="bg-white border border-[#E3D9F0] rounded-2xl p-6 space-y-3 shadow-luxury">
          <div className="flex items-center gap-2 text-[#1D0B38]">
            <Phone className="w-5 h-5 text-[#7138B8]" strokeWidth={1.6} />
            <h2 className="font-display text-lg font-semibold">Contact Desk</h2>
          </div>
          <p className="text-sm text-[#4F4560]">
            Phone:{' '}
            <a href={phoneHref} className="font-medium text-[#32105F] hover:underline tabular-nums">
              {settings.supportPhone}
            </a>
          </p>
          <p className="text-sm text-[#4F4560] flex items-center gap-2">
            <Mail className="w-4 h-4 text-[#7138B8]" />
            <a href={`mailto:${settings.supportEmail}`} className="hover:text-[#32105F] hover:underline">
              {settings.supportEmail}
            </a>
          </p>
        </div>
      </div>

      <div className="bg-[#EEE7F8] border border-[#E3D9F0] rounded-2xl p-6 space-y-3">
        <div className="flex items-center gap-2 text-[#1D0B38]">
          <Truck className="w-5 h-5 text-[#7138B8]" strokeWidth={1.6} />
          <h2 className="font-display text-lg font-semibold">Delivery Information</h2>
        </div>
        <p className="text-sm text-[#4F4560] leading-relaxed">
          Orders are dispatched directly from our store at <strong className="text-[#1D0B38]">{storeAddress}</strong>.
          Free express delivery applies on orders above ₹{settings.freeDeliveryThreshold} (flat ₹{settings.deliveryFee} below ₹{settings.freeDeliveryThreshold}).
        </p>
        <p className="text-xs text-[#6D637E]">
          Customer delivery addresses are entered separately during checkout or saved in{' '}
          <Link to="/account" className="text-[#32105F] font-medium underline">
            My Account
          </Link>
          .
        </p>
      </div>
    </div>
  );
}
