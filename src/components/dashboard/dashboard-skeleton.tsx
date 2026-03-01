import Skeleton from "@/components/ui/skeleton";

export function TodaySkeleton() {
  return (
    <>
      {/* Date picker */}
      <Skeleton className="h-10 w-40 mb-4" />
      {/* KPI Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
        {[...Array(4)].map((_, i) => (
          <Skeleton key={i} className="h-20" />
        ))}
      </div>
      {/* Mini Charts */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
        <Skeleton className="h-[160px]" />
        <Skeleton className="h-[160px]" />
      </div>
      {/* Form area */}
      <Skeleton className="h-[200px] mb-4" />
      <Skeleton className="h-[200px] mb-4" />
    </>
  );
}

export function WeekSkeleton() {
  return (
    <>
      {/* Date range */}
      <Skeleton className="h-4 w-48 mb-4" />
      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mb-6">
        {[...Array(3)].map((_, i) => (
          <Skeleton key={i} className="h-20" />
        ))}
      </div>
      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-6">
        <Skeleton className="h-[280px]" />
        <Skeleton className="h-[280px]" />
      </div>
      {/* Goals table */}
      <Skeleton className="h-[300px]" />
    </>
  );
}

export function MonthSkeleton() {
  return (
    <>
      {/* Month label */}
      <Skeleton className="h-4 w-24 mb-4" />
      {/* Revenue target */}
      <Skeleton className="h-[120px] mb-6" />
      {/* Forecast */}
      <Skeleton className="h-[140px] mb-6" />
      {/* Charts */}
      <Skeleton className="h-[320px] mb-4" />
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-6">
        <Skeleton className="h-[280px]" />
        <Skeleton className="h-[200px]" />
      </div>
    </>
  );
}
