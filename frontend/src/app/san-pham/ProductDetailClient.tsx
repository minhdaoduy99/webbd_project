"use client";

import React, { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { apiUrl } from "@/lib/api";

interface ProductVariant {
  id?: number | string;
  size: string | number;
  color?: string;
  groundType?: string;
  stock: number;
}

interface ProductDetail {
  id: number | string;
  name: string;
  price: number;
  basePrice?: number;
  salePrice?: number;
  discountPercent?: number;
  image: string;
  description?: string;
  brandName?: string;
  totalStock?: number;
  variants: ProductVariant[];
}

interface CartItem {
  id: number | string;
  name: string;
  price: number;
  image: string;
  size: string | number;
  color?: string;
  quantity: number;
}

const GROUND_LABELS: Record<string, string> = {
  TF: "Sân cỏ nhân tạo (TF)",
  FG: "Sân cỏ tự nhiên (FG)",
  IC: "Sân Futsal / Trong nhà (IC)",
  AG: "Cỏ nhân tạo dày (AG)",
  MG: "Đa năng (MG)",
  SG: "Sân ẩm ướt (SG)",
};

function resolveImage(d: any): string {
  if (typeof d?.image === "string" && d.image.trim()) return d.image;
  if (typeof d?.thumbnailUrl === "string" && d.thumbnailUrl.trim())
    return d.thumbnailUrl;
  if (typeof d?.imageUrl === "string" && d.imageUrl.trim()) return d.imageUrl;
  if (Array.isArray(d?.images) && d.images.length > 0) {
    const first = d.images[0];
    if (typeof first === "string") return first;
    return first?.imageUrl || first?.url || "";
  }
  return "";
}

export default function ProductDetailClient() {
  const params = useParams();
  const rawId = Array.isArray(params?.id) ? params.id[0] : params?.id;

  const [product, setProduct] = useState<ProductDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [quantity, setQuantity] = useState(1);
  const [addedNotice, setAddedNotice] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    if (!rawId) return;
    let active = true;

    async function fetchDetail() {
      setLoading(true);
      setError("");
      setImgFailed(false);

      try {
        const res = await fetch(apiUrl(`/api/v1/public/products/${rawId}`));
        if (!res.ok) {
          throw new Error("Không tìm thấy sản phẩm này trong hệ thống.");
        }

        const raw = await res.json();
        const d = raw?.data ?? raw;
        if (!d || !active) return;

        const rawVariants: any[] = Array.isArray(d.variants) ? d.variants : [];
        const mappedVariants: ProductVariant[] = rawVariants.map((v, i) => ({
          id: v.id ?? i,
          size: v.size ?? 40,
          color: v.color || "Tiêu chuẩn",
          groundType: v.groundType || d.groundType || "",
          stock: Number(v.stock ?? v.quantity ?? 0),
        }));

        const basePrice = Number(d.basePrice ?? d.price ?? 0);
        const discountPercent = Number(d.discountPercent ?? 0);
        const computedSale =
          d.salePrice != null
            ? Number(d.salePrice)
            : discountPercent > 0
            ? Math.round((basePrice * (100 - discountPercent)) / 100)
            : Number(d.price ?? basePrice);

        const mappedProduct: ProductDetail = {
          id: d.id ?? rawId,
          name: d.name || "Sản phẩm bóng đá",
          price: computedSale,
          basePrice,
          salePrice: computedSale,
          discountPercent,
          image: resolveImage(d),
          description: d.description || "",
          brandName: d.brandName || d.brand?.name || "",
          totalStock: Number(d.totalStock ?? d.stock ?? 0),
          variants: mappedVariants,
        };

        setProduct(mappedProduct);
        const firstAvailable = mappedVariants.findIndex((v) => v.stock > 0);
        setSelectedIdx(firstAvailable >= 0 ? firstAvailable : 0);
        setQuantity(1);
      } catch (err: any) {
        if (active) {
          setError(err?.message || "Lỗi tải dữ liệu sản phẩm từ server.");
          setProduct(null);
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    fetchDetail();
    return () => {
      active = false;
    };
  }, [rawId]);

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 py-6 sm:py-10 px-3 sm:px-6 lg:px-8">
        <div className="max-w-5xl mx-auto animate-pulse">
          <div className="flex items-center justify-between mb-6">
            <div className="h-5 w-36 bg-gray-200 rounded" />
            <div className="h-9 w-32 bg-gray-200 rounded-xl" />
          </div>
          <div className="bg-white rounded-2xl border border-gray-200 grid grid-cols-1 md:grid-cols-2 gap-6 sm:gap-8 p-5 sm:p-10">
            <div className="h-72 sm:h-96 bg-gray-200 rounded-xl" />
            <div className="space-y-4">
              <div className="flex gap-2">
                <div className="h-6 w-28 bg-gray-200 rounded-full" />
                <div className="h-6 w-24 bg-gray-200 rounded-full" />
              </div>
              <div className="h-8 w-4/5 bg-gray-200 rounded" />
              <div className="h-9 w-1/2 bg-gray-200 rounded" />
              <div className="h-16 w-full bg-gray-200 rounded" />
              <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5 pt-2">
                {Array.from({ length: 4 }).map((_, i) => (
                  <div key={i} className="h-14 bg-gray-200 rounded-xl" />
                ))}
              </div>
              <div className="h-12 w-full bg-gray-200 rounded-xl mt-6" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (error || !product) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center px-4">
        <div className="max-w-md w-full bg-white rounded-2xl border border-gray-200 p-6 text-center space-y-4 shadow-sm">
          <p className="text-base font-bold text-gray-900">
            {error || "Không tìm thấy sản phẩm."}
          </p>
          <Link
            href="/"
            className="inline-flex items-center justify-center px-5 py-2.5 rounded-xl bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-700 transition"
          >
            ← Quay lại Trang chủ
          </Link>
        </div>
      </div>
    );
  }

  const hasVariants = product.variants && product.variants.length > 0;
  const activeVariant = hasVariants
    ? product.variants[selectedIdx] || product.variants[0]
    : null;
  const totalStock = hasVariants
    ? product.variants.reduce((sum, v) => sum + (v.stock || 0), 0)
    : product.totalStock ?? 0;
  const currentStock = activeVariant ? activeVariant.stock : totalStock;
  const isOutOfStock = currentStock <= 0;

  const handleAddToCart = () => {
    if (isOutOfStock) return;
    try {
      const saved = localStorage.getItem("cart");
      const existing: CartItem[] = saved ? JSON.parse(saved) : [];
      const chosenSize = activeVariant ? activeVariant.size : 40;
      const chosenColor = activeVariant?.color;

      const idx = existing.findIndex(
        (item) =>
          String(item.id) === String(product.id) &&
          String(item.size) === String(chosenSize)
      );

      if (idx > -1) {
        existing[idx].quantity = Math.min(
          existing[idx].quantity + quantity,
          Math.max(currentStock, 1)
        );
      } else {
        existing.push({
          id: product.id,
          name: product.name,
          price: product.price,
          image: product.image,
          size: chosenSize,
          color: chosenColor,
          quantity,
        });
      }

      localStorage.setItem("cart", JSON.stringify(existing));
      window.dispatchEvent(new Event("storage"));
      setAddedNotice(true);
      setTimeout(() => setAddedNotice(false), 3500);
    } catch (err) {
      console.error("Lỗi lưu giỏ hàng:", err);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 text-gray-900 py-6 sm:py-10 px-3 sm:px-6 lg:px-8">
      <div className="max-w-5xl mx-auto">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-5 sm:mb-6">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-indigo-600 hover:text-indigo-800"
          >
            ← Quay lại Trang chủ
          </Link>
          <Link
            href="/gio-hang"
            className="inline-flex items-center gap-2 text-sm font-semibold bg-white border border-gray-200 px-3.5 py-2 rounded-xl hover:border-indigo-500 transition"
          >
            🛒 Xem giỏ hàng
          </Link>
        </div>

        <div className="bg-white rounded-2xl shadow-sm border border-gray-200 overflow-hidden grid grid-cols-1 md:grid-cols-2 gap-6 sm:gap-8 p-4 sm:p-6 md:p-10">
          <div className="bg-gray-50 border border-gray-100 rounded-xl overflow-hidden flex items-center justify-center relative p-4 min-h-64 sm:min-h-80">
            {product.image && !imgFailed ? (
              <img
                src={
                  product.image.startsWith("/")
                    ? apiUrl(product.image)
                    : product.image
                }
                alt={product.name}
                onError={(e) => {
                  const target = e.currentTarget;
                  if (!target.dataset.retried && product.image.startsWith("/")) {
                    target.dataset.retried = "1";
                    target.src = product.image;
                  } else {
                    setImgFailed(true);
                  }
                }}
                className="w-full h-64 sm:h-80 md:h-96 object-contain"
              />
            ) : (
              <div className="w-full h-64 sm:h-80 flex flex-col items-center justify-center text-gray-400 text-sm">
                <span>Chưa có hình ảnh sản phẩm</span>
              </div>
            )}

            {product.discountPercent && product.discountPercent > 0 ? (
              <span className="absolute top-3 left-3 px-2.5 py-1 rounded-lg bg-rose-600 text-white text-xs font-bold">
                -{product.discountPercent}%
              </span>
            ) : null}
          </div>

          <div className="flex flex-col justify-between space-y-6">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-indigo-600 bg-indigo-50 px-3 py-1 rounded-full">
                  Mã SP: #{product.id}
                </span>
                {product.brandName && (
                  <span className="text-xs font-semibold px-3 py-1 rounded-full bg-gray-100 text-gray-700">
                    {product.brandName}
                  </span>
                )}
                <span
                  className={`text-xs font-semibold px-3 py-1 rounded-full ${
                    totalStock > 0
                      ? "bg-emerald-50 text-emerald-700"
                      : "bg-rose-50 text-rose-600"
                  }`}
                >
                  {totalStock > 0
                    ? `Tổng kho: ${totalStock} sản phẩm`
                    : "Tạm hết hàng"}
                </span>
              </div>

              <h1 className="text-xl sm:text-2xl md:text-3xl font-extrabold text-gray-900 mt-3 leading-snug">
                {product.name}
              </h1>

              <div className="flex flex-wrap items-baseline gap-3 mt-3 sm:mt-4">
                <p className="text-2xl sm:text-3xl font-extrabold text-rose-600">
                  {product.price.toLocaleString("vi-VN")} đ
                </p>
                {product.basePrice && product.basePrice > product.price && (
                  <p className="text-sm sm:text-base text-gray-400 line-through">
                    {product.basePrice.toLocaleString("vi-VN")} đ
                  </p>
                )}
              </div>

              {product.description && (
                <p className="text-sm text-gray-600 mt-4 leading-relaxed">
                  {product.description}
                </p>
              )}

              <div className="mt-6">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                  <span className="text-sm font-semibold text-gray-800">
                    Chọn phân loại / Size:
                  </span>
                  {activeVariant && (
                    <span className="text-xs font-semibold text-indigo-600">
                      Đang chọn: {activeVariant.size}
                      {activeVariant.color &&
                      activeVariant.color !== "Tiêu chuẩn"
                        ? ` - ${activeVariant.color}`
                        : ""}{" "}
                      ({currentStock > 0 ? `Còn ${currentStock}` : "Hết hàng"})
                    </span>
                  )}
                </div>

                {hasVariants ? (
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
                    {product.variants.map((v, idx) => {
                      const out = v.stock <= 0;
                      const isSelected = idx === selectedIdx;
                      return (
                        <button
                          key={v.id ?? `${v.size}-${idx}`}
                          type="button"
                          onClick={() => {
                            setSelectedIdx(idx);
                            setQuantity(1);
                          }}
                          className={`py-2.5 px-2 rounded-xl border text-center transition cursor-pointer flex flex-col items-center justify-center ${
                            isSelected
                              ? "bg-indigo-600 text-white border-indigo-600 shadow-sm"
                              : out
                              ? "bg-gray-100 text-gray-400 border-gray-200 line-through"
                              : "bg-white text-gray-800 border-gray-300 hover:border-indigo-500"
                          }`}
                        >
                          <span className="text-sm font-bold">{v.size}</span>
                          <span
                            className={`text-[11px] mt-0.5 ${
                              isSelected
                                ? "text-indigo-100"
                                : out
                                ? "text-rose-400"
                                : "text-gray-500"
                            }`}
                          >
                            {out ? "Hết hàng" : `Còn ${v.stock}`}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800">
                    Sản phẩm này chưa được cập nhật phân loại size trong kho.
                  </div>
                )}

                {activeVariant &&
                  (activeVariant.color || activeVariant.groundType) && (
                    <div className="mt-3 flex flex-wrap gap-2 text-xs text-gray-600">
                      {activeVariant.color && (
                        <span className="bg-gray-100 px-2.5 py-1 rounded-md">
                          Màu: <strong>{activeVariant.color}</strong>
                        </span>
                      )}
                      {activeVariant.groundType && (
                        <span className="bg-gray-100 px-2.5 py-1 rounded-md">
                          Loại:{" "}
                          <strong>
                            {GROUND_LABELS[activeVariant.groundType] ||
                              activeVariant.groundType}
                          </strong>
                        </span>
                      )}
                    </div>
                  )}
              </div>

              {!isOutOfStock && (
                <div className="mt-5 flex flex-wrap items-center gap-3 sm:gap-4">
                  <span className="text-sm font-semibold text-gray-800">
                    Số lượng:
                  </span>
                  <div className="inline-flex items-center border border-gray-300 rounded-lg overflow-hidden">
                    <button
                      type="button"
                      onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                      className="px-3 py-1.5 bg-gray-50 hover:bg-gray-100 text-gray-700 font-bold cursor-pointer"
                    >
                      −
                    </button>
                    <span className="px-4 py-1.5 text-sm font-bold">
                      {quantity}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setQuantity((q) =>
                          Math.min(Math.max(currentStock, 1), q + 1)
                        )
                      }
                      className="px-3 py-1.5 bg-gray-50 hover:bg-gray-100 text-gray-700 font-bold cursor-pointer"
                    >
                      +
                    </button>
                  </div>
                  <span className="text-xs text-gray-500">
                    (Tối đa {currentStock} sản phẩm)
                  </span>
                </div>
              )}
            </div>

            <div className="space-y-3 pt-4 border-t border-gray-100">
              <button
                type="button"
                disabled={isOutOfStock}
                onClick={handleAddToCart}
                className={`w-full font-bold py-3.5 px-4 rounded-xl transition text-sm sm:text-base ${
                  isOutOfStock
                    ? "bg-gray-300 text-gray-500 cursor-not-allowed"
                    : "bg-gray-900 hover:bg-indigo-600 text-white cursor-pointer"
                }`}
              >
                {isOutOfStock
                  ? "Sản phẩm tạm hết hàng"
                  : `🛒 Thêm vào giỏ hàng (${activeVariant?.size ?? 40} • SL: ${quantity})`}
              </button>

              {addedNotice && (
                <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-medium flex flex-wrap items-center justify-between gap-2">
                  <span>
                    Đã thêm <strong>{product.name}</strong> (Size{" "}
                    {activeVariant?.size ?? 40})!
                  </span>
                  <Link
                    href="/gio-hang"
                    className="underline font-bold text-emerald-800"
                  >
                    Mở giỏ hàng →
                  </Link>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}