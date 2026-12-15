"use client";

import React, { Suspense, useState, useEffect, useMemo, useCallback } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { apiUrl } from "@/lib/api";

interface CategoryProduct {
  id: number | string;
  name: string;
  brand: string;
  categoryName: string;
  categoryGroup: "giay-bong-da" | "phu-kien";
  surface?: "TF" | "FG" | "IC";
  price: number;
  oldPrice?: number;
  discount?: number;
  totalStock?: number;
  image: string;
}

const PAGE_TITLES: Record<string, string> = {
  "san-pham": "Tất Cả Sản Phẩm",
  "giay-bong-da": "Giày Bóng Đá Chính Hãng",
  "thuong-hieu": "Thương Hiệu Nổi Bật",
  "phu-kien": "Phụ Kiện Bóng Đá",
  "clear-stock": "Clear Stock – Xả Kho Giá Sốc",
  "dich-vu": "Dịch Vụ Chăm Sóc & In Giày",
  "huong-dan": "Hướng Dẫn Chọn Size & Mua Hàng",
};

const ACCESSORY_KEYWORDS = [
  "phụ kiện",
  "phu-kien",
  "găng tay",
  "quần áo",
  "quả bóng",
  "tất",
  "lót giày",
  "túi",
  "bọc ống",
];

function detectCategoryGroup(
  categoryName: string,
  productName: string
): "giay-bong-da" | "phu-kien" {
  const combined = `${categoryName} ${productName}`.toLowerCase();
  return ACCESSORY_KEYWORDS.some((kw) => combined.includes(kw))
    ? "phu-kien"
    : "giay-bong-da";
}

function detectSurface(
  rawSurface: unknown,
  categoryName: string,
  productName: string
): "TF" | "FG" | "IC" | undefined {
  const explicit = String(rawSurface || "").toUpperCase();
  if (explicit === "TF" || explicit === "FG" || explicit === "IC") {
    return explicit;
  }

  const combined = `${categoryName} ${productName}`.toLowerCase();
  if (combined.includes("futsal") || /\bic\b/.test(combined)) return "IC";
  if (combined.includes("cỏ tự nhiên") || /\bfg\b/.test(combined)) return "FG";
  if (combined.includes("cỏ nhân tạo") || /\btf\b/.test(combined)) return "TF";
  return undefined;
}

function resolveProductImage(p: Record<string, unknown>): string {
  const direct = p.thumbnailUrl || p.image || p.imageUrl || p.hinhAnh;
  if (typeof direct === "string" && direct.trim()) return direct.trim();
  if (Array.isArray(p.images) && p.images.length > 0) {
    const first = p.images[0] as Record<string, unknown> | string;
    if (typeof first === "string") return first;
    if (typeof first?.imageUrl === "string") return first.imageUrl;
    if (typeof first?.url === "string") return first.url;
  }
  return "";
}

function CategoryImage({ src, alt }: { src: string; alt: string }) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div className="w-full h-full flex items-center justify-center bg-gray-100 text-gray-400 text-xs">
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
      className="w-full h-full object-cover hover:scale-105 transition duration-300"
    />
  );
}

