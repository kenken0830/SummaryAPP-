"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { PageHeader } from "@/components/layout/page-header";
import Card from "@/components/ui/card";
import ProgressBar from "@/components/ui/progress-bar";
import Badge from "@/components/ui/badge";
import Button from "@/components/ui/button";
import { Loader2, AlertCircle, RefreshCw, ChevronRight, Plus, Film } from "lucide-react";
import type { AIMovieProject } from "@/types";
import { cn } from "@/lib/utils";

const stepStatusColor: Record<string, string> = {
  pending: "bg-muted",
  "in-progress": "bg-amber",
  completed: "bg-emerald",
};

export default function AIMoviePage() {
  const [projects, setProjects] = useState<AIMovieProject[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchProjects = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 5000);
      const res = await fetch("/api/aimovie/projects", { signal: controller.signal });
      clearTimeout(timer);
      if (!res.ok) throw new Error("プロジェクト一覧の取得に失敗しました");
      const data = await res.json();
      setProjects(Array.isArray(data) ? data : data.projects ?? []);
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") {
        setError("サーバーに接続できません（タイムアウト）");
      } else {
        setError(e instanceof Error ? e.message : "エラーが発生しました");
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchProjects();
  }, [fetchProjects]);

  if (loading) {
    return (
      <>
        <PageHeader title="AI動画制作" />
        <div className="flex items-center justify-center py-20">
          <Loader2 size={32} className="text-mauve animate-spin" />
        </div>
      </>
    );
  }

  return (
    <>
      <PageHeader title="AI動画制作" subtitle="YouTube動画パイプライン">
        <Button variant="ghost" size="sm" onClick={fetchProjects}>
          <RefreshCw size={14} className="mr-1.5" />
          更新
        </Button>
      </PageHeader>

      {error && (
        <Card className="flex items-center gap-3 p-4 mb-6">
          <AlertCircle size={18} className="text-rose" />
          <span className="text-sm text-rose">{error}</span>
          <Button variant="ghost" size="sm" onClick={fetchProjects}>
            再試行
          </Button>
        </Card>
      )}

      {projects.length === 0 && !error ? (
        <Card className="text-center py-12 animate-in stagger-1">
          <Film size={40} className="text-muted mx-auto mb-3" />
          <p className="text-sm text-subtext mb-1">プロジェクトがありません</p>
          <p className="text-xs text-muted">
            新しい動画制作プロジェクトを開始してください
          </p>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {projects.map((project, i) => (
            <Link
              key={project.slug}
              href={`/aimovie/${project.slug}`}
              className="group block"
            >
              <Card
                className={cn(
                  "h-full hover:border-border-glow transition-all duration-300",
                  "animate-in",
                  `stagger-${Math.min(i + 1, 6)}`
                )}
              >
                {/* Header */}
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-sm font-bold text-text truncate mr-2">
                    {project.title || project.slug}
                  </h3>
                  <ChevronRight
                    size={16}
                    className="text-muted group-hover:text-mauve transition-colors shrink-0"
                  />
                </div>

                {/* Slug badge */}
                <Badge variant="default">{project.slug}</Badge>

                {/* Progress */}
                <div className="mt-4 mb-3">
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-[11px] text-overlay">進捗</span>
                    <span className="text-xs font-mono text-mauve">
                      {project.completionPercent}%
                    </span>
                  </div>
                  <ProgressBar value={project.completionPercent} accent="accent" />
                </div>

                {/* Step dots */}
                <div className="flex items-center gap-1.5 mt-3">
                  {(project.steps ?? []).slice(0, 7).map((entry, si) => (
                    <div
                      key={si}
                      className={cn(
                        "w-3 h-3 rounded-full transition-all duration-300",
                        stepStatusColor[entry.status] ?? "bg-muted"
                      )}
                      title={entry.step?.label?.ja ?? entry.step?.id}
                    />
                  ))}
                  {/* Fill remaining dots if less than 7 */}
                  {Array.from({
                    length: Math.max(0, 7 - (project.steps?.length ?? 0)),
                  }).map((_, ri) => (
                    <div
                      key={`empty-${ri}`}
                      className="w-3 h-3 rounded-full bg-surface-1"
                    />
                  ))}
                </div>

                {/* Last modified */}
                {project.lastModified && (
                  <p className="text-[10px] text-muted mt-3">
                    最終更新: {new Date(project.lastModified).toLocaleDateString("ja-JP")}
                  </p>
                )}
              </Card>
            </Link>
          ))}
        </div>
      )}
    </>
  );
}
