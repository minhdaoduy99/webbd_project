export default function LoadingProducts() {
  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-4 p-4">
      {Array.from({ length: 8 }).map((_, i) => (
        <div key={i} className="rounded-xl bg-zinc-900/60 p-3 animate-pulse space-y-3">
          <div className="aspect-square w-full rounded-lg bg-zinc-800" />
          <div className="h-4 w-3/4 rounded bg-zinc-800" />
          <div className="h-4 w-1/2 rounded bg-zinc-800" />
          <div className="h-9 w-full rounded-lg bg-zinc-800" />
        </div>
      ))}
    </div>
  );
}
