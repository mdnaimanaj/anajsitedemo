import { Link } from 'react-router-dom';
import { Minus, Plus, ShoppingBag, Trash2, X, ArrowRight } from 'lucide-react';
import { useCart } from '../context/CartContext.tsx';
import { SafeImage } from './SafeImage.tsx';

export function CartDrawer() {
  const {
    groceryCart,
    wholesaleCart,
    activeDrawer,
    closeDrawer,
    updateQuantity,
    removeItem,
    clearCart,
  } = useCart();

  if (!activeDrawer) return null;

  const isGrocery = activeDrawer === 'grocery';
  const items = isGrocery ? groceryCart : wholesaleCart;
  const totalQty = items.reduce((sum, i) => sum + i.quantity, 0);
  const checkoutPath = isGrocery ? '/grocery/checkout' : '/wholesale/checkout';
  const shopPath = isGrocery ? '/grocery' : '/wholesale';
  const accentBtn = isGrocery
    ? 'bg-[#20674F] hover:bg-[#174D3B]'
    : 'bg-[#C25B36] hover:bg-[#A04626]';

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#14221C]/50 backdrop-blur-xs transition-opacity"
      role="dialog"
      aria-modal="true"
      aria-label={isGrocery ? 'গ্রোসারি শপিং কার্ট' : 'হোলসেল শপিং কার্ট'}
    >
      <div className="absolute inset-0" onClick={closeDrawer} />

      <aside className="relative z-10 w-full max-w-md bg-white h-full flex flex-col border-l border-[#DFD8CC] shadow-2xl">
        <div className="flex items-center justify-between px-6 py-5 border-b border-[#DFD8CC] bg-[#F4EFE7]/60">
          <div>
            <h2 className="text-lg font-bold text-[#14221C]">
              {isGrocery ? 'গ্রোসারি কার্ট' : 'হোলসেল কার্ট'}
            </h2>
            <p className="text-xs text-[#4C5E56] mt-0.5 tabular-nums">
              {items.length} ধরনের পণ্য · মোট {totalQty} টি ইউনিট
            </p>
          </div>
          <button
            type="button"
            onClick={closeDrawer}
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-[#4C5E56] hover:text-[#14221C] hover:bg-white transition-colors"
            aria-label="কার্ট বন্ধ করুন"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-4">
          {items.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-12">
              <ShoppingBag className="w-12 h-12 text-[#20674F]/40 mb-3" aria-hidden="true" />
              <p className="text-base font-bold text-[#14221C]">
                {isGrocery ? 'আপনার গ্রোসারি কার্ট খালি' : 'আপনার হোলসেল কার্ট খালি'}
              </p>
              <p className="text-sm text-[#4C5E56] mt-1 max-w-xs">
                পণ্য ক্যাটালগ থেকে প্রয়োজনীয় পণ্য কার্টে যোগ করে অর্ডার করুন।
              </p>
              <Link
                to={shopPath}
                onClick={closeDrawer}
                className={`mt-6 inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold text-white transition-colors whitespace-nowrap shrink-0 ${accentBtn}`}
              >
                কেনাকাটা চালিয়ে যান
              </Link>
            </div>
          ) : (
            <ul className="divide-y divide-[#EFE9DF]">
              {items.map((item) => (
                <li key={item.productId} className="py-4 flex gap-4">
                  <div className="w-20 h-20 rounded-xl overflow-hidden border border-[#DFD8CC] shrink-0 bg-[#F4EFE7]">
                    <SafeImage
                      src={item.image}
                      alt={item.name}
                      fallbackLabel={item.name}
                      accent={activeDrawer}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h3 className="text-sm font-bold text-[#14221C] truncate">
                          {item.name}
                        </h3>
                        <p className="text-xs text-[#4C5E56] mt-0.5">
                          {item.brand ? `${item.brand} · ` : ''}
                          একক: {item.unit}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeItem(activeDrawer, item.productId)}
                        className="p-1.5 text-[#7E8C85] hover:text-red-700 transition-colors shrink-0"
                        aria-label={`${item.name} সরান`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="mt-3 flex items-center justify-between">
                      <div className="inline-flex items-center border border-[#DFD8CC] rounded-xl bg-[#F4EFE7]">
                        <button
                          type="button"
                          onClick={() =>
                            updateQuantity(activeDrawer, item.productId, item.quantity - 1)
                          }
                          className="w-9 h-9 flex items-center justify-center text-[#14221C] hover:bg-[#E1EFE6] rounded-l-xl transition-colors"
                          aria-label="পরিমাণ কমান"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="w-10 text-center text-sm font-semibold tabular-nums text-[#14221C]">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            updateQuantity(activeDrawer, item.productId, item.quantity + 1)
                          }
                          className="w-9 h-9 flex items-center justify-center text-[#14221C] hover:bg-[#E1EFE6] rounded-r-xl transition-colors"
                          aria-label="পরিমাণ বাড়ান"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <span className="text-xs font-medium text-[#4C5E56]">দর আলোচনাসাপেক্ষ</span>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {items.length > 0 && (
          <div className="border-t border-[#DFD8CC] p-6 bg-[#F4EFE7]/70 space-y-3">
            <p className="text-xs text-[#4C5E56] leading-relaxed">
              আমাদের ক্যাটালগে মূল্য প্রদর্শিত হয় না। অর্ডার পাঠানোর পর সংশ্লিষ্ট{' '}
              {isGrocery ? 'গ্রোসারি' : 'হোলসেল'} ম্যানেজার হোয়াটসঅ্যাপে আপনার সাথে যোগাযোগ করে চূড়ান্ত মূল্য নিশ্চিত করবেন।
            </p>
            <div className="flex flex-col gap-2.5">
              <Link
                to={checkoutPath}
                onClick={closeDrawer}
                className={`w-full inline-flex items-center justify-center gap-2 py-3 px-4 rounded-xl text-sm font-semibold text-white transition-colors whitespace-nowrap ${accentBtn}`}
              >
                অর্ডার সম্পন্ন করতে এগিয়ে যান
                <ArrowRight className="w-4 h-4" />
              </Link>
              <div className="flex items-center justify-between gap-3 pt-1">
                <Link
                  to={shopPath}
                  onClick={closeDrawer}
                  className="text-xs font-semibold text-[#14221C] hover:underline whitespace-nowrap"
                >
                  কেনাকাটা চালিয়ে যান
                </Link>
                <button
                  type="button"
                  onClick={() => clearCart(activeDrawer)}
                  className="text-xs font-semibold text-red-700 hover:underline whitespace-nowrap"
                >
                  কার্ট খালি করুন
                </button>
              </div>
            </div>
          </div>
        )}
      </aside>
    </div>
  );
}
