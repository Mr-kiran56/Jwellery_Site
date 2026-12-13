export default function ProductLoading() {
  return (
    <div className="mx-auto max-w-7xl px-3 sm:px-6 lg:px-8 py-4 sm:py-8 animate-pulse">
      <div className="h-4 w-48 rounded bg-[#EDE5D4] mb-5" />
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10">
        <div className="lg:col-span-7 space-y-3">
          <div className="aspect-square rounded-3xl bg-[#F2EBD9] border border-[#B79555]/20" />
          <div className="flex gap-2">
            <div className="h-16 w-16 rounded-xl bg-[#EDE5D4]" />
            <div className="h-16 w-16 rounded-xl bg-[#EDE5D4]" />
            <div className="h-16 w-16 rounded-xl bg-[#EDE5D4]" />
          </div>
        </div>
        <div className="lg:col-span-5 space-y-4">
          <div className="flex gap-2">
            <div className="h-6 w-20 rounded-full bg-[#E6DCC7]" />
            <div className="h-6 w-16 rounded-full bg-[#EDE5D4]" />
          </div>
          <div className="h-8 w-4/5 rounded bg-[#E6DCC7]" />
          <div className="h-4 w-32 rounded bg-[#EDE5D4]" />
          <div className="h-16 w-full rounded-xl bg-[#F4EFE4]" />
          <div className="h-12 w-full rounded-2xl bg-[#E6DCC7]" />
          <div className="h-48 w-full rounded-2xl bg-white border border-[#B79555]/20" />
        </div>
      </div>
    </div>
  );
}
