import React from "react";

interface ProductGridSkeletonProps {
  count?: number;
}

export function ProductGridSkeleton({ count = 8 }: ProductGridSkeletonProps) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="rounded-2xl border border-gray-200/80 bg-white/5 p-3 sm:p-4 animate-pulse flex flex-col gap-3"
        >
          <div className="w-full h-48 sm:h-56 rounded-xl bg-gray-300/40" />
          <div className="h-4 w-1/3 rounded bg-gray-300/40" />
          <div className="h-5 w-4/5 rounded bg-gray-300/40" />
          <div className="h-5 w-1/2 rounded bg-gray-300/40 mt-auto" />
          <div className="h-10 w-full rounded-xl bg-gray-300/40" />
        </div>
      ))}
    </div>
  );
}