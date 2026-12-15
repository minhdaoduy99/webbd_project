import type { Metadata } from "next";
import { connection } from "next/server";
import React, { Suspense } from "react";
import ProductDetailClient from "../ProductDetailClient";

interface ProductMeta {
  name?: string;
  description?: string;
  brandName?: string;
}

const API_BASE = (
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080"
).replace(/\/$/, "");

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  await connection();
  const { id } = await params;

  try {
    const res = await fetch(`${API_BASE}/api/v1/public/products/${id}`, {
      cache: "no-store",
    });

    if (!res.ok) {
      return { title: "Chi tiết sản phẩm | SoccerStore" };
    }

    const raw = await res.json();
    const product: ProductMeta = raw?.data ?? raw;

    if (!product?.name) {
      return { title: "Chi tiết sản phẩm | SoccerStore" };
    }

    return {
      title: `${product.name} | SoccerStore`,
      description:
        product.description ||
        `Mua ngay ${product.name} chính hãng tại SoccerStore.`,
    };
  } catch {
    return {
      title: "Chi tiết sản phẩm | SoccerStore",
      description: "Giày bóng đá chính hãng tại SoccerStore.",
    };
  }
}

function ProductDetailFallback() {
  return (
    <div className="min-h-screen bg-gray-50 py-6 sm:py-10 px-3 sm:px-6 lg:px-8">
      <div className="max-w-5xl mx-auto animate-pulse">
        <div className="flex justify-between mb-6">
          <div className="h-5 w-36 bg-gray-200 rounded" />
          <div className="h-9 w-32 bg-gray-200 rounded-xl" />
        </div>
        <div className="bg-white rounded-2xl border border-gray-200 grid grid-cols-1 md:grid-cols-2 gap-8 p-5 sm:p-8">
          <div className="h-72 sm:h-96 bg-gray-200 rounded-xl" />
          <div className="space-y-4">
            <div className="h-6 w-1/3 bg-gray-200 rounded-full" />
            <div className="h-8 w-4/5 bg-gray-200 rounded" />
            <div className="h-9 w-1/2 bg-gray-200 rounded" />
            <div className="h-20 w-full bg-gray-200 rounded" />
            <div className="grid grid-cols-4 gap-2 pt-2">
              <div className="h-14 bg-gray-200 rounded-xl" />
              <div className="h-14 bg-gray-200 rounded-xl" />
              <div className="h-14 bg-gray-200 rounded-xl" />
              <div className="h-14 bg-gray-200 rounded-xl" />
            </div>
            <div className="h-12 w-full bg-gray-200 rounded-xl mt-6" />
          </div>
        </div>
      </div>
    </div>
  );
}

export default function ProductDetailPage() {
  return (
    <Suspense fallback={<ProductDetailFallback />}>
      <ProductDetailClient />
    </Suspense>
  );
}