import type { Enums } from "@/lib/database.types";

export const VISIBILITY: Record<Enums<"plan_visibility">, { label: string; hint: string }> = {
  public: { label: "전체 공개", hint: "스터디원 모두 할 일 목록과 진행률을 봅니다" },
  progress_only: { label: "진행률만 공개", hint: "스터디원은 달성률(%)과 스트릭만 봅니다" },
  professor_only: { label: "교수님만", hint: "교수님만 볼 수 있습니다" },
  private: { label: "나만 보기", hint: "아무에게도 보이지 않습니다" },
};

/** Green tone-on-tone palette for plans, light → deep. The first-listed default matches the DB default. */
export const PLAN_COLORS = [
  { hex: "#10b981", name: "에메랄드" },
  { hex: "#86efac", name: "연초록" },
  { hex: "#4ade80", name: "새싹" },
  { hex: "#16a34a", name: "초록" },
  { hex: "#0d9488", name: "청록" },
  { hex: "#15803d", name: "숲" },
  { hex: "#065f46", name: "짙은 에메랄드" },
  { hex: "#14532d", name: "짙은 숲" },
];

export const REFLECTION_VISIBILITY = {
  professor: "교수님만",
  group: "스터디원 + 교수님",
  private: "나만 보기",
} as const;

export const isVisibility = (v: string): v is Enums<"plan_visibility"> => v in VISIBILITY;
