"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

export default function DashboardWeekRedirect() {
  const router = useRouter();
  useEffect(() => {
    router.replace("/dashboard#week");
  }, [router]);
  return null;
}
