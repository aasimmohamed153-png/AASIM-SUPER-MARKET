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
        <p className="text-xs font-medium tracking-wider uppercase text-[#9E7E3E] mb-2">
          Official Store Contact
        </p>
        <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#063729]">
          Contact AASIM SUPER MARKET
        </h1>
        <p className="text-sm text-[#4B524F] mt-2 leading-relaxed max-w-2xl">
          Reach our store desk directly for order inquiries, product availability, or delivery coordination.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
        <div className="bg-white border border-[#E4DFD2] rounded-xl p-6 space-y-3">
          <div className="flex items-center gap-2 text-[#063729]">
            <MapPin className="w-5 h-5" strokeWidth={1.6} />
            <h2 className="font-display text-lg font-semibold">Store Address</h2>
          </div>
          <p className="text-sm text-[#353C39] leading-relaxed">{storeAddress}</p>
        </div>

        <div className="bg-white border border-[#E4DFD2] rounded-xl p-6 space-y-3">
          <div className="flex items-center gap-2 text-[#063729]">
            <Phone className="w-5 h-5" strokeWidth={1.6} />
            <h2 className="font-display text-lg font-semibold">Contact Desk</h2>
          </div>
          <p className="text-sm text-[#353C39]">
            Phone:{' '}
            <a href={phoneHref} className="font-medium text-[#063729] hover:underline tabular-nums">
              {settings.supportPhone}
            </a>
          </p>
          <p className="text-sm text-[#353C39] flex items-center gap-2">
            <Mail className="w-4 h-4 text-[#666E6A]" />
            <a href={`mailto:${settings.supportEmail}`} className="hover:text-[#063729] hover:underline">
              {settings.supportEmail}
            </a>
          </p>
        </div>
      </div>

      <div className="bg-[#F2EEE4] border border-[#E4DFD2] rounded-xl p-6 space-y-3">
        <div className="flex items-center gap-2 text-[#063729]">
          <Truck className="w-5 h-5" strokeWidth={1.6} />
          <h2 className="font-display text-lg font-semibold">Delivery Information</h2>
        </div>
        <p className="text-sm text-[#353C39] leading-relaxed">
          Orders are dispatched directly from our store at <strong>{storeAddress}</strong>.
          Free express delivery applies on orders above ₹{settings.freeDeliveryThreshold} (flat ₹{settings.deliveryFee} below ₹{settings.freeDeliveryThreshold}).
        </p>
        <p className="text-xs text-[#4B524F]">
          Customer delivery addresses are entered separately during checkout or saved in{' '}
          <Link to="/account" className="text-[#063729] underline">
            My Account
          </Link>
          .
        </p>
      </div>
    </div>
  );
}
