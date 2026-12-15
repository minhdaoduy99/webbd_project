"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { apiUrl } from "@/lib/api";

interface OrderItem {
  name: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
}

interface Order {
  id: string | number;
  orderCode: string;
  customerName: string;
  customerPhone: string;
  shippingAddress: string;
  total: number;
  status: string;
  createdAt: string;
  totalQty: number;
  items: OrderItem[];
}

const ORDER_STEPS = [
  { key: "PENDING", label: "Chờ xác nhận" },
  { key: "SHIPPING", label: "Đang giao hàng" },
  { key: "DELIVERED", label: "Đã giao hàng" },
] as const;

const STATUS_META: Record<
  string,
  { label: string; badgeClass: string }
> = {
  PENDING: {
    label: "Chờ xác nhận",
    badgeClass: "bg-amber-950/80 text-amber-300 border border-amber-800/80",
  },
  SHIPPING: {
    label: "Đang giao hàng",
    badgeClass: "bg-indigo-950/80 text-indigo-300 border border-indigo-800/80",
  },
  DELIVERED: {
    label: "Đã giao hàng",
    badgeClass: "bg-emerald-950/80 text-emerald-300 border border-emerald-800/80",
  },
  CANCELLED: {
    label: "Đã hủy",
    badgeClass: "bg-rose-950/80 text-rose-300 border border-rose-800/80",
  },
};

function normalizeStatus(status?: string): string {
  const upper = (status || "PENDING").trim().toUpperCase();
  if (upper === "SHIPPED") return "SHIPPING";
  if (upper === "COMPLETED") return "DELIVERED";
  if (upper === "CANCELED") return "CANCELLED";
  return upper;
}

function getStepIndex(status: string): number {
  const normalized = normalizeStatus(status);
  const idx = ORDER_STEPS.findIndex((s) => s.key === normalized);
  return idx >= 0 ? idx : 0;
}

