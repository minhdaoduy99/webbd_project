"use client";

import React, { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import { apiUrl } from "@/lib/api";

export interface Product {
  id: number | string;
  name: string;
  price: number;
  salePrice?: number;
  discountPercent?: number;
  image: string;
  brand?: string;
  category?: string;
  availableSizes?: string[];
  totalStock?: number;
}

interface CategoryItem {
  id: number;
  name: string;
  children?: { id: number; name: string }[];
}

function ProductCardImage({ src, alt }: { src: string; alt: string }) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div className="flex h-44 sm:h-48 w-full items-center justify-center bg-slate-800/80 text-slate-400 text-xs">
        Chưa có hình ảnh
      </div>
    );
  }

  const resolvedSrc = src.startsWith("/") ? apiUrl(src) : src;

  return (
    <img
      src={resolvedSrc}
      alt={alt}
      loading="lazy"
      onError={(e) => {
        const img = e.currentTarget;
        if (!img.dataset.retried && src.startsWith("/")) {
          img.dataset.retried = "1";
          img.src = src;
        } else {
          setFailed(true);
        }
      }}
      className="h-44 sm:h-48 w-full object-cover transition duration-300 group-hover:scale-105"
    />
  );
}

function HomeProductSkeleton({ count = 8 }: { count?: number }) {
  return (
    <section
      aria-label="Đang tải danh sách sản phẩm"
      className="grid grid-cols-1 min-[420px]:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4 lg:gap-5"
    >
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-900 animate-pulse"
        >
          <div className="h-44 sm:h-48 w-full bg-slate-800" />
          <div className="p-3 sm:p-4 space-y-3">
            <div className="h-3 w-1/3 rounded bg-slate-800" />
            <div className="space-y-1.5">
              <div className="h-4 w-full rounded bg-slate-800" />
              <div className="h-4 w-3/4 rounded bg-slate-800" />
            </div>
            <div className="flex items-center justify-between pt-1">
              <div className="h-5 w-1/2 rounded bg-slate-800" />
              <div className="h-4 w-12 rounded bg-slate-800" />
            </div>
          </div>
        </div>
      ))}
    </section>
  );
}

