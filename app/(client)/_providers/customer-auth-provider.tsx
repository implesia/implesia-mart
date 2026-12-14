"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type Context,
  type ReactNode,
} from "react";

import { writeLocaleCookies } from "@/lib/i18n/locale";
import { syncSavedLanguage } from "@/lib/i18n/preferences";
import {
  clearGuestCartToken,
  mergeGuestCart,
  readGuestCartToken,
  setCustomerCartAuthenticated,
} from "@/lib/mart-api/cart";
import {
  changeCustomerPassword,
  deleteCustomerAvatar,
  getCustomerSession,
  loginCustomer,
  logoutCustomer,
  registerCustomer,
  updateCustomerProfile,
  uploadCustomerAvatar,
  type CustomerProfile,
  type CustomerProfileUpdateInput,
  type CustomerRegisterInput,
} from "@/lib/mart-api/customer";

import {
  getDropshipperMe,
  type DropshipperStatus,
} from "@/lib/mart-api/dropshipper";

export type CustomerAuthContextValue = {
  customer: CustomerProfile | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  dropshipperStatus: DropshipperStatus | null;
  cartSyncVersion: number;
  login: (identifier: string, password: string) => Promise<CustomerProfile>;
  register: (input: CustomerRegisterInput) => Promise<CustomerProfile>;
  logout: () => Promise<void>;
  updateProfile: (input: CustomerProfileUpdateInput) => Promise<CustomerProfile>;
  uploadAvatar: (file: File) => Promise<CustomerProfile>;
  deleteAvatar: () => Promise<CustomerProfile>;
  changePassword: (currentPassword: string, newPassword: string) => Promise<{ message: string }>;
  refreshSession: () => Promise<void>;
};

const CUSTOMER_AUTH_CONTEXT_KEY = Symbol.for("implesia.CustomerAuthContext");
type GlobalWithCustomerAuthContext = typeof globalThis & {
  [CUSTOMER_AUTH_CONTEXT_KEY]?: Context<CustomerAuthContextValue | null>;
};
const globalStore = globalThis as GlobalWithCustomerAuthContext;
const CustomerAuthContext =
  globalStore[CUSTOMER_AUTH_CONTEXT_KEY] ??
  (globalStore[CUSTOMER_AUTH_CONTEXT_KEY] =
    createContext<CustomerAuthContextValue | null>(null));

export function useOptionalCustomerAuth(): CustomerAuthContextValue | null {
  return useContext(CustomerAuthContext);
}

export function useCustomerAuth(): CustomerAuthContextValue {
  const context = useContext(CustomerAuthContext);
  if (!context) {
    throw new Error("useCustomerAuth must be used within a CustomerAuthProvider");
  }
  return context;
}

async function mergeGuestCartIfPresent(): Promise<void> {
  const guestToken = readGuestCartToken()?.trim() ?? "";
  if (!guestToken) return;
  if (guestToken.length < 20) {
    clearGuestCartToken();
    return;
  }
  try {
    await mergeGuestCart(guestToken);
    clearGuestCartToken();
  } catch {
    /* A transient merge error must not block customer sign-in or registration. */
  }
}

