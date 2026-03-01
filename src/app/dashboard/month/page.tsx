"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

export default function DashboardMonthRedirect() {
  const router = useRouter();
  useEffect(() => {
    router.replace("/dashboard#month");
  }, [router]);
  return null;
}
