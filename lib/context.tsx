"use client";

import { createContext, useCallback, useContext, useState, useEffect, useReducer, useRef } from "react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { maxPurchasable } from "./stock";

type SessionUser = Pick<import("@prisma/client").User, "id" | "email" | "name" | "username" | "is_admin" | "is_verified"> & {
  role?: "user" | "admin";
  created_at?: string;
  avatar?: string;
  googleAvatar?: string | null;
};
type AddressFields = Pick<import("@prisma/client").Address, "title" | "address" | "plate" | "unit" | "postalCode" | "lat" | "lng">;
export type SavedAddress = AddressFields & { id: number; mapUrl?: string };
type AuthState = {
  currentUser: SessionUser | null;
  addresses: SavedAddress[];
  loading: boolean;
  error: string | null;
  login: (user: SessionUser, token: string) => Promise<void>;
  loginWithGoogle: (user: SessionUser, token: string) => void;
  logout: (redirectTo?: string) => void;
  updateUser: (fields: { username: string }) => Promise<{ user: SessionUser }>;
  setUserAvatar: (fields: Pick<SessionUser, "avatar" | "googleAvatar">) => void;
  addAddress: (fields: AddressFields) => Promise<SavedAddress>;
  updateAddress: (fields: SavedAddress) => Promise<SavedAddress>;
  deleteAddress: (id: number) => Promise<void>;
};

const AuthContext = createContext<AuthState | undefined>(undefined);

