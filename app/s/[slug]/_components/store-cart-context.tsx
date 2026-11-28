"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import Link from "next/link";
import { Minus, Plus, ShoppingBag, Trash2, X } from "lucide-react";

import {
  readStoreCart,
  removeStoreCartItem,
  storeCartTotals,
  updateStoreCartQuantity,
  upsertStoreCartItem,
  writeStoreCart,
  type StoreCartItem,
} from "@/lib/dropshipper-storefront/theme";
import { mediaUrl } from "@/lib/mart-api/media-url";
import type { PublicStorefront } from "@/lib/mart-api/public-stores";

type StoreCartContextValue = {
  store: PublicStorefront;
  items: StoreCartItem[];
  itemCount: number;
  subtotal: number;
  hydrated: boolean;
  drawerOpen: boolean;
  openDrawer: () => void;
  closeDrawer: () => void;
  addItem: (
    item: Omit<StoreCartItem, "quantity"> & { quantity?: number },
    options?: { openDrawer?: boolean },
  ) => void;
  setQuantity: (productId: string, variantId: string | null, quantity: number) => void;
  removeItem: (productId: string, variantId: string | null) => void;
  clearCart: () => void;
};

const StoreCartContext = createContext<StoreCartContextValue | null>(null);

export function StoreCartProvider({
  store,
  children,
}: {
  store: PublicStorefront;
  children: ReactNode;
}) {
  const [items, setItems] = useState<StoreCartItem[]>([]);
  const [hydrated, setHydrated] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (!active) return;
      setItems(readStoreCart(store.slug));
      setHydrated(true);
    });
    return () => {
      active = false;
    };
  }, [store.slug]);

  const commit = useCallback(
    (updater: (prev: StoreCartItem[]) => StoreCartItem[]) => {
      setItems((prev) => {
        const next = updater(prev);
        writeStoreCart(store.slug, next);
        return next;
      });
    },
    [store.slug],
  );

  const addItem = useCallback(
    (
      item: Omit<StoreCartItem, "quantity"> & { quantity?: number },
      options?: { openDrawer?: boolean },
    ) => {
      commit((prev) => upsertStoreCartItem(prev, item));
      if (options?.openDrawer !== false) {
        setDrawerOpen(true);
      }
    },
    [commit],
  );

  const setQuantity = useCallback(
    (productId: string, variantId: string | null, quantity: number) => {
      commit((prev) => updateStoreCartQuantity(prev, productId, variantId, quantity));
    },
    [commit],
  );

  const removeItem = useCallback(
    (productId: string, variantId: string | null) => {
      commit((prev) => removeStoreCartItem(prev, productId, variantId));
    },
    [commit],
  );

  const clearCart = useCallback(() => {
    commit(() => []);
  }, [commit]);

  const { itemCount, subtotal } = useMemo(() => storeCartTotals(items), [items]);

  const value = useMemo<StoreCartContextValue>(
    () => ({
      store,
      items,
      itemCount,
      subtotal,
      hydrated,
      drawerOpen,
      openDrawer: () => setDrawerOpen(true),
      closeDrawer: () => setDrawerOpen(false),
      addItem,
      setQuantity,
      removeItem,
      clearCart,
    }),
    [
      store,
      items,
      itemCount,
      subtotal,
      hydrated,
      drawerOpen,
      addItem,
      setQuantity,
      removeItem,
      clearCart,
    ],
  );

  return (
    <StoreCartContext.Provider value={value}>
      {children}
      <StoreCartDrawer />
    </StoreCartContext.Provider>
  );
}

export function useStoreCart() {
  const ctx = useContext(StoreCartContext);
  if (!ctx) {
    throw new Error("useStoreCart must be used within StoreCartProvider");
  }
  return ctx;
}

