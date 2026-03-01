import { PageHeader } from "@/components/layout/page-header";
import ToolCard from "@/components/home/tool-card";
import DashboardSnapshot from "@/components/home/dashboard-snapshot";
import { TOOLS } from "@/lib/constants";
import { formatDate, todayStr } from "@/lib/utils";

export default function HomePage() {
  return (
    <>
      <PageHeader
        title="ツール概要"
        subtitle={formatDate(todayStr())}
      />

      <DashboardSnapshot />

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {TOOLS.map((tool, i) => (
          <ToolCard key={tool.id} tool={tool} index={i} />
        ))}
      </div>
    </>
  );
}