// ادعاهای توکن را بدون بررسی امضا می‌خواند؛ فقط برای تصمیم‌گیری دربارهٔ زمان تمدید (اعتبار واقعی را همیشه سرور می‌سنجد)
const readClaims = (token: string) => {
  try {
    return JSON.parse(atob(token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")));
  } catch {
    return null;
  }
};

export function AuthProvider({ children }: React.PropsWithChildren) {
  const [currentUser, setCurrentUser] = useState<SessionUser | null>(null);
  const [addresses, setAddresses] = useState<SavedAddress[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();
  const renewal = useRef({ busy: false, nextCheck: 0 }); // بین اجراهای دوبارهٔ افکت زیر (هر بار که currentUser عوض شود) باقی می‌ماند

  useEffect(() => {
    const token = localStorage.getItem("token");
    const storedUser = localStorage.getItem("user");

    if (storedUser) {
      setCurrentUser(JSON.parse(storedUser));
    }

    const fetchUserData = async () => {
      if (token) {
        try {
          const [userRes, addressesRes] = await Promise.all([
            fetch("/api/user", {
              headers: { Authorization: `Bearer ${token}` },
            }).then(async (res) => ({ ...await res.json(), unauthorized: res.status === 401 })),
            fetch("/api/user/addresses", {
              headers: { Authorization: `Bearer ${token}` },
            }).then((res) => res.json()),
          ]);

          if (localStorage.getItem("token") !== token) return;
          if (userRes.unauthorized) {
            // ❌ ریدایرکت نکن، فقط وضعیت رو ریست کن
            setCurrentUser(null);
            setAddresses([]);
            localStorage.removeItem("token");
            localStorage.removeItem("user");
            localStorage.removeItem("cartItems");
            localStorage.removeItem("favorites");
            window.dispatchEvent(new Event("auth:logout"));
            toast.error(userRes.error || "لطفاً دوباره وارد شوید.", { id: "session-ended" });
            return;
          } else if (userRes.user) {
            setCurrentUser(userRes.user);
            localStorage.setItem("user", JSON.stringify(userRes.user));
          }

          if (addressesRes.addresses) {
            setAddresses(addressesRes.addresses);
          }
        } catch (err) {
          console.error("⚠️ خطا در بارگذاری اطلاعات کاربر:", err);
          setCurrentUser(null);
          setAddresses([]);
        } finally {
          setLoading(false);
        }
      } else {
        setCurrentUser(null);
        setAddresses([]);
        setLoading(false);
      }
    };

    fetchUserData();
  }, []);

  // تمدید نشست: وقتی کاربر فعال است و بیش از نیمی از عمر توکن گذشته، توکن تازه می‌گیرد؛ پس کسی که کار می‌کند وسط کار به صفحهٔ ورود
  // پرت نمی‌شود. کسی که بیشتر از عمر توکن بی‌فعالیت بوده (lib/session.ts) همچنان باید دوباره وارد شود
  useEffect(() => {
    if (!currentUser) return;
    const state = renewal.current;

    const renew = async () => {
      const now = Date.now();
      if (state.busy || now < state.nextCheck) return;
      state.nextCheck = now + 60 * 1000; // حداکثر یک بررسی در دقیقه

      const token = localStorage.getItem("token");
      const claims = token && readClaims(token);
      if (!claims?.exp || !claims?.iat) return;
      const left = claims.exp * 1000 - now;
      if (left <= 0 || left > ((claims.exp - claims.iat) * 1000) / 2) return;

      state.busy = true;
      try {
        const res = await fetch("/api/auth/refresh", {
          method: "POST",
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.ok) {
          const data = await res.json();
          // اگر در همین فاصله خروج یا ورود دوباره‌ای شده، توکن تازه جایش را نمی‌گیرد
          if (data.token && localStorage.getItem("token") === token) localStorage.setItem("token", data.token);
        } else {
          state.nextCheck = Date.now() + 5 * 60 * 1000; // نشست تمام شده یا محدودیت تعداد: همان صفحه‌ای که درخواست بعدی را بزند ۴۰۱ را مدیریت می‌کند
        }
      } catch {
        // قطعی شبکه: دفعهٔ بعدی دوباره تلاش می‌شود
      } finally {
        state.busy = false;
      }
    };

    const onVisible = () => {
      if (document.visibilityState === "visible") renew();
    };

    renew();
    window.addEventListener("pointerdown", renew, { passive: true });
    window.addEventListener("keydown", renew);
    window.addEventListener("focus", renew);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.removeEventListener("pointerdown", renew);
      window.removeEventListener("keydown", renew);
      window.removeEventListener("focus", renew);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [currentUser]);

  const loginWithGoogle = (user: SessionUser, token: string) => {
    setCurrentUser(user);
    localStorage.setItem("token", token);
    localStorage.setItem("user", JSON.stringify(user));
    setError(null);
    window.dispatchEvent(new Event("auth:login"));
  };

  const login = async (user: SessionUser, token: string) => {
    setCurrentUser(user);
    localStorage.setItem("token", token);
    localStorage.setItem("user", JSON.stringify(user));
    setError(null);

    try {
      const res = await fetch("/api/user/addresses", {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (data.addresses) {
        setAddresses(data.addresses);
      }
    } catch (err) {
      console.error("Error fetching addresses:", err);
      setError("خطا در دریافت آدرس‌ها.");
    }

    // اطلاع‌رسانی برای بارگیری مجدد سبد و علاقه‌مندی
    window.dispatchEvent(new Event("auth:login"));
  };

  const logout = useCallback((redirectTo = "/auth") => {
    const token = localStorage.getItem("token");
    if (token) void fetch("/api/auth/session", {
      method: "DELETE", headers: { Authorization: `Bearer ${token}` }, keepalive: true,
    }).catch(() => {});
    setCurrentUser(null);
    setAddresses([]);
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    localStorage.removeItem("cartItems");
    localStorage.removeItem("favorites");
    setError(null);

    window.dispatchEvent(new Event("auth:logout"));
    router.push(redirectTo);
  }, [router]);

  // درخواست‌های محافظت‌شده بلافاصله رد می‌شوند. این بررسی، تب باز و بی‌فعالیت را هم به‌روز می‌کند.
  useEffect(() => {
    if (!currentUser || loading) return;
    const controller = new AbortController();
    const check = async () => {
      const token = localStorage.getItem("token");
      if (!token || document.hidden) return;
      try {
        const res = await fetch("/api/auth/session", {
          headers: { Authorization: `Bearer ${token}` }, cache: "no-store", signal: controller.signal,
        });
        if (res.status !== 401) return;
        const body = await res.json();
        if (controller.signal.aborted || localStorage.getItem("token") !== token) return;
        localStorage.removeItem("token");
        logout();
        toast.error(body.error || "لطفاً دوباره وارد شوید.", { id: "session-ended" });
      } catch { /* قطعی شبکه به‌معنی خروج نیست */ }
    };
    const sync = (e: StorageEvent) => {
      if (e.key === "token" && !localStorage.getItem("token")) logout();
    };
    const timer = setInterval(check, 60000);
    window.addEventListener("storage", sync);
    document.addEventListener("visibilitychange", check);
    return () => {
      controller.abort();
      clearInterval(timer);
      window.removeEventListener("storage", sync);
      document.removeEventListener("visibilitychange", check);
    };
  }, [currentUser, loading, logout]);

  const updateUser = async ({ username }: { username: string }) => {
    const token = localStorage.getItem("token");
    if (!token) throw new Error("لطفاً دوباره وارد شوید.");

    const res = await fetch("/api/user", {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ username }),
    });

    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "خطا در به‌روزرسانی اطلاعات کاربر");

    setCurrentUser(data.user);
    localStorage.setItem("user", JSON.stringify(data.user));
    return data;
  };

  // بعد از ذخیرهٔ آواتار (PUT/POST /api/user/avatar): مقدار نمایشی تازه را در کاربر فعلی می‌گذارد تا هدر، پنل و تنظیمات هم‌زمان عوض شوند
  const setUserAvatar = ({ avatar, googleAvatar }: Pick<SessionUser, "avatar" | "googleAvatar">) => {
    setCurrentUser((prev) => {
      if (!prev) return prev;
      const next = { ...prev, avatar: avatar ?? "", googleAvatar: googleAvatar ?? null };
      localStorage.setItem("user", JSON.stringify(next));
      return next;
    });
  };

  // آدرس: { title, address, plate, unit, postalCode, lat, lng } (کل فرم)؛ سرور اعتبارسنجی و پاک‌سازی می‌کند
  const addAddress = async (fields: AddressFields) => {
    const token = localStorage.getItem("token");
    if (!token) throw new Error("لطفاً دوباره وارد شوید.");

    const res = await fetch("/api/user/addresses", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(fields),
    });

    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "خطا در افزودن آدرس");

    setAddresses((prev) => [...prev, data.address]);
    return data.address;
  };

  const updateAddress = async (fields: SavedAddress) => {
    const token = localStorage.getItem("token");
    if (!token) throw new Error("لطفاً دوباره وارد شوید.");

    const res = await fetch("/api/user/addresses", {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(fields), // شامل id
    });

    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "خطا در به‌روزرسانی آدرس");

    setAddresses((prev) =>
      prev.map((addr) => (addr.id === data.address.id ? data.address : addr))
    );
    return data.address;
  };

  // حذف آدرس (سمت سرور حذف نرم است)؛ بعد از موفقیت از فهرست کنار می‌رود
  const deleteAddress = async (id: number) => {
    const token = localStorage.getItem("token");
    if (!token) throw new Error("لطفاً دوباره وارد شوید.");

    const res = await fetch(`/api/user/addresses?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${token}` },
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || "خطا در حذف آدرس");

    setAddresses((prev) => prev.filter((addr) => addr.id !== id));
  };

  return (
    <AuthContext.Provider
      value={{
        currentUser,
        addresses,
        loading,
        error,
        login,
        loginWithGoogle,
        logout,
        updateUser,
        setUserAvatar,
        addAddress,
        updateAddress,
        deleteAddress,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used within an AuthProvider");
  return context;
};

// ------------------ Favorites Context ------------------
type ProductSummary = { id: number; name: string; price: number; image?: string | null; slug?: string | null };
export type FavoriteItem = ProductSummary & { discount?: number | null; oldPrice?: number | null };
type FavoritesState = {
  favorites: FavoriteItem[];
  addToFavorites: (item: FavoriteItem) => Promise<void>;
  removeFromFavorites: (id: number) => Promise<void>;
  clearFavorites: () => Promise<void>;
  favoritesCount: number;
  initialized: boolean;
};

const FavoritesContext = createContext<FavoritesState | undefined>(undefined);

export function FavoritesProvider({ children }: React.PropsWithChildren) {
  const { currentUser, loading: authLoading } = useAuth();
  const [favorites, setFavorites] = useState<FavoriteItem[]>([]);
  const [initialized, setInitialized] = useState(false);

  // بارگذاری علاقه‌مندی‌ها
  useEffect(() => {
    if (authLoading) return;
    const loadFavorites = async () => {
      if (currentUser) {
        const token = localStorage.getItem("token");
        if (token) {
          try {
            const res = await fetch("/api/favorites", {
              headers: { Authorization: `Bearer ${token}` },
            });
            if (res.ok) {
              const data = await res.json();
              // ساختار پاسخ API: { favorites: [{id, name, price, image}] }
              setFavorites(data.favorites || []);
            } else {
              setFavorites([]);
            }
          } catch (err) {
            console.error("Error loading favorites:", err);
            setFavorites([]);
          }
        }
      } else {
        // مهمان: از localStorage بخون
        const saved = localStorage.getItem("favorites");
        setFavorites(saved ? JSON.parse(saved) : []);
      }
      setInitialized(true);
    };

    loadFavorites();
  }, [currentUser, authLoading]);

  // ذخیره در localStorage فقط برای مهمان
  useEffect(() => {
    if (!currentUser && initialized) {
      localStorage.setItem("favorites", JSON.stringify(favorites));
    }
  }, [favorites, currentUser, initialized]);

  // پاک کردن هنگام logout
  useEffect(() => {
    const handleLogout = () => {
      setFavorites([]);
      localStorage.removeItem("favorites");
    };
    window.addEventListener("auth:logout", handleLogout);
    return () => window.removeEventListener("auth:logout", handleLogout);
  }, []);

  // افزودن محصول
  const addToFavorites = async (item: FavoriteItem) => {
    // optimistic update
    setFavorites((prev) => {
      if (prev.some((p) => p.id === item.id)) return prev;
      return [...prev, { id: item.id, name: item.name, price: item.price, image: item.image, slug: item.slug, discount: item.discount ?? null, oldPrice: item.oldPrice ?? null }];
    });

    if (currentUser) {
      const token = localStorage.getItem("token");
      try {
        await fetch("/api/favorites", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ productId: item.id }),
        });
      } catch (err) {
        console.error("Error adding favorite:", err);
        // rollback در صورت خطا
        setFavorites((prev) => prev.filter((p) => p.id !== item.id));
      }
    }
  };

  // حذف محصول
  const removeFromFavorites = async (id: number) => {
    // optimistic update
    setFavorites((prev) => prev.filter((p) => p.id !== id));

    if (currentUser) {
      const token = localStorage.getItem("token");
      try {
        await fetch("/api/favorites", {
          method: "DELETE",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ productId: id }),
        });
      } catch (err) {
        console.error("Error removing favorite:", err);
      }
    }
  };

  // حذف همه علاقه‌مندی‌ها
  const clearFavorites = async () => {
    setFavorites([]);
    localStorage.removeItem("favorites");

    if (currentUser) {
      const token = localStorage.getItem("token");
      try {
        await fetch("/api/favorites/clear", {
          method: "DELETE",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
        });
      } catch (err) {
        console.error("Error clearing favorites:", err);
      }
    }
  };

  const favoritesCount = favorites.length;

  return (
    <FavoritesContext.Provider
      value={{ favorites, addToFavorites, removeFromFavorites, clearFavorites, favoritesCount, initialized }}
    >
      {children}
    </FavoritesContext.Provider>
  );
}

