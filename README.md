# DeutschMate

방학 독일어 스터디(학생 3명 + 교수님 1명)를 위한 소통·개인 플랜 관리·AI 복습자료(음성 포함 Anki/PDF) 생성 PWA.

- Next.js 15 (App Router, TypeScript) · Tailwind CSS · shadcn/ui
- Supabase (Postgres, Auth, Storage, RLS) · Vercel · Gemini API · Web Push

## 로컬 실행

```bash
npm install
cp .env.example .env.local   # 값 채우기
npm run dev
```

배포 상태 확인: `GET /api/health` (환경변수 존재 여부 + Supabase 연결, 값은 노출하지 않음)
