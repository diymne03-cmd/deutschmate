"use client";

import Link from "next/link";
import { useActionState } from "react";
import { login, signup } from "@/app/auth-actions";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function AuthForm({ mode }: { mode: "login" | "signup" }) {
  const isSignup = mode === "signup";
  const [state, action, pending] = useActionState(isSignup ? signup : login, undefined);

  return (
    <main className="flex min-h-dvh items-center justify-center p-4">
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle className="text-2xl">DeutschMate</CardTitle>
          <CardDescription>{isSignup ? "초대 코드로 가입하기" : "스터디 계정으로 로그인"}</CardDescription>
        </CardHeader>
        <CardContent>
          <form action={action} className="flex flex-col gap-4">
            {isSignup && (
              <>
                <Field label="초대 코드" name="code" autoComplete="off" className="uppercase" />
                <Field label="이름 (스터디에서 보일 이름)" name="display_name" maxLength={30} />
              </>
            )}
            <Field label="이메일" name="email" type="email" autoComplete="email" />
            <Field
              label="비밀번호"
              name="password"
              type="password"
              minLength={isSignup ? 8 : undefined}
              autoComplete={isSignup ? "new-password" : "current-password"}
            />
            {state?.error && (
              <p role="alert" className="text-sm text-destructive">
                {state.error}
              </p>
            )}
            <Button type="submit" disabled={pending}>
              {pending ? "처리 중…" : isSignup ? "가입하기" : "로그인"}
            </Button>
            <p className="text-center text-sm text-muted-foreground">
              {isSignup ? (
                <>이미 계정이 있나요? <Link className="underline" href="/login">로그인</Link></>
              ) : (
                <>초대 코드가 있나요? <Link className="underline" href="/signup">가입하기</Link></>
              )}
            </p>
          </form>
        </CardContent>
      </Card>
    </main>
  );
}

function Field({ label, name, ...props }: { label: string; name: string } & React.ComponentProps<typeof Input>) {
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={name}>{label}</Label>
      <Input id={name} name={name} required {...props} />
    </div>
  );
}
