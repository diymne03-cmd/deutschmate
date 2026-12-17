"use client";

import Link from "next/link";
import { useActionState } from "react";
import { joinWithCode, login, signup } from "@/app/auth-actions";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type Values = Record<string, string> | undefined;

export function AuthForm({ mode }: { mode: "login" | "signup" }) {
  const isSignup = mode === "signup";
  const [state, action, pending] = useActionState(isSignup ? signup : login, undefined);
  const v = state?.values;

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
                <Field label="초대 코드" name="code" autoComplete="off" className="uppercase" values={v} />
                <GroupNameField values={v} />
                <Field label="이름 (스터디에서 보일 이름)" name="display_name" maxLength={30} values={v} />
              </>
            )}
            <Field label="이메일" name="email" type="email" autoComplete="email" values={v} />
            <Field
              label="비밀번호"
              name="password"
              type="password"
              minLength={isSignup ? 8 : undefined}
              autoComplete={isSignup ? "new-password" : "current-password"}
            />
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" name="remember" defaultChecked className="size-4 accent-emerald-600" />
              로그인 상태 유지
              <span className="text-xs text-muted-foreground">(공용 PC에서는 해제)</span>
            </label>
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

/** For an account that has no group: redeem a join code or a group-creation code. */
export function JoinGroupForm() {
  const [state, action, pending] = useActionState(joinWithCode, undefined);
  return (
    <form action={action} className="flex flex-col gap-4">
      <Field label="초대 코드" name="code" autoComplete="off" className="uppercase" values={state?.values} />
      <GroupNameField values={state?.values} />
      {state?.error && (
        <p role="alert" className="text-sm text-destructive">
          {state.error}
        </p>
      )}
      <Button type="submit" disabled={pending}>
        {pending ? "처리 중…" : "그룹 참여하기"}
      </Button>
    </form>
  );
}

function GroupNameField({ values }: { values: Values }) {
  return (
    <div className="flex flex-col gap-2">
      <Field label="새 그룹 이름 (그룹 생성 코드일 때만)" name="group_name" maxLength={40} required={false} values={values} />
      <p className="text-xs text-muted-foreground">기존 그룹 초대 코드라면 비워 두세요.</p>
    </div>
  );
}

// `values` = fields echoed back by the action, restored after React resets the form.
function Field({ label, name, values, ...props }: { label: string; name: string; values?: Values } & React.ComponentProps<typeof Input>) {
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={name}>{label}</Label>
      <Input id={name} name={name} required defaultValue={values?.[name]} {...props} />
    </div>
  );
}