export default function HomePage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [loadingProducts, setLoadingProducts] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [brands, setBrands] = useState<{ id: number; name: string }[]>([]);
  const [selectedCategory, setSelectedCategory] = useState("ALL");
  const [selectedBrand, setSelectedBrand] = useState("ALL");
  const [selectedPriceRange, setSelectedPriceRange] = useState("ALL");
  const [selectedSize, setSelectedSize] = useState("ALL");
  const [sortBy, setSortBy] = useState("DEFAULT");
  const [onlyDiscount, setOnlyDiscount] = useState(false);
  const [cartCount, setCartCount] = useState<number>(0);

  // Debounce tìm kiếm 350ms
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchTerm);
    }, 350);
    return () => clearTimeout(timer);
  }, [searchTerm]);

  // Đồng bộ số lượng giỏ hàng
  useEffect(() => {
    const syncCart = () => {
      try {
        const raw = localStorage.getItem("cart");
        const arr = raw ? JSON.parse(raw) : [];
        const total = Array.isArray(arr)
          ? arr.reduce(
              (s: number, i: { quantity?: number }) => s + (i.quantity || 1),
              0
            )
          : 0;
        setCartCount(total);
      } catch {
        setCartCount(0);
      }
    };
    syncCart();
    window.addEventListener("storage", syncCart);
    return () => window.removeEventListener("storage", syncCart);
  }, []);

  // State Đăng nhập / Đăng ký
  const [showLoginModal, setShowLoginModal] = useState(false);
  const [usernameOrEmail, setUsernameOrEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loginLoading, setLoginLoading] = useState(false);
  const [loginMessage, setLoginMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [savedToken, setSavedToken] = useState<string | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [authMode, setAuthMode] = useState<"LOGIN" | "REGISTER">("LOGIN");
  const [regFullName, setRegFullName] = useState("");
  const [regPhone, setRegPhone] = useState("");
  const [regAddress, setRegAddress] = useState("");
  const [loggedInEmail, setLoggedInEmail] = useState<string | null>(null);

  // Kiểm tra token đã lưu trong localStorage khi mở trang
  useEffect(() => {
    const token = localStorage.getItem("token");
    const roles = localStorage.getItem("roles") || "";
    if (token) setSavedToken(token);
    if (roles.includes("ROLE_ADMIN")) setIsAdmin(true);
    const savedEmail = localStorage.getItem("userEmail");
    if (savedEmail) setLoggedInEmail(savedEmail);
  }, []);

  // Gọi API 100% dữ liệu thật
  useEffect(() => {
    async function fetchProducts() {
      setLoadingProducts(true);
      try {
        const res = await fetch(apiUrl("/api/v1/public/products"));
        if (!res.ok) {
          setProducts([]);
          return;
        }
        const raw = await res.json();
        const list = Array.isArray(raw) ? raw : raw.data || raw.content || [];
        const mapped: Product[] = list.map(
          (item: Record<string, unknown>, idx: number) => ({
            id: (item.id as number | string) ?? idx + 1,
            name: (item.name || `Sản phẩm #${idx + 1}`) as string,
            price: Number(item.basePrice ?? item.price ?? 0),
            salePrice: Number(item.salePrice ?? item.basePrice ?? item.price ?? 0),
            discountPercent: Number(item.discountPercent ?? 0),
            brand: (item.brandName || item.brand || "SoccerStore") as string,
            category: (item.categoryName || "") as string,
            availableSizes: Array.isArray(item.availableSizes)
              ? (item.availableSizes as string[])
              : [],
            totalStock:
              item.totalStock !== undefined && item.totalStock !== null
                ? Number(item.totalStock)
                : undefined,
            image: (item.thumbnailUrl || item.image || "") as string,
          })
        );
        setProducts(mapped);
      } catch {
        setProducts([]);
      } finally {
        setLoadingProducts(false);
      }
    }

    fetchProducts();
    fetch(apiUrl("/api/v1/public/categories"))
      .then((r) => (r.ok ? r.json() : []))
      .then((d) => setCategories(Array.isArray(d) ? d : []))
      .catch(() => {});
    fetch(apiUrl("/api/v1/public/brands"))
      .then((r) => (r.ok ? r.json() : []))
      .then((d) => setBrands(Array.isArray(d) ? d : []))
      .catch(() => {});
  }, []);

  // Xử lý Đăng nhập
  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginLoading(true);
    setLoginMessage(null);

    try {
      const response = await fetch(apiUrl("/api/v1/auth/login"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: usernameOrEmail.trim(),
          password,
        }),
      });

      const rawText = await response.text();
      let data: Record<string, unknown> = {};
      try {
        data = JSON.parse(rawText);
      } catch {
        data = { message: rawText };
      }

      if (!response.ok) {
        throw new Error(
          (data.message as string) || "Email hoặc mật khẩu không chính xác!"
        );
      }

      const token =
        typeof data === "string"
          ? data
          : ((data.token || data.accessToken || data.jwt) as string);

      if (!token) {
        throw new Error("Không nhận được phiên đăng nhập từ máy chủ.");
      }

      const emailVal = (data.email as string) || usernameOrEmail.trim();
      localStorage.setItem("token", token);
      localStorage.setItem("userEmail", emailVal);
      setSavedToken(token);
      setLoggedInEmail(emailVal);

      const roles = Array.isArray(data.roles) ? (data.roles as string[]) : [];
      localStorage.setItem("roles", JSON.stringify(roles));
      const adminFlag = roles.includes("ROLE_ADMIN");
      setIsAdmin(adminFlag);

      setLoginMessage({
        type: "success",
        text: adminFlag
          ? "Đăng nhập thành công với quyền Quản trị viên!"
          : "Đăng nhập thành công! Chào mừng bạn quay lại SoccerStore.",
      });
      setTimeout(() => {
        setShowLoginModal(false);
        setLoginMessage(null);
      }, 900);
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : "Không thể kết nối tới máy chủ.";
      setLoginMessage({ type: "error", text: message });
    } finally {
      setLoginLoading(false);
    }
  };

  // Xử lý Đăng ký
  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginLoading(true);
    setLoginMessage(null);

    try {
      const response = await fetch(apiUrl("/api/v1/auth/register"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: regFullName.trim(),
          email: usernameOrEmail.trim(),
          phone: regPhone.trim(),
          address: regAddress.trim(),
          password,
        }),
      });

      const rawText = await response.text();
      let msg = rawText;
      try {
        const parsed = JSON.parse(rawText);
        msg = parsed.message || rawText;
      } catch {
        // giữ nguyên rawText
      }

      if (!response.ok) {
        throw new Error(
          msg || "Đăng ký thất bại, vui lòng kiểm tra lại thông tin."
        );
      }

      setLoginMessage({
        type: "success",
        text: "Đăng ký tài khoản thành công! Vui lòng đăng nhập để tiếp tục.",
      });
      setPassword("");
      setTimeout(() => {
        setAuthMode("LOGIN");
        setLoginMessage(null);
      }, 1100);
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : "Không thể kết nối tới máy chủ.";
      setLoginMessage({ type: "error", text: message });
    } finally {
      setLoginLoading(false);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("roles");
    localStorage.removeItem("userEmail");
    setSavedToken(null);
    setIsAdmin(false);
    setLoggedInEmail(null);
  };

  const hasActiveFilters =
    searchTerm.trim() !== "" ||
    selectedCategory !== "ALL" ||
    selectedBrand !== "ALL" ||
    selectedPriceRange !== "ALL" ||
    selectedSize !== "ALL" ||
    sortBy !== "DEFAULT" ||
    onlyDiscount;

  const resetFilters = () => {
    setSearchTerm("");
    setDebouncedSearch("");
    setSelectedCategory("ALL");
    setSelectedBrand("ALL");
    setSelectedPriceRange("ALL");
    setSelectedSize("ALL");
    setSortBy("DEFAULT");
    setOnlyDiscount(false);
  };

  const sortedProducts = useMemo(() => {
    const filtered = products.filter((p) => {
      const q = debouncedSearch.trim().toLowerCase();
      const matchName =
        !q ||
        p.name.toLowerCase().includes(q) ||
        (p.brand || "").toLowerCase().includes(q);
      const matchBrand = selectedBrand === "ALL" || p.brand === selectedBrand;
      const matchDiscount = !onlyDiscount || (p.discountPercent ?? 0) > 0;
      let matchCat =
        selectedCategory === "ALL" || p.category === selectedCategory;
      if (!matchCat) {
        const parentCat = categories.find((c) => c.name === selectedCategory);
        if (parentCat && parentCat.children) {
          matchCat = parentCat.children.some((sub) => sub.name === p.category);
        }
      }

      const effectivePrice = p.salePrice ?? p.price;
      let matchPrice = true;
      if (selectedPriceRange === "UNDER_1M") matchPrice = effectivePrice < 1000000;
      else if (selectedPriceRange === "1M_2M")
        matchPrice = effectivePrice >= 1000000 && effectivePrice <= 2000000;
      else if (selectedPriceRange === "2M_4M")
        matchPrice = effectivePrice > 2000000 && effectivePrice <= 4000000;
      else if (selectedPriceRange === "OVER_4M")
        matchPrice = effectivePrice > 4000000;

      const matchSize =
        selectedSize === "ALL" ||
        (Array.isArray(p.availableSizes) &&
          p.availableSizes.includes(selectedSize));

      return (
        matchName &&
        matchCat &&
        matchBrand &&
        matchDiscount &&
        matchPrice &&
        matchSize
      );
    });

    return [...filtered].sort((a, b) => {
      const priceA = a.salePrice ?? a.price;
      const priceB = b.salePrice ?? b.price;
      if (sortBy === "PRICE_ASC") return priceA - priceB;
      if (sortBy === "PRICE_DESC") return priceB - priceA;
      return 0;
    });
  }, [
    products,
    debouncedSearch,
    selectedBrand,
    onlyDiscount,
    selectedCategory,
    categories,
    selectedPriceRange,
    selectedSize,
    sortBy,
  ]);

  const allSizes = useMemo(
    () =>
      Array.from(
        new Set(products.flatMap((p) => p.availableSizes ?? []))
      ).sort((a, b) => a.localeCompare(b, undefined, { numeric: true })),
    [products]
  );

  return (
    <div className="min-h-screen bg-[#0B1120] text-slate-100">
      {/* HEADER (Responsive mobile & desktop) */}
      <header className="sticky top-0 z-40 bg-slate-900/95 backdrop-blur shadow-sm border-b border-slate-800">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 min-h-16 py-2.5 flex flex-wrap items-center justify-between gap-2.5 sm:gap-3">
          {/* Logo */}
          <Link
            href="/"
            className="flex items-center gap-1.5 sm:gap-2 font-extrabold text-lg sm:text-2xl tracking-tight text-indigo-400 shrink-0"
          >
            <span>👟</span>
            <span>SoccerStore</span>
          </Link>

          {/* Ô tìm kiếm: xuống dòng full width trên mobile, nằm giữa trên desktop */}
          <div className="order-3 w-full sm:order-2 sm:w-auto sm:flex-1 sm:max-w-md">
            <div className="relative">
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Tìm kiếm giày bóng đá Nike, Adidas, Mizuno..."
                className="w-full min-w-0 rounded-full border border-slate-700 bg-slate-800 py-2 pl-4 pr-10 text-sm text-slate-100 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-slate-900 focus:outline-none"
              />
              {searchTerm ? (
                <button
                  type="button"
                  onClick={() => setSearchTerm("")}
                  aria-label="Xóa tìm kiếm"
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200 text-xs px-1 cursor-pointer"
                >
                  ✕
                </button>
              ) : (
                <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none">
                  🔍
                </span>
              )}
            </div>
          </div>

          {/* Giỏ hàng & Tài khoản */}
          <div className="order-2 sm:order-3 flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            <Link
              href="/gio-hang"
              className="relative p-2 rounded-full hover:bg-slate-800 transition"
              title="Giỏ hàng"
            >
              <span className="text-lg sm:text-xl">🛒</span>
              <span className="absolute -top-0.5 -right-0.5 bg-rose-600 text-white text-[11px] font-bold min-w-5 h-5 px-1 rounded-full flex items-center justify-center">
                {cartCount}
              </span>
            </Link>

            {savedToken ? (
              <div className="flex items-center gap-1.5 sm:gap-2">
                {isAdmin && (
                  <Link
                    href="/admin"
                    className="text-xs bg-indigo-600 hover:bg-indigo-700 text-white px-2.5 sm:px-3 py-1.5 rounded-full font-semibold transition whitespace-nowrap"
                  >
                    Quản trị
                  </Link>
                )}
                <Link
                  href="/don-hang"
                  title={loggedInEmail || "Lịch sử đơn hàng"}
                  className="text-xs bg-slate-800 hover:bg-slate-700 text-indigo-300 border border-slate-700 px-2.5 sm:px-3 py-1.5 rounded-full font-semibold transition whitespace-nowrap"
                >
                  Đơn hàng
                </Link>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="text-xs sm:text-sm text-slate-400 hover:text-rose-400 font-medium cursor-pointer whitespace-nowrap px-1"
                >
                  Đăng xuất
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setAuthMode("LOGIN");
                  setLoginMessage(null);
                  setShowLoginModal(true);
                }}
                className="text-xs sm:text-sm bg-indigo-600 hover:bg-indigo-700 text-white px-3.5 py-1.5 rounded-full font-semibold transition cursor-pointer whitespace-nowrap"
              >
                Đăng nhập
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-5 sm:py-6">
        {/* BỘ LỌC (Responsive Grid) */}
        <section className="mb-5 sm:mb-6 rounded-2xl border border-slate-800 bg-slate-900 p-3.5 sm:p-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5 sm:gap-3">
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="w-full min-w-0 rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-slate-100 focus:border-indigo-500 focus:outline-none"
            >
              <option value="ALL">Tất cả danh mục</option>
              {categories.map((category) => (
                <React.Fragment key={category.id}>
                  <option value={category.name}>{category.name}</option>
                  {category.children?.map((sub) => (
                    <option key={sub.id} value={sub.name}>
                      └ {sub.name}
                    </option>
                  ))}
                </React.Fragment>
              ))}
            </select>

            <select
              value={selectedBrand}
              onChange={(e) => setSelectedBrand(e.target.value)}
              className="w-full min-w-0 rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-slate-100 focus:border-indigo-500 focus:outline-none"
            >
              <option value="ALL">Tất cả thương hiệu</option>
              {brands.map((brand) => (
                <option key={brand.id} value={brand.name}>
                  {brand.name}
                </option>
              ))}
            </select>

            <select
              value={selectedPriceRange}
              onChange={(e) => setSelectedPriceRange(e.target.value)}
              className="w-full min-w-0 rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-slate-100 focus:border-indigo-500 focus:outline-none"
            >
              <option value="ALL">Mọi mức giá</option>
              <option value="UNDER_1M">Dưới 1 triệu</option>
              <option value="1M_2M">1 - 2 triệu</option>
              <option value="2M_4M">2 - 4 triệu</option>
              <option value="OVER_4M">Trên 4 triệu</option>
            </select>

            <select
              value={selectedSize}
              onChange={(e) => setSelectedSize(e.target.value)}
              className="w-full min-w-0 rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-slate-100 focus:border-indigo-500 focus:outline-none"
            >
              <option value="ALL">Mọi kích cỡ</option>
              {allSizes.map((size) => (
                <option key={size} value={size}>
                  Size {size}
                </option>
              ))}
            </select>

            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="w-full min-w-0 rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-slate-100 focus:border-indigo-500 focus:outline-none"
            >
              <option value="DEFAULT">Sắp xếp mặc định</option>
              <option value="PRICE_ASC">Giá thấp đến cao</option>
              <option value="PRICE_DESC">Giá cao đến thấp</option>
            </select>

            <label className="flex items-center justify-center sm:justify-start gap-2 rounded-lg border border-slate-700 bg-slate-800/60 px-3 py-2 text-sm text-slate-200 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={onlyDiscount}
                onChange={(e) => setOnlyDiscount(e.target.checked)}
                className="accent-indigo-500 h-4 w-4"
              />
              <span className="truncate">Chỉ hàng giảm giá</span>
            </label>
          </div>

          {!loadingProducts && (
            <div className="mt-3 pt-3 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
              <span>
                Hiển thị{" "}
                <strong className="text-slate-200">{sortedProducts.length}</strong>{" "}
                / {products.length} sản phẩm
              </span>
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="text-indigo-400 hover:text-indigo-300 font-semibold cursor-pointer"
                >
                  Đặt lại bộ lọc
                </button>
              )}
            </div>
          )}
        </section>

        {/* DANH SÁCH SẢN PHẨM HOẶC SKELETON */}
        {loadingProducts ? (
          <HomeProductSkeleton count={8} />
        ) : sortedProducts.length > 0 ? (
          <section className="grid grid-cols-1 min-[420px]:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4 lg:gap-5">
            {sortedProducts.map((product) => {
              const displayPrice = product.salePrice ?? product.price;
              const hasDiscount =
                (product.discountPercent ?? 0) > 0 &&
                product.price > displayPrice;
              const outOfStock =
                product.totalStock !== undefined && product.totalStock <= 0;

              return (
                <Link
                  key={product.id}
                  href={`/san-pham/${product.id}`}
                  className="group overflow-hidden rounded-2xl border border-slate-800 bg-slate-900 transition hover:border-indigo-500/80 hover:shadow-lg hover:shadow-indigo-950/40 flex flex-col"
                >
                  <div className="relative overflow-hidden bg-slate-800">
                    <ProductCardImage src={product.image} alt={product.name} />
                    {product.discountPercent && product.discountPercent > 0 ? (
                      <span className="absolute top-2.5 left-2.5 rounded-lg bg-rose-600 px-2 py-0.5 text-xs font-bold text-white shadow">
                        -{product.discountPercent}%
                      </span>
                    ) : null}
                    {outOfStock && (
                      <span className="absolute top-2.5 right-2.5 rounded-lg bg-slate-950/85 border border-slate-700 px-2 py-0.5 text-[11px] font-semibold text-rose-300">
                        Hết hàng
                      </span>
                    )}
                  </div>

                  <div className="p-3 sm:p-4 flex flex-col flex-1">
                    {product.brand && (
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1 truncate">
                        {product.brand}
                      </p>
                    )}
                    <h2 className="line-clamp-2 min-h-10 text-sm sm:text-base font-semibold text-slate-100 group-hover:text-indigo-300 transition">
                      {product.name}
                    </h2>

                    <div className="mt-auto pt-3 flex flex-wrap items-baseline gap-2">
                      <p className="text-base sm:text-lg font-bold text-indigo-400">
                        {displayPrice.toLocaleString("vi-VN")}đ
                      </p>
                      {hasDiscount && (
                        <p className="text-xs text-slate-500 line-through">
                          {product.price.toLocaleString("vi-VN")}đ
                        </p>
                      )}
                    </div>
                  </div>
                </Link>
              );
            })}
          </section>
        ) : (
          <div className="py-14 px-4 text-center rounded-2xl border border-slate-800 bg-slate-900/60">
            <p className="text-slate-300 font-medium">
              Không tìm thấy sản phẩm phù hợp.
            </p>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="mt-3 inline-flex items-center justify-center rounded-xl bg-indigo-600 hover:bg-indigo-700 px-4 py-2 text-xs sm:text-sm font-semibold text-white transition cursor-pointer"
              >
                Xem toàn bộ sản phẩm
              </button>
            )}
          </div>
        )}
      </main>

      {/* MODAL ĐĂNG NHẬP / ĐĂNG KÝ (Đã sửa lỗi cắt chữ ô Email & hỗ trợ cuộn trên mobile) */}
      {showLoginModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 overflow-y-auto"
          onClick={() => setShowLoginModal(false)}
        >
          <div
            className="w-full max-w-md max-h-[90vh] overflow-y-auto rounded-2xl border border-slate-700 bg-slate-900 p-5 sm:p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-5 flex items-center justify-between gap-2">
              <h2 className="text-lg sm:text-xl font-bold text-white">
                {authMode === "LOGIN" ? "Đăng nhập tài khoản" : "Đăng ký tài khoản"}
              </h2>
              <button
                type="button"
                onClick={() => setShowLoginModal(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white cursor-pointer"
                aria-label="Đóng"
              >
                ✕
              </button>
            </div>

            <form
              onSubmit={authMode === "LOGIN" ? handleLogin : handleRegister}
              className="space-y-3.5"
            >
              {authMode === "REGISTER" && (
                <div className="space-y-1">
                  <label
                    htmlFor="reg-fullname"
                    className="block text-xs font-semibold text-slate-300"
                  >
                    Họ và tên
                  </label>
                  <input
                    id="reg-fullname"
                    type="text"
                    value={regFullName}
                    onChange={(e) => setRegFullName(e.target.value)}
                    placeholder="Nguyễn Văn A"
                    required
                    className="block w-full min-w-0 box-border rounded-xl border border-slate-700 bg-slate-800 px-3.5 py-2.5 text-sm leading-6 text-slate-100 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none"
                  />
                </div>
              )}

              <div className="space-y-1">
                <label
                  htmlFor="auth-email"
                  className="block text-xs font-semibold text-slate-300"
                >
                  Email
                </label>
                <input
                  id="auth-email"
                  type="email"
                  autoComplete="email"
                  value={usernameOrEmail}
                  onChange={(e) => setUsernameOrEmail(e.target.value)}
                  placeholder="example@gmail.com"
                  required
                  className="block w-full min-w-0 box-border rounded-xl border border-slate-700 bg-slate-800 px-3.5 py-2.5 text-sm leading-6 text-slate-100 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none"
                />
              </div>

              {authMode === "REGISTER" && (
                <>
                  <div className="space-y-1">
                    <label
                      htmlFor="reg-phone"
                      className="block text-xs font-semibold text-slate-300"
                    >
                      Số điện thoại
                    </label>
                    <input
                      id="reg-phone"
                      type="tel"
                      autoComplete="tel"
                      value={regPhone}
                      onChange={(e) => setRegPhone(e.target.value)}
                      placeholder="09xxxxxxxx"
                      className="block w-full min-w-0 box-border rounded-xl border border-slate-700 bg-slate-800 px-3.5 py-2.5 text-sm leading-6 text-slate-100 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none"
                    />
                  </div>

                  <div className="space-y-1">
                    <label
                      htmlFor="reg-address"
                      className="block text-xs font-semibold text-slate-300"
                    >
                      Địa chỉ nhận hàng
                    </label>
                    <input
                      id="reg-address"
                      type="text"
                      value={regAddress}
                      onChange={(e) => setRegAddress(e.target.value)}
                      placeholder="Số nhà, đường, quận/huyện..."
                      className="block w-full min-w-0 box-border rounded-xl border border-slate-700 bg-slate-800 px-3.5 py-2.5 text-sm leading-6 text-slate-100 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none"
                    />
                  </div>
                </>
              )}

              <div className="space-y-1">
                <label
                  htmlFor="auth-password"
                  className="block text-xs font-semibold text-slate-300"
                >
                  Mật khẩu
                </label>
                <input
                  id="auth-password"
                  type="password"
                  autoComplete={
                    authMode === "LOGIN" ? "current-password" : "new-password"
                  }
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Nhập mật khẩu"
                  required
                  className="block w-full min-w-0 box-border rounded-xl border border-slate-700 bg-slate-800 px-3.5 py-2.5 text-sm leading-6 text-slate-100 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none"
                />
              </div>

              {loginMessage && (
                <p
                  className={`text-sm rounded-xl px-3 py-2 border ${
                    loginMessage.type === "success"
                      ? "bg-emerald-950/50 border-emerald-700/60 text-emerald-300"
                      : "bg-rose-950/50 border-rose-700/60 text-rose-300"
                  }`}
                >
                  {loginMessage.text}
                </p>
              )}

              <button
                type="submit"
                disabled={loginLoading}
                className="w-full rounded-xl bg-indigo-600 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60 transition cursor-pointer"
              >
                {loginLoading
                  ? "Đang xử lý..."
                  : authMode === "LOGIN"
                  ? "Đăng nhập"
                  : "Tạo tài khoản"}
              </button>
            </form>

            <div className="mt-4 pt-3 border-t border-slate-800 text-center">
              <button
                type="button"
                onClick={() => {
                  setAuthMode(authMode === "LOGIN" ? "REGISTER" : "LOGIN");
                  setLoginMessage(null);
                }}
                className="text-sm text-indigo-300 hover:text-indigo-200 cursor-pointer"
              >
                {authMode === "LOGIN"
                  ? "Chưa có tài khoản? Đăng ký ngay"
                  : "Đã có tài khoản? Quay lại đăng nhập"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}