"use client";

import React, { useState, useEffect } from "react";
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

export default function HomePage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [loadingProducts, setLoadingProducts] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [categories, setCategories] = useState<
    { id: number; name: string; children?: { id: number; name: string }[] }[]
  >([]);
  const [brands, setBrands] = useState<{ id: number; name: string }[]>([]);
  const [selectedCategory, setSelectedCategory] = useState("ALL");
  const [selectedBrand, setSelectedBrand] = useState("ALL");
  const [selectedPriceRange, setSelectedPriceRange] = useState("ALL");
  const [selectedSize, setSelectedSize] = useState("ALL");
  const [sortBy, setSortBy] = useState("DEFAULT");
  const [openMenu, setOpenMenu] = useState<string | null>(null);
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

  const filteredProducts = products.filter((p) => {
    const matchName = p.name
      .toLowerCase()
      .includes(debouncedSearch.trim().toLowerCase());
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

  const allSizes = Array.from(
    new Set(products.flatMap((p) => p.availableSizes ?? []))
  ).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));

  return (
    <div className="min-h-screen bg-[#0B1120] text-slate-100">
      {/* HEADER (Responsive cho cả mobile & desktop) */}
      <header className="sticky top-0 z-40 bg-slate-900 shadow-sm border-b border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 min-h-16 py-2.5 flex flex-wrap items-center justify-between gap-3">
          {/* Logo */}
          <Link
            href="/"
            className="flex items-center gap-2 font-extrabold text-xl sm:text-2xl tracking-tight text-indigo-400"
          >
            <span>👟</span>
            <span>SoccerStore</span>
          </Link>

          {/* Ô tìm kiếm: xuống dòng trên mobile, nằm giữa trên desktop */}
          <div className="order-3 w-full sm:order-2 sm:w-auto sm:flex-1 sm:max-w-md">
            <div className="relative">
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Tìm kiếm giày bóng đá Nike, Adidas, Mizuno..."
                className="w-full rounded-full border border-slate-700 bg-slate-800 py-2 pl-4 pr-10 text-sm text-slate-100 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-slate-900 focus:outline-none"
              />
              <span className="absolute right-3 top-2.5 text-gray-400">🔍</span>
            </div>
          </div>

          {/* Giỏ hàng & Tài khoản */}
          <div className="order-2 sm:order-3 flex items-center gap-2 sm:gap-3">
            <Link
              href="/gio-hang"
              className="relative p-2 rounded-full hover:bg-slate-800 transition"
              title="Giỏ hàng"
            >
              <span className="text-xl">🛒</span>
              <span className="absolute -top-1 -right-1 bg-rose-600 text-white text-xs font-bold w-5 h-5 rounded-full flex items-center justify-center">
                {cartCount}
              </span>
            </Link>

            {savedToken ? (
              <div className="flex items-center gap-2">
                {isAdmin && (
                  <Link
                    href="/admin"
                    className="text-xs bg-indigo-600 hover:bg-indigo-700 text-white px-3 py-1.5 rounded-full font-semibold transition"
                  >
                    Quản trị
                  </Link>
                )}
                <Link
                  href="/don-hang"
                  title={loggedInEmail || "Lịch sử đơn hàng"}
                  className="text-xs bg-slate-800 hover:bg-slate-700 text-indigo-300 border border-slate-700 px-3 py-1.5 rounded-full font-semibold transition"
                >
                  Đơn hàng
                </Link>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="text-xs sm:text-sm text-slate-400 hover:text-rose-500 font-medium cursor-pointer"
                >
                  Đăng xuất
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setShowLoginModal(true)}
                className="text-xs sm:text-sm bg-indigo-600 hover:bg-indigo-700 text-white px-3 py-1.5 rounded-full font-semibold transition"
              >
                Đăng nhập
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <section className="mb-6 rounded-2xl border border-slate-800 bg-slate-900 p-4">
          <div className="flex flex-wrap gap-3">
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm"
            >
              <option value="ALL">Tất cả danh mục</option>
              {categories.map((category) => (
                <option key={category.id} value={category.name}>{category.name}</option>
              ))}
            </select>

            <select
              value={selectedBrand}
              onChange={(e) => setSelectedBrand(e.target.value)}
              className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm"
            >
              <option value="ALL">Tất cả thương hiệu</option>
              {brands.map((brand) => (
                <option key={brand.id} value={brand.name}>{brand.name}</option>
              ))}
            </select>

            <select
              value={selectedPriceRange}
              onChange={(e) => setSelectedPriceRange(e.target.value)}
              className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm"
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
              className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm"
            >
              <option value="ALL">Mọi kích cỡ</option>
              {allSizes.map((size) => (
                <option key={size} value={size}>Size {size}</option>
              ))}
            </select>

            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm"
            >
              <option value="DEFAULT">Mặc định</option>
              <option value="PRICE_ASC">Giá thấp đến cao</option>
              <option value="PRICE_DESC">Giá cao đến thấp</option>
            </select>

            <label className="flex items-center gap-2 rounded-lg border border-slate-700 px-3 py-2 text-sm">
              <input
                type="checkbox"
                checked={onlyDiscount}
                onChange={(e) => setOnlyDiscount(e.target.checked)}
              />
              Chỉ hàng giảm giá
            </label>
          </div>
        </section>

        {loadingProducts ? (
          <p className="text-center text-slate-400">Đang tải sản phẩm...</p>
        ) : (
          <section className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
            {[...filteredProducts]
              .sort((a, b) => {
                const priceA = a.salePrice ?? a.price;
                const priceB = b.salePrice ?? b.price;
                if (sortBy === "PRICE_ASC") return priceA - priceB;
                if (sortBy === "PRICE_DESC") return priceB - priceA;
                return 0;
              })
              .map((product) => (
                <Link
                  key={product.id}
                  href={`/san-pham/${product.id}`}
                  className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-900 transition hover:border-indigo-500"
                >
                  {product.image ? (
                    <img
                      src={product.image}
                      alt={product.name}
                      className="h-48 w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-48 items-center justify-center bg-slate-800 text-4xl">👟</div>
                  )}
                  <div className="p-4">
                    <p className="line-clamp-2 min-h-10 font-semibold">{product.name}</p>
                    <p className="mt-2 text-lg font-bold text-indigo-400">
                      {(product.salePrice ?? product.price).toLocaleString("vi-VN")}đ
                    </p>
                    {product.discountPercent ? (
                      <p className="text-xs text-rose-400">-{product.discountPercent}%</p>
                    ) : null}
                  </div>
                </Link>
              ))}
          </section>
        )}

        {!loadingProducts && filteredProducts.length === 0 ? (
          <p className="py-12 text-center text-slate-400">Không tìm thấy sản phẩm phù hợp.</p>
        ) : null}
      </main>

      {showLoginModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 px-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-700 bg-slate-900 p-6 shadow-xl">
            <div className="mb-5 flex items-center justify-between">
              <h2 className="text-xl font-bold">
                {authMode === "LOGIN" ? "Đăng nhập" : "Đăng ký"}
              </h2>
              <button
                type="button"
                onClick={() => setShowLoginModal(false)}
                className="text-slate-400 hover:text-white"
                aria-label="Đóng"
              >
                ✕
              </button>
            </div>

            <form onSubmit={authMode === "LOGIN" ? handleLogin : handleRegister} className="space-y-3">
              {authMode === "REGISTER" && (
                <input
                  type="text"
                  value={regFullName}
                  onChange={(e) => setRegFullName(e.target.value)}
                  placeholder="Họ và tên"
                  required
                  className="w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-2"
                />
              )}
              <input
                type="email"
                value={usernameOrEmail}
                onChange={(e) => setUsernameOrEmail(e.target.value)}
                placeholder="Email"
                required
                className="w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-2"
              />
              {authMode === "REGISTER" && (
                <>
                  <input
                    type="tel"
                    value={regPhone}
                    onChange={(e) => setRegPhone(e.target.value)}
                    placeholder="Số điện thoại"
                    className="w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-2"
                  />
                  <input
                    type="text"
                    value={regAddress}
                    onChange={(e) => setRegAddress(e.target.value)}
                    placeholder="Địa chỉ"
                    className="w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-2"
                  />
                </>
              )}
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Mật khẩu"
                required
                className="w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-2"
              />

              {loginMessage && (
                <p className={loginMessage.type === "success" ? "text-emerald-400" : "text-rose-400"}>
                  {loginMessage.text}
                </p>
              )}

              <button
                type="submit"
                disabled={loginLoading}
                className="w-full rounded-lg bg-indigo-600 py-2 font-semibold hover:bg-indigo-700 disabled:opacity-60"
              >
                {loginLoading ? "Đang xử lý..." : authMode === "LOGIN" ? "Đăng nhập" : "Đăng ký"}
              </button>
            </form>

            <button
              type="button"
              onClick={() => {
                setAuthMode(authMode === "LOGIN" ? "REGISTER" : "LOGIN");
                setLoginMessage(null);
              }}
              className="mt-4 text-sm text-indigo-300 hover:text-indigo-200"
            >
              {authMode === "LOGIN" ? "Chưa có tài khoản? Đăng ký" : "Đã có tài khoản? Đăng nhập"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}