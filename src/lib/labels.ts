import type { Enums } from "@/lib/database.types";

export const VISIBILITY: Record<Enums<"plan_visibility">, { label: string; hint: string }> = {
  public: { label: "전체 공개", hint: "스터디원 모두 할 일 목록과 진행률을 봅니다" },
  progress_only: { label: "진행률만 공개", hint: "스터디원은 달성률(%)과 스트릭만 봅니다" },
  professor_only: { label: "교수님만", hint: "교수님만 볼 수 있습니다" },
  private: { label: "나만 보기", hint: "아무에게도 보이지 않습니다" },
};

export const isVisibility = (v: string): v is Enums<"plan_visibility"> => v in VISIBILITY;
