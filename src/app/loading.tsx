export default function Loading() {
  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8 space-y-6 animate-pulse">
      <div className="h-[320px] sm:h-[420px] rounded-3xl bg-[#EDE5D4]" />
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {Array.from({ length: 8 }).map((_, idx) => (
          <div
            key={idx}
            className="rounded-2xl bg-white border border-[#B79555]/20 p-3 space-y-3"
          >
            <div className="aspect-square rounded-xl bg-[#F4EFE4]" />
            <div className="h-3 w-1/2 rounded bg-[#EDE5D4]" />
            <div className="h-4 w-3/4 rounded bg-[#E6DCC7]" />
          </div>
        ))}
      </div>
    </div>
  );
}