export const useFavorites = () => {
  const context = useContext(FavoritesContext);
  if (!context) throw new Error("useFavorites must be used within a FavoritesProvider");
  return context;
};

// ------------------ Cart Context ------------------
type CartProduct = ProductSummary & { finalPrice?: number | null; quantity?: number };
type CartItem = ProductSummary & { quantity: number; maxQuantity?: number | null };
type CartState = {
  cartItems: CartItem[];
  addToCart: (product: CartProduct) => Promise<void>;
  removeFromCart: (id: number) => Promise<void>;
  clearCart: () => Promise<void>;
  refreshCart: () => void;
  updateQuantity: (id: number, quantity: number) => Promise<void>;
  cartCount: number;
  initialized: boolean;
};

const CartContext = createContext<CartState | undefined>(undefined);

// بیشترین تعداد قابل خرید برای گام‌شمار سبد (product باید Category داشته باشد)؛ null = بدون محدودیت
// (Infinity در localStorage ذخیره نمی‌شود)
const cartLimit = (product) => {
  const max = maxPurchasable(product);
  return Number.isFinite(max) ? max : null;
};

export function CartProvider({ children }: React.PropsWithChildren) {
  const { currentUser, loading: authLoading } = useAuth();
  const [cartItems, setCartItems] = useState<CartItem[]>([]);
  const [initialized, setInitialized] = useState(false);

  // بعد از تأیید پرداخت، سبد سرور را دوباره می‌خوانیم تا باز کردن فیش قبلی خرید تازه را پاک نکند.
  const [cartRevision, refreshCart] = useReducer((revision) => revision + 1, 0);

  useEffect(() => {
    if (authLoading) return;
    const controller = new AbortController();
    const loadCart = async () => {
      if (currentUser) {
        const token = localStorage.getItem("token");
        if (token) {
          try {
            const res = await fetch("/api/cart", {
              headers: { Authorization: `Bearer ${token}` },
              signal: controller.signal,
            });
            if (controller.signal.aborted) return;
            if (res.ok) {
              const data = await res.json();
              if (controller.signal.aborted) return;
              const parsed = data.map((item) => ({
                id: item.productId,
                name: item.Product.name,
                price: item.Product.finalPrice || item.Product.price,
                image: item.Product.image,
                quantity: item.quantity,
                slug: item.Product.slug,
                maxQuantity: cartLimit(item.Product),
              }));
              setCartItems(parsed);
              localStorage.setItem("cartItems", JSON.stringify(parsed));
            } else {
              setCartItems([]);
              localStorage.removeItem("cartItems");
            }
          } catch (err) {
            if (controller.signal.aborted) return;
            console.error("Error loading cart:", err);
            setCartItems([]);
          }
        }
      } else {
        const saved = localStorage.getItem("cartItems");
        setCartItems(saved ? JSON.parse(saved) : []);
      }
      setInitialized(true);
    };

    loadCart();
    return () => controller.abort();
  }, [currentUser, authLoading, cartRevision]);

  // همگام‌سازی با localStorage (فقط برای مهمان)
  useEffect(() => {
    if (!currentUser && initialized) {
      localStorage.setItem("cartItems", JSON.stringify(cartItems));
    }
  }, [cartItems, currentUser, initialized]);

  // پاک کردن در زمان خروج
  useEffect(() => {
    const handleLogout = () => {
      setCartItems([]);
      localStorage.removeItem("cartItems");
    };

    window.addEventListener("auth:logout", handleLogout);
    return () => window.removeEventListener("auth:logout", handleLogout);
  }, []);

  const addToCart = async (product: CartProduct) => {
    const productData = {
      id: product.id,
      name: product.name,
      price: product.finalPrice || product.price,
      image: product.image,
      quantity: product.quantity || 1,
    };

    setCartItems((prev) => {
      const existing = prev.find((i) => i.id === product.id);
      if (existing) {
        return prev.map((i) =>
          i.id === product.id
            ? { ...i, quantity: i.quantity + (product.quantity || 1) }
            : i
        );
      }
      return [...prev, productData];
    });

    if (!currentUser) {
      // نمایش toast سفارشی با دکمه‌های تعاملی
      toast((t) => (
        <div className="flex flex-col gap-3">
          <div className="flex items-start gap-2">
            <span className="text-yellow-600 text-lg">⚠️</span>
            <div>
              <p className="font-bold text-gray-800">نیاز به ورود</p>
              <p className="text-sm text-gray-600 mt-1">
                برای ذخیره سبد خرید در سرور، لطفاً وارد شوید.
              </p>
            </div>
          </div>
          <div className="flex gap-2 justify-end">
            <button
              onClick={() => {
                toast.dismiss(t.id);
                window.location.href = "/auth?redirect=" + encodeURIComponent(window.location.pathname);
              }}
              className="px-4 py-1.5 bg-blue-600 text-white rounded-lg text-sm hover:bg-blue-700 transition-colors"
            >
              ورود
            </button>
            <button
              onClick={() => toast.dismiss(t.id)}
              className="px-4 py-1.5 bg-gray-200 text-gray-700 rounded-lg text-sm hover:bg-gray-300 transition-colors"
            >
              ادامه بدون ورود
            </button>
          </div>
        </div>
      ), {
        duration: 5000,
        position: "top-center",
      });
      return;
    }

    const token = localStorage.getItem("token");
    try {
      const res = await fetch("/api/cart", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          productId: product.id,
          quantity: product.quantity || 1,
        }),
      });

      if (!res.ok) {
        const data = await res.json();
        toast.error(data.error || "خطا در افزودن به سبد خرید");
      } else {
        // تعداد، سقف موجودی و نشانی محصول را از پاسخ سرور بگیر (سبد سمت سرور مرجع است؛ کارت‌های صفحهٔ اصلی slug نمی‌فرستند)
        const saved = await res.json().catch(() => null);
        if (saved?.quantity) {
          setCartItems((prev) =>
            prev.map((i) =>
              i.id === product.id
                ? { ...i, quantity: saved.quantity, maxQuantity: cartLimit(saved.Product), slug: i.slug || saved.Product?.slug }
                : i
            )
          );
        }
        toast.success("محصول با موفقیت به سبد خرید اضافه شد");
      }
    } catch (err) {
      toast.error("خطا در ارتباط با سرور");
    }
  };

  const removeFromCart = async (id: number) => {
    setCartItems((prev) => prev.filter((i) => i.id !== id));

    if (!currentUser) return;

    const token = localStorage.getItem("token");
    try {
      await fetch("/api/cart", {
        method: "DELETE",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ productId: id }),
      });
    } catch (err) {
      console.error("Error removing from cart:", err);
      toast.error("خطا در حذف محصول از سبد خرید");
    }
  };

  const clearCart = async () => {
    setCartItems([]);
    localStorage.removeItem("cartItems");

    if (!currentUser) return;

    const token = localStorage.getItem("token");
    try {
      await fetch("/api/cart/clear", {
        method: "DELETE",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ userId: currentUser.id }),
      });
    } catch (err) {
      console.error("Error clearing cart:", err);
      toast.error("خطا در خالی کردن سبد خرید");
    }
  };

  // تعداد یک محصول سبد را به مقدار مشخص می‌رساند؛ در صورت خطا (مثلاً بیش از موجودی) به تعداد قبلی برمی‌گردد
  const updateQuantity = async (id: number, quantity: number) => {
    const item = cartItems.find((i) => i.id === id);
    if (!item || !Number.isInteger(quantity) || quantity < 1 || quantity === item.quantity) return;
    const previous = item.quantity;
    const setQuantity = (value: number) => setCartItems((prev) => prev.map((i) => (i.id === id ? { ...i, quantity: value } : i)));
    setQuantity(quantity);

    if (!currentUser) return;

    const token = localStorage.getItem("token");
    try {
      const res = await fetch("/api/cart", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ productId: id, quantity }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setQuantity(previous);
        toast.error(data.error || "خطا در تغییر تعداد");
      }
    } catch (err) {
      console.error("Error updating quantity:", err);
      setQuantity(previous);
      toast.error("خطا در ارتباط با سرور");
    }
  };

  const cartCount = cartItems.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <CartContext.Provider
      value={{ cartItems, addToCart, removeFromCart, clearCart, refreshCart, updateQuantity, cartCount, initialized }}
    >
      {children}
    </CartContext.Provider>
  );
}

export const useCart = () => {
  const context = useContext(CartContext);
  if (!context) throw new Error("useCart must be used within a CartProvider");
  return context;
};