function CategoryGridSkeleton({ count = 8 }: { count?: number }) {
  return (
    <div className="grid grid-cols-1 min-[420px]:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="bg-white rounded-2xl border border-gray-200 overflow-hidden animate-pulse flex flex-col"
        >
          <div className="h-48 sm:h-56 bg-gray-200" />
          <div className="p-4 space-y-3 flex-1 flex flex-col">
            <div className="h-3 w-1/3 bg-gray-200 rounded" />
            <div className="space-y-1.5">
              <div className="h-4 w-full bg-gray-200 rounded" />
              <div className="h-4 w-2/3 bg-gray-200 rounded" />
            </div>
            <div className="mt-auto pt-3 flex items-center justify-between">
              <div className="h-6 w-24 bg-gray-200 rounded" />
              <div className="h-8 w-20 bg-gray-200 rounded-lg" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

function DynamicCategoryContent() {
  const params = useParams();
  const slugs = Array.isArray(params?.slug) ? params.slug : [params?.slug || ""];
  const mainSlug = (slugs[0] || "").toLowerCase();
  const subSlug = (slugs[1] || "").toLowerCase();

  const [items, setItems] = useState<CategoryProduct[]>([]);
  const [brandOptions, setBrandOptions] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [selectedBrand, setSelectedBrand] = useState<string>("ALL");
  const [selectedSurface, setSelectedSurface] = useState<string>("ALL");
  const [serviceForm, setServiceForm] = useState({
    name: "",
    phone: "",
    service: "In tên & số lên giày",
    note: "",
  });
  const [serviceSent, setServiceSent] = useState(false);

  // Debounce tìm kiếm 350ms
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(searchTerm), 350);
    return () => clearTimeout(timer);
  }, [searchTerm]);

  // Gọi 100% dữ liệu thật từ Backend
  const loadApi = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [prodRes, brandRes] = await Promise.all([
        fetch(apiUrl("/api/v1/public/products")),
        fetch(apiUrl("/api/v1/public/brands")).catch(() => null),
      ]);

      if (!prodRes.ok) {
        throw new Error("Không thể tải danh sách sản phẩm từ máy chủ.");
      }

      const raw = await prodRes.json();
      const list = Array.isArray(raw) ? raw : raw.data || raw.content || [];

      const mapped: CategoryProduct[] = list.map(
        (p: Record<string, unknown>, i: number) => {
          const basePrice = Number(p.basePrice ?? p.price ?? 0);
          const discount = Number(p.discountPercent ?? p.discount_percent ?? 0);
          const salePrice =
            p.salePrice != null
              ? Number(p.salePrice)
              : discount > 0
              ? Math.round((basePrice * (100 - discount)) / 100)
              : basePrice;

          const name = String(p.name || `Sản phẩm #${i + 1}`);
          const categoryName = String(p.categoryName || "");
          const brand = String(p.brandName || p.brand || "SoccerStore");

          return {
            id: (p.id as number | string) ?? i + 1,
            name,
            brand,
            categoryName,
            categoryGroup: detectCategoryGroup(categoryName, name),
            surface: detectSurface(p.groundType || p.surface, categoryName, name),
            price: salePrice,
            oldPrice: basePrice > salePrice ? basePrice : undefined,
            discount: discount > 0 ? discount : undefined,
            totalStock:
              p.totalStock !== undefined && p.totalStock !== null
                ? Number(p.totalStock)
                : undefined,
            image: resolveProductImage(p),
          };
        }
      );

      setItems(mapped);

      let brandsFromApi: string[] = [];
      if (brandRes && brandRes.ok) {
        const bData = await brandRes.json();
        if (Array.isArray(bData)) {
          brandsFromApi = bData
            .map((b: Record<string, unknown>) => String(b.name || ""))
            .filter(Boolean);
        }
      }

      const derivedBrands = Array.from(
        new Set([
          ...brandsFromApi,
          ...mapped.map((m) => m.brand).filter(Boolean),
        ])
      );
      setBrandOptions(derivedBrands);
    } catch (err: unknown) {
      setItems([]);
      setError(
        err instanceof Error
          ? err.message
          : "Không thể kết nối tới Backend. Vui lòng thử lại."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!mainSlug.includes("dich-vu") && !mainSlug.includes("huong-dan")) {
      loadApi();
    } else {
      setLoading(false);
    }
  }, [mainSlug, loadApi]);

  // Tự chọn bộ lọc nếu đường dẫn có slug con (ví dụ /thuong-hieu/nike hoặc /giay-bong-da/tf)
  useEffect(() => {
    if (!subSlug) return;
    const matchedBrand = brandOptions.find((b) =>
      subSlug.includes(b.toLowerCase())
    );
    if (matchedBrand) setSelectedBrand(matchedBrand);
    if (subSlug.includes("tf")) setSelectedSurface("TF");
    if (subSlug.includes("fg")) setSelectedSurface("FG");
    if (subSlug.includes("ic")) setSelectedSurface("IC");
  }, [subSlug, brandOptions]);

  const title = PAGE_TITLES[mainSlug] || `Danh mục: ${slugs.join(" / ")}`;

  const filtered = useMemo(() => {
    const q = debouncedSearch.trim().toLowerCase();
    return items.filter((item) => {
      if (mainSlug === "phu-kien" && item.categoryGroup !== "phu-kien") {
        return false;
      }
      if (mainSlug === "giay-bong-da" && item.categoryGroup !== "giay-bong-da") {
        return false;
      }
      if (mainSlug === "clear-stock" && !item.discount) {
        return false;
      }
      if (
        selectedBrand !== "ALL" &&
        item.brand.toLowerCase() !== selectedBrand.toLowerCase()
      ) {
        return false;
      }
      if (selectedSurface !== "ALL" && item.surface !== selectedSurface) {
        return false;
      }
      if (
        q &&
        !item.name.toLowerCase().includes(q) &&
        !item.brand.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [items, mainSlug, selectedBrand, selectedSurface, debouncedSearch]);

  // 1. TRANG DỊCH VỤ
  if (mainSlug.includes("dich-vu")) {
    return (
      <div className="min-h-screen bg-gray-50 py-6 sm:py-10 px-3 sm:px-4">
        <div className="max-w-3xl mx-auto bg-white rounded-2xl border border-gray-200 p-5 sm:p-8 shadow-sm space-y-6">
          <Link
            href="/"
            className="text-sm font-semibold text-indigo-600 hover:underline"
          >
            ← Quay lại Trang chủ
          </Link>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900">
            {title}
          </h1>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-sm">
            <div className="p-4 rounded-xl bg-indigo-50 border border-indigo-100">
              <p className="font-bold text-indigo-900">In tên & số giày</p>
              <p className="text-gray-600 mt-1">
                In ép nhiệt bền màu, lấy ngay trong 15 phút (50.000 ₫).
              </p>
            </div>
            <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-100">
              <p className="font-bold text-emerald-900">Vệ sinh & khử mùi</p>
              <p className="text-gray-600 mt-1">
                Làm sạch sâu không bong keo (80.000 ₫).
              </p>
            </div>
            <div className="p-4 rounded-xl bg-amber-50 border border-amber-100">
              <p className="font-bold text-amber-900">Khâu đế & dán keo</p>
              <p className="text-gray-600 mt-1">
                Khâu full đế chắc chắn, bảo hành 6 tháng (100.000 ₫).
              </p>
            </div>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              setServiceSent(true);
            }}
            className="space-y-4 pt-4 border-t border-gray-100"
          >
            <h2 className="text-lg font-bold text-gray-900">Đặt lịch dịch vụ</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <input
                required
                value={serviceForm.name}
                onChange={(e) =>
                  setServiceForm({ ...serviceForm, name: e.target.value })
                }
                placeholder="Họ và tên"
                className="w-full min-w-0 border border-gray-300 rounded-xl px-4 py-2.5 text-sm text-gray-900"
              />
              <input
                required
                value={serviceForm.phone}
                onChange={(e) =>
                  setServiceForm({ ...serviceForm, phone: e.target.value })
                }
                placeholder="Số điện thoại"
                className="w-full min-w-0 border border-gray-300 rounded-xl px-4 py-2.5 text-sm text-gray-900"
              />
            </div>
            <select
              value={serviceForm.service}
              onChange={(e) =>
                setServiceForm({ ...serviceForm, service: e.target.value })
              }
              className="w-full min-w-0 border border-gray-300 rounded-xl px-4 py-2.5 text-sm text-gray-900"
            >
              <option>In tên & số lên giày</option>
              <option>Vệ sinh & bảo dưỡng giày</option>
              <option>Khâu đế & dán keo</option>
            </select>
            <textarea
              rows={3}
              value={serviceForm.note}
              onChange={(e) =>
                setServiceForm({ ...serviceForm, note: e.target.value })
              }
              placeholder="Ghi chú (tên/số muốn in, thời gian ghé shop...)"
              className="w-full min-w-0 border border-gray-300 rounded-xl px-4 py-2.5 text-sm text-gray-900"
            />
            {serviceSent && (
              <div className="p-3 rounded-xl bg-emerald-50 text-emerald-700 text-sm font-semibold">
                Đã gửi yêu cầu dịch vụ thành công! Shop sẽ gọi xác nhận sớm.
              </div>
            )}
            <button
              type="submit"
              className="w-full sm:w-auto bg-indigo-600 hover:bg-indigo-700 text-white font-bold px-6 py-3 rounded-xl text-sm cursor-pointer"
            >
              Gửi yêu cầu
            </button>
          </form>
        </div>
      </div>
    );
  }

  // 2. TRANG HƯỚNG DẪN
  if (mainSlug.includes("huong-dan")) {
    return (
      <div className="min-h-screen bg-gray-50 py-6 sm:py-10 px-3 sm:px-4">
        <div className="max-w-3xl mx-auto bg-white rounded-2xl border border-gray-200 p-5 sm:p-8 shadow-sm space-y-6">
          <Link
            href="/"
            className="text-sm font-semibold text-indigo-600 hover:underline"
          >
            ← Quay lại Trang chủ
          </Link>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900">
            {title}
          </h1>

          <div>
            <h2 className="text-lg font-bold text-gray-900 mb-3">
              1. Bảng quy đổi Size giày chuẩn (39 – 42)
            </h2>
            <div className="overflow-x-auto rounded-xl border border-gray-200">
              <table className="w-full min-w-[360px] text-sm text-gray-800">
                <thead className="bg-gray-100">
                  <tr>
                    <th className="p-3 text-left border-b">Size EU</th>
                    <th className="p-3 text-left border-b">
                      Chiều dài bàn chân
                    </th>
                    <th className="p-3 text-left border-b">Phù hợp</th>
                  </tr>
                </thead>
                <tbody>
                  <tr className="border-b">
                    <td className="p-3 font-bold">39</td>
                    <td className="p-3">24.0 – 24.5 cm</td>
                    <td className="p-3">Chân thon</td>
                  </tr>
                  <tr className="border-b">
                    <td className="p-3 font-bold">40</td>
                    <td className="p-3">24.5 – 25.0 cm</td>
                    <td className="p-3">Form tiêu chuẩn</td>
                  </tr>
                  <tr className="border-b">
                    <td className="p-3 font-bold">41</td>
                    <td className="p-3">25.5 – 26.0 cm</td>
                    <td className="p-3">Chân bè nhẹ</td>
                  </tr>
                  <tr>
                    <td className="p-3 font-bold">42</td>
                    <td className="p-3">26.0 – 26.5 cm</td>
                    <td className="p-3">Chân dài / bè</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          <div>
            <h2 className="text-lg font-bold text-gray-900 mb-2">
              2. Chính sách đổi size & bảo hành
            </h2>
            <ul className="list-disc pl-5 text-sm text-gray-700 space-y-1.5">
              <li>
                Hỗ trợ đổi size miễn phí trong <strong>7 ngày</strong> nếu giày
                chưa qua sử dụng trên sân.
              </li>
              <li>
                Bảo hành keo và chỉ khâu <strong>6 tháng</strong> toàn quốc.
              </li>
            </ul>
          </div>
        </div>
      </div>
    );
  }

  // 3. CÁC TRANG DANH MỤC SẢN PHẨM (100% API thật)
  return (
    <div className="min-h-screen bg-gray-50 text-gray-900 py-6 sm:py-10 px-3 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto">
        <div className="flex flex-wrap items-center justify-between gap-3 sm:gap-4 mb-5 sm:mb-6">
          <div>
            <Link
              href="/"
              className="text-sm font-semibold text-indigo-600 hover:underline"
            >
              ← Quay lại Trang chủ
            </Link>
            <h1 className="text-xl sm:text-2xl md:text-3xl font-extrabold mt-1.5">
              {title}
            </h1>
          </div>
          <Link
            href="/gio-hang"
            className="bg-white border border-gray-200 px-3.5 sm:px-4 py-2 rounded-xl text-sm font-semibold hover:border-indigo-500 transition"
          >
            🛒 Giỏ hàng
          </Link>
        </div>

        {/* Ô tìm kiếm & Bộ lọc nhanh */}
        <div className="bg-white rounded-2xl border border-gray-200 p-3.5 sm:p-4 mb-6 space-y-3">
          <div className="relative">
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Tìm sản phẩm trong danh mục này..."
              className="w-full min-w-0 rounded-xl border border-gray-300 bg-gray-50 py-2 pl-4 pr-10 text-sm text-gray-900 focus:border-indigo-500 focus:bg-white focus:outline-none"
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => setSearchTerm("")}
                aria-label="Xóa tìm kiếm"
                className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-gray-400 hover:text-gray-700 cursor-pointer"
              >
                ✕
              </button>
            )}
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setSelectedBrand("ALL")}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border transition cursor-pointer ${
                selectedBrand === "ALL"
                  ? "bg-indigo-600 text-white border-indigo-600"
                  : "bg-white text-gray-700 border-gray-300 hover:border-indigo-500"
              }`}
            >
              Tất cả hãng
            </button>
            {brandOptions.map((brand) => (
              <button
                type="button"
                key={brand}
                onClick={() => setSelectedBrand(brand)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border transition cursor-pointer ${
                  selectedBrand.toLowerCase() === brand.toLowerCase()
                    ? "bg-indigo-600 text-white border-indigo-600"
                    : "bg-white text-gray-700 border-gray-300 hover:border-indigo-500"
                }`}
              >
                {brand}
              </button>
            ))}

            {mainSlug === "giay-bong-da" &&
              ["ALL", "TF", "FG", "IC"].map((sf) => (
                <button
                  type="button"
                  key={sf}
                  onClick={() => setSelectedSurface(sf)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border transition cursor-pointer ${
                    selectedSurface === sf
                      ? "bg-zinc-900 text-white border-zinc-900"
                      : "bg-white text-gray-700 border-gray-300 hover:border-zinc-900"
                  }`}
                >
                  {sf === "ALL" ? "Mọi mặt sân" : `Đinh ${sf}`}
                </button>
              ))}
          </div>
        </div>

        {/* Trạng thái tải / lỗi / danh sách sản phẩm */}
        {loading ? (
          <CategoryGridSkeleton count={8} />
        ) : error ? (
          <div className="bg-white rounded-2xl border border-rose-200 p-8 text-center space-y-3">
            <p className="text-sm font-semibold text-rose-600">{error}</p>
            <button
              type="button"
              onClick={loadApi}
              className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold cursor-pointer"
            >
              Thử lại
            </button>
          </div>
        ) : filtered.length === 0 ? (
          <div className="bg-white rounded-2xl border border-gray-200 p-10 text-center text-gray-500">
            Không có sản phẩm phù hợp bộ lọc này.{" "}
            <button
              type="button"
              onClick={() => {
                setSearchTerm("");
                setSelectedBrand("ALL");
                setSelectedSurface("ALL");
              }}
              className="text-indigo-600 font-semibold underline ml-1 cursor-pointer"
            >
              Xem tất cả
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 min-[420px]:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
            {filtered.map((item) => (
              <div
                key={item.id}
                className="bg-white rounded-2xl border border-gray-200 overflow-hidden shadow-sm hover:shadow-md transition flex flex-col"
              >
                <Link
                  href={`/san-pham/${item.id}`}
                  className="relative block h-48 sm:h-56 bg-gray-100 overflow-hidden"
                >
                  <CategoryImage src={item.image} alt={item.name} />
                  {item.discount && (
                    <span className="absolute top-3 left-3 bg-rose-600 text-white text-xs font-bold px-2.5 py-1 rounded-full">
                      -{item.discount}%
                    </span>
                  )}
                  {item.totalStock !== undefined && item.totalStock <= 0 && (
                    <span className="absolute top-3 right-3 bg-gray-900/80 text-white text-[11px] font-semibold px-2 py-0.5 rounded-md">
                      Hết hàng
                    </span>
                  )}
                </Link>
                <div className="p-3.5 sm:p-4 flex-1 flex flex-col justify-between">
                  <div>
                    <span className="text-xs font-semibold uppercase text-indigo-600">
                      {item.brand}
                      {item.surface ? ` • ${item.surface}` : ""}
                    </span>
                    <Link href={`/san-pham/${item.id}`}>
                      <h3 className="font-bold text-sm sm:text-base text-gray-900 mt-1 hover:text-indigo-600 line-clamp-2">
                        {item.name}
                      </h3>
                    </Link>
                  </div>
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="text-base sm:text-lg font-extrabold text-rose-600">
                        {item.price.toLocaleString("vi-VN")} ₫
                      </span>
                      {item.oldPrice && (
                        <span className="block text-xs text-gray-400 line-through">
                          {item.oldPrice.toLocaleString("vi-VN")} ₫
                        </span>
                      )}
                    </div>
                    <Link
                      href={`/san-pham/${item.id}`}
                      className="text-xs font-semibold bg-gray-900 hover:bg-indigo-600 text-white px-3 py-2 rounded-lg transition whitespace-nowrap"
                    >
                      Xem chi tiết
                    </Link>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export default function DynamicCategoryPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-gray-50 py-10 px-4 sm:px-6 lg:px-8">
          <div className="max-w-7xl mx-auto">
            <CategoryGridSkeleton count={8} />
          </div>
        </div>
      }
    >
      <DynamicCategoryContent />
    </Suspense>
  );
}