"use client";

import { useEffect, useState } from "react";
import api from "@/lib/api";

const STATUS_MAP: Record<string, { label: string; cls: string }> = {
  PENDING: { label: "Chờ xác nhận", cls: "bg-amber-500/20 text-amber-300" },
  SHIPPING: { label: "Đang giao", cls: "bg-blue-500/20 text-blue-300" },
  DELIVERED: { label: "Đã giao", cls: "bg-emerald-500/20 text-emerald-300" },
};

export default function OrdersHistoryPage() {
  const [orders, setOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get("/api/orders/me")
      .then((res) => setOrders(Array.isArray(res.data) ? res.data : res.data?.content || []))
      .catch(() => setOrders([]))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="p-6 text-zinc-400">Đang tải đơn hàng...</div>;

  return (
    <div className="max-w-4xl mx-auto p-6 space-y-4">
      <h1 className="text-2xl font-bold">Lịch sử đơn hàng của tôi</h1>
      {orders.length === 0 ? (
        <p className="text-zinc-400">Bạn chưa có đơn hàng nào.</p>
      ) : (
        orders.map((o) => {
          const st = STATUS_MAP[o.status] ?? { label: o.status, cls: "bg-zinc-700 text-zinc-200" };
          return (
            <div
              key={o.id}
              className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-4 flex items-center justify-between gap-4"
            >
              <div>
                <p className="font-semibold">Đơn hàng #{o.id}</p>
                <p className="text-sm text-zinc-400">
                  Tổng tiền: {(o.total ?? 0).toLocaleString("vi-VN")} đ
                </p>
              </div>
              <span className={`px-3 py-1 rounded-full text-xs font-medium ${st.cls}`}>
                {st.label}
              </span>
            </div>
          );
        })
      )}
    </div>
  );
}
