interface SkeletonProps {
  className?: string;
}

export default function Skeleton({ className = "" }: SkeletonProps) {
  return (
    <div className={`bg-surface-1 rounded-lg animate-pulse ${className}`} />
  );
}