export function CustomerAuthProvider({ children }: { children: ReactNode }) {
  const [customer, setCustomer] = useState<CustomerProfile | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [dropshipperStatus, setDropshipperStatus] = useState<DropshipperStatus | null>(null);
  const [cartSyncVersion, setCartSyncVersion] = useState(0);

  const refreshDropshipperStatus = useCallback(async () => {
    try {
      const res = await getDropshipperMe();
      setDropshipperStatus(res.profile?.status ?? null);
    } catch {
      setDropshipperStatus(null);
    }
  }, []);

  // Lazily check dropshipper status and re-check on window focus so approval reflects immediately.
  useEffect(() => {
    if (!customer?.id) return;
    let cancelled = false;
    void getDropshipperMe()
      .then((res) => {
        if (!cancelled) setDropshipperStatus(res.profile?.status ?? null);
      })
      .catch(() => {
        if (!cancelled) setDropshipperStatus(null);
      });

    const handleRevalidate = () => {
      if (typeof document !== "undefined" && document.visibilityState === "hidden") return;
      void refreshDropshipperStatus();
    };
    window.addEventListener("focus", handleRevalidate);
    document.addEventListener("visibilitychange", handleRevalidate);
    return () => {
      cancelled = true;
      window.removeEventListener("focus", handleRevalidate);
      document.removeEventListener("visibilitychange", handleRevalidate);
    };
  }, [customer?.id, refreshDropshipperStatus]);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const session = await getCustomerSession();
        if (cancelled) return;
        if (session.authenticated && session.customer) {
          setCustomerCartAuthenticated(true);
          await mergeGuestCartIfPresent();
          if (cancelled) return;
          setCustomer(session.customer);
        } else {
          setCustomerCartAuthenticated(false);
          setCustomer(null);
        }
      } catch {
        if (cancelled) return;
        setCustomerCartAuthenticated(false);
        setCustomer(null);
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const refreshSession = useCallback(async () => {
    try {
      const session = await getCustomerSession();
      if (session.authenticated && session.customer) {
        setCustomerCartAuthenticated(true);
        setCustomer(session.customer);
        void refreshDropshipperStatus();
      } else {
        setCustomerCartAuthenticated(false);
        setCustomer(null);
        setDropshipperStatus(null);
      }
    } catch {
      setCustomerCartAuthenticated(false);
      setCustomer(null);
      setDropshipperStatus(null);
    } finally {
      setIsLoading(false);
    }
  }, [refreshDropshipperStatus]);

  const login = useCallback(
    async (identifier: string, password: string) => {
      const profile = await loginCustomer(identifier, password);
      const saved = await syncSavedLanguage("portal");
      if (saved) writeLocaleCookies("portal", saved);
      setCustomerCartAuthenticated(true);
      await mergeGuestCartIfPresent();
      setCustomer(profile);
      setCartSyncVersion((version) => version + 1);
      return profile;
    },
    [],
  );

  const register = useCallback(
    async (input: CustomerRegisterInput) => {
      const profile = await registerCustomer(input);
      const saved = await syncSavedLanguage("portal");
      if (saved) writeLocaleCookies("portal", saved);
      setCustomerCartAuthenticated(true);
      await mergeGuestCartIfPresent();
      setCustomer(profile);
      setCartSyncVersion((version) => version + 1);
      return profile;
    },
    [],
  );

  const logout = useCallback(async () => {
    try {
      await logoutCustomer();
    } finally {
      setCustomerCartAuthenticated(false);
      setCustomer(null);
      setCartSyncVersion((version) => version + 1);
    }
  }, []);

  const updateProfile = useCallback(
    async (input: CustomerProfileUpdateInput) => {
      const updated = await updateCustomerProfile(input);
      setCustomer(updated);
      return updated;
    },
    [],
  );

  const uploadAvatar = useCallback(async (file: File) => {
    const updated = await uploadCustomerAvatar(file);
    setCustomer(updated);
    return updated;
  }, []);

  const deleteAvatar = useCallback(async () => {
    const updated = await deleteCustomerAvatar();
    setCustomer(updated);
    return updated;
  }, []);

  const changePassword = useCallback(
    async (currentPassword: string, newPassword: string) => {
      return changeCustomerPassword(currentPassword, newPassword);
    },
    [],
  );

  const value = useMemo<CustomerAuthContextValue>(
    () => ({
      customer,
      isAuthenticated: Boolean(customer),
      isLoading,
      dropshipperStatus: customer ? dropshipperStatus : null,
      cartSyncVersion,
      login,
      register,
      logout,
      updateProfile,
      uploadAvatar,
      deleteAvatar,
      changePassword,
      refreshSession,
    }),
    [
      customer,
      isLoading,
      dropshipperStatus,
      cartSyncVersion,
      login,
      register,
      logout,
      updateProfile,
      uploadAvatar,
      deleteAvatar,
      changePassword,
      refreshSession,
    ],
  );

  return (
    <CustomerAuthContext.Provider value={value}>
      {children}
    </CustomerAuthContext.Provider>
  );
}
