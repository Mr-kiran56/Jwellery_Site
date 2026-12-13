export default function CatalogueLoading() {
  return (
    <div className="mx-auto max-w-7xl px-3 sm:px-6 lg:px-8 py-6 sm:py-10 space-y-6 animate-pulse">
      <div className="h-4 w-40 rounded bg-[#EDE5D4]" />
      <div className="space-y-2 pb-6 border-b border-[#B79555]/25">
        <div className="h-9 w-64 rounded bg-[#E6DCC7]" />
        <div className="h-4 w-80 rounded bg-[#F2EBD9]" />
      </div>
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3 sm:gap-5">
        {Array.from({ length: 10 }).map((_, idx) => (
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