function StoreCartDrawer() {
  const {
    store,
    items,
    itemCount,
    subtotal,
    drawerOpen,
    closeDrawer,
    setQuantity,
    removeItem,
  } = useStoreCart();

  if (!drawerOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/50 backdrop-blur-[2px]">
      <div
        className="fixed inset-0"
        onClick={closeDrawer}
        aria-hidden="true"
      />
      <aside
        role="dialog"
        aria-modal="true"
        aria-label="Shopping cart"
        className="relative z-10 flex h-full w-full max-w-md flex-col bg-white shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div className="flex items-center gap-2">
            <ShoppingBag className="h-5 w-5" style={{ color: "var(--ds-primary)" }} />
            <h2 className="text-base font-bold text-slate-900">
              Your Cart ({itemCount})
            </h2>
          </div>
          <button
            type="button"
            onClick={closeDrawer}
            aria-label="Close cart"
            className="rounded-lg p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4">
          {items.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center text-center">
              <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-slate-100 text-slate-400">
                <ShoppingBag className="h-6 w-6" />
              </div>
              <p className="text-sm font-semibold text-slate-800">Your cart is empty</p>
              <p className="mt-1 text-xs text-slate-500">
                Add products to proceed with Cash on Delivery checkout.
              </p>
            </div>
          ) : (
            <ul className="space-y-3">
              {items.map((item) => {
                const img = mediaUrl(item.imageSrc);
                return (
                  <li
                    key={`${item.productId}::${item.variantId ?? "base"}`}
                    className="flex gap-3 rounded-xl border border-slate-200 p-3"
                  >
                    <div className="h-16 w-16 shrink-0 overflow-hidden rounded-lg bg-slate-100">
                      {img ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={img}
                          alt={item.title}
                          className="h-full w-full object-cover"
                        />
                      ) : null}
                    </div>
                    <div className="min-w-0 flex-1">
                      <Link
                        href={`/s/${store.slug}/products/${item.slug}`}
                        onClick={closeDrawer}
                        className="line-clamp-2 text-sm font-semibold text-slate-900 hover:underline"
                      >
                        {item.title}
                      </Link>
                      {item.variantLabel && (
                        <p className="mt-0.5 text-xs text-slate-500">{item.variantLabel}</p>
                      )}
                      <div className="mt-2 flex items-center justify-between gap-2">
                        <span
                          className="text-sm font-bold"
                          style={{ color: "var(--ds-primary)" }}
                        >
                          ৳{(item.unitPrice * item.quantity).toLocaleString()}
                        </span>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() =>
                              setQuantity(item.productId, item.variantId, item.quantity - 1)
                            }
                            aria-label="Decrease quantity"
                            className="flex h-7 w-7 items-center justify-center rounded-md border border-slate-200 text-slate-700 hover:bg-slate-50"
                          >
                            <Minus className="h-3.5 w-3.5" />
                          </button>
                          <span className="w-7 text-center text-xs font-semibold text-slate-900">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setQuantity(item.productId, item.variantId, item.quantity + 1)
                            }
                            aria-label="Increase quantity"
                            className="flex h-7 w-7 items-center justify-center rounded-md border border-slate-200 text-slate-700 hover:bg-slate-50"
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => removeItem(item.productId, item.variantId)}
                            aria-label="Remove item"
                            className="ml-1 rounded-md p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {items.length > 0 && (
          <div className="border-t border-slate-200 bg-slate-50 px-5 py-4">
            <div className="mb-3 flex items-center justify-between text-sm">
              <span className="text-slate-600">Subtotal</span>
              <span className="text-lg font-extrabold text-slate-900">
                ৳{subtotal.toLocaleString()}
              </span>
            </div>
            <Link
              href={`/s/${store.slug}/checkout`}
              onClick={closeDrawer}
              className="flex w-full items-center justify-center rounded-xl px-4 py-3 text-sm font-bold shadow-sm transition hover:opacity-95"
              style={{
                backgroundColor: "var(--ds-btn)",
                color: "var(--ds-btn-text)",
              }}
            >
              Proceed to Checkout (COD)
            </Link>
          </div>
        )}
      </aside>
    </div>
  );
}