export default function OrdersPage() {
  const [keyword, setKeyword] = useState("");
  const [orders, setOrders] = useState<Order[]>([]);
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const fetchOrders = useCallback(async (searchVal: string) => {
    const trimmed = searchVal.trim();
    if (!trimmed) return;

    setLoading(true);
    setErrorMsg(null);
    setSearched(true);

    try {
      const res = await fetch(
        apiUrl(
          `/api/v1/public/orders/lookup?keyword=${encodeURIComponent(trimmed)}`
        ),
        { cache: "no-store" }
      );

      if (!res.ok) {
        throw new Error("Không thể kết nối tới máy chủ để tra cứu đơn hàng.");
      }

      const raw = await res.json();
      const list = Array.isArray(raw) ? raw : raw?.data || raw?.content || [];
      setOrders(Array.isArray(list) ? list : []);
      localStorage.setItem("lastOrderLookup", trimmed);
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : "Đã xảy ra lỗi khi tải đơn hàng.";
      setErrorMsg(message);
      setOrders([]);
    } finally {
      setLoading(false);
    }
  }, []);

  // Tự động tra cứu nếu có ?keyword=... trên URL hoặc đã tra cứu trước đó
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const fromUrl = params.get("keyword");
    const saved = localStorage.getItem("lastOrderLookup");
    const initial = fromUrl || saved || "";
    if (initial) {
      setKeyword(initial);
      fetchOrders(initial);
    }
  }, [fetchOrders]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    fetchOrders(keyword);
  };

  const filteredOrders = useMemo(() => {
    if (statusFilter === "ALL") return orders;
    return orders.filter((o) => normalizeStatus(o.status) === statusFilter);
  }, [orders, statusFilter]);

  return (
    <div className="min-h-screen bg-[#0B1120] text-slate-100">
      {/* Header */}
      <header className="sticky top-0 z-30 bg-slate-900/95 backdrop-blur border-b border-slate-800">
        <div className="max-w-5xl mx-auto px-3 sm:px-6 h-16 flex items-center justify-between gap-3">
          <Link
            href="/"
            className="flex items-center gap-1.5 sm:gap-2 font-extrabold text-lg sm:text-xl text-indigo-400 shrink-0"
          >
            <span>👟</span>
            <span>SoccerStore</span>
          </Link>
          <div className="flex items-center gap-3 sm:gap-4">
            <Link
              href="/gio-hang"
              className="text-xs sm:text-sm font-semibold text-slate-300 hover:text-indigo-400 transition whitespace-nowrap"
            >
              🛒 Giỏ hàng
            </Link>
            <Link
              href="/"
              className="text-xs sm:text-sm font-semibold text-slate-300 hover:text-indigo-400 transition whitespace-nowrap"
            >
              ← Mua sắm
            </Link>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-3 sm:px-6 py-6 sm:py-8 space-y-5 sm:space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-slate-100">
              Lịch sử đơn hàng của tôi
            </h1>
            <p className="text-xs sm:text-sm text-slate-400 mt-1">
              Nhập số điện thoại đặt hàng hoặc mã đơn hàng (ORD-...) để theo dõi
              tiến trình giao hàng.
            </p>
          </div>

          {searched && keyword.trim() && !loading && (
            <button
              type="button"
              onClick={() => fetchOrders(keyword)}
              className="text-xs font-semibold px-3 py-1.5 rounded-lg border border-slate-700 bg-slate-900 hover:border-indigo-500 text-indigo-300 transition cursor-pointer"
            >
              ↻ Làm mới trạng thái
            </button>
          )}
        </div>

        {/* Form tra cứu */}
        <form
          onSubmit={handleSubmit}
          className="bg-slate-900 rounded-2xl border border-slate-800 p-3.5 sm:p-4 flex flex-col sm:flex-row gap-3"
        >
          <div className="relative flex-1 min-w-0">
            <input
              type="text"
              required
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              placeholder="Nhập SĐT (VD: 0987654321) hoặc Mã đơn (VD: ORD-17...)"
              className="w-full min-w-0 rounded-xl border border-slate-700 bg-slate-800/70 pl-4 pr-9 py-2.5 text-sm text-slate-100 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none"
            />
            {keyword && (
              <button
                type="button"
                aria-label="Xóa từ khóa"
                onClick={() => {
                  setKeyword("");
                  setOrders([]);
                  setSearched(false);
                  setErrorMsg(null);
                  setStatusFilter("ALL");
                  localStorage.removeItem("lastOrderLookup");
                }}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400 hover:text-slate-200 cursor-pointer"
              >
                ✕
              </button>
            )}
          </div>
          <button
            type="submit"
            disabled={loading}
            className="w-full sm:w-auto px-6 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-400 text-white text-sm font-bold transition cursor-pointer shrink-0"
          >
            {loading ? "Đang tra cứu..." : "Tra cứu đơn hàng"}
          </button>
        </form>

        {/* Bộ lọc nhanh theo trạng thái khi có kết quả */}
        {!loading && orders.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            {[
              { key: "ALL", label: `Tất cả (${orders.length})` },
              { key: "PENDING", label: "Chờ xác nhận" },
              { key: "SHIPPING", label: "Đang giao hàng" },
              { key: "DELIVERED", label: "Đã giao hàng" },
              { key: "CANCELLED", label: "Đã hủy" },
            ].map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setStatusFilter(tab.key)}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition cursor-pointer ${
                  statusFilter === tab.key
                    ? "bg-indigo-600 text-white border-indigo-600"
                    : "bg-slate-900 text-slate-300 border-slate-700 hover:border-indigo-500"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        )}

        {/* Loading Skeleton */}
        {loading ? (
          <div className="space-y-4">
            {[1, 2].map((i) => (
              <div
                key={i}
                className="rounded-2xl bg-slate-900 border border-slate-800 p-5 animate-pulse space-y-4"
              >
                <div className="flex justify-between gap-4">
                  <div className="space-y-2 flex-1">
                    <div className="h-5 w-44 bg-slate-800 rounded" />
                    <div className="h-3.5 w-60 bg-slate-800 rounded" />
                  </div>
                  <div className="h-6 w-28 bg-slate-800 rounded" />
                </div>
                <div className="grid grid-cols-3 gap-4 pt-2">
                  <div className="h-2 bg-slate-800 rounded-full" />
                  <div className="h-2 bg-slate-800 rounded-full" />
                  <div className="h-2 bg-slate-800 rounded-full" />
                </div>
                <div className="h-12 w-full bg-slate-800 rounded-xl" />
              </div>
            ))}
          </div>
        ) : errorMsg ? (
          <div className="bg-rose-950/40 border border-rose-800/60 text-rose-300 rounded-2xl p-5 text-sm flex flex-wrap items-center justify-between gap-3">
            <span>{errorMsg}</span>
            <button
              type="button"
              onClick={() => fetchOrders(keyword)}
              className="px-3.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold cursor-pointer"
            >
              Thử lại
            </button>
          </div>
        ) : searched && orders.length === 0 ? (
          <div className="bg-slate-900 rounded-2xl border border-slate-800 p-8 sm:p-10 text-center space-y-2">
            <p className="text-base font-bold text-slate-200">
              Không tìm thấy đơn hàng nào
            </p>
            <p className="text-xs sm:text-sm text-slate-400">
              Vui lòng kiểm tra lại đúng số điện thoại hoặc mã đơn hàng bạn đã
              dùng khi đặt hàng.
            </p>
          </div>
        ) : searched && filteredOrders.length === 0 ? (
          <div className="bg-slate-900 rounded-2xl border border-slate-800 p-8 text-center space-y-2">
            <p className="text-sm text-slate-300">
              Không có đơn hàng nào ở trạng thái này.
            </p>
            <button
              type="button"
              onClick={() => setStatusFilter("ALL")}
              className="text-xs font-semibold text-indigo-400 hover:text-indigo-300 underline cursor-pointer"
            >
              Xem tất cả đơn hàng
            </button>
          </div>
        ) : (
          <div className="space-y-4 sm:space-y-5">
            {filteredOrders.map((order) => {
              const statusUpper = normalizeStatus(order.status);
              const currentStep = getStepIndex(statusUpper);
              const isCancelled = statusUpper === "CANCELLED";
              const meta = STATUS_META[statusUpper] || {
                label: statusUpper,
                badgeClass:
                  "bg-slate-800 text-slate-300 border border-slate-700",
              };

              return (
                <div
                  key={order.id}
                  className="bg-slate-900 rounded-2xl border border-slate-800 p-4 sm:p-5 shadow-sm space-y-5"
                >
                  {/* Tiêu đề đơn */}
                  <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-800 pb-4">
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-extrabold text-sm sm:text-base text-slate-100 break-all">
                          {order.orderCode}
                        </span>
                        <span
                          className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${meta.badgeClass}`}
                        >
                          {meta.label} ({statusUpper})
                        </span>
                      </div>
                      <p className="text-xs text-slate-400">
                        Người nhận:{" "}
                        <span className="text-slate-200 font-medium">
                          {order.customerName}
                        </span>{" "}
                        - {order.customerPhone}
                      </p>
                      <p className="text-xs text-slate-400 break-words">
                        Địa chỉ: {order.shippingAddress}
                      </p>
                      {order.createdAt && (
                        <p className="text-xs text-slate-500">
                          Ngày đặt:{" "}
                          {new Date(order.createdAt).toLocaleString("vi-VN")}
                        </p>
                      )}
                    </div>

                    <div className="text-left sm:text-right shrink-0">
                      <span className="text-xs text-slate-400 block">
                        Tổng thanh toán ({order.totalQty} SP)
                      </span>
                      <span className="text-base sm:text-lg font-extrabold text-rose-500">
                        {Number(order.total || 0).toLocaleString("vi-VN")} đ
                      </span>
                    </div>
                  </div>

                  {/* Thanh tiến trình PENDING -> SHIPPING -> DELIVERED */}
                  {isCancelled ? (
                    <div className="p-3 rounded-xl bg-rose-950/40 border border-rose-900/60 text-xs text-rose-300 font-medium">
                      Đơn hàng này đã bị hủy.
                    </div>
                  ) : (
                    <div className="grid grid-cols-3 gap-2 sm:gap-4 pt-1">
                      {ORDER_STEPS.map((step, idx) => {
                        const isReached = idx <= currentStep;
                        const isCurrent = idx === currentStep;
                        return (
                          <div
                            key={step.key}
                            className="flex flex-col items-center"
                          >
                            <div
                              className={`w-full h-2 rounded-full mb-2 transition-colors ${
                                isReached ? "bg-emerald-500" : "bg-slate-800"
                              }`}
                            />
                            <div
                              className={`w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-bold mb-1 ${
                                isReached
                                  ? "bg-emerald-500 text-slate-950"
                                  : "bg-slate-800 text-slate-500"
                              } ${
                                isCurrent
                                  ? "ring-2 ring-emerald-400/50 ring-offset-2 ring-offset-slate-900"
                                  : ""
                              }`}
                            >
                              {isReached ? "✓" : idx + 1}
                            </div>
                            <span
                              className={`text-[11px] sm:text-xs text-center leading-tight ${
                                isReached
                                  ? "text-emerald-400 font-bold"
                                  : "text-slate-500 font-medium"
                              }`}
                            >
                              {step.label}
                            </span>
                            <span className="text-[10px] text-slate-500 mt-0.5">
                              {step.key}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* Chi tiết sản phẩm */}
                  {Array.isArray(order.items) && order.items.length > 0 && (
                    <div className="pt-3 border-t border-slate-800 space-y-2">
                      {order.items.map((item, idx) => (
                        <div
                          key={idx}
                          className="flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm bg-[#0B1120]/70 px-3.5 py-2.5 rounded-xl border border-slate-800/80"
                        >
                          <div className="font-medium text-slate-200 min-w-0">
                            {item.name}
                            <span className="ml-2 text-xs text-indigo-400 font-bold">
                              x{item.quantity}
                            </span>
                          </div>
                          <div className="font-semibold text-slate-300 shrink-0">
                            {Number(
                              item.lineTotal ?? item.unitPrice ?? 0
                            ).toLocaleString("vi-VN")}{" "}
                            đ
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}