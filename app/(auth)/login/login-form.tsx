"use client";

import { useActionState, useState } from "react";
import { Eye, EyeOff, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { login, type LoginState } from "./actions";

export function LoginForm() {
  const [state, action, pending] = useActionState<LoginState, FormData>(login, {});
  const [show, setShow] = useState(false);
  return (
    <form action={action} className="space-y-4" noValidate>
      <div className="space-y-2">
        <Label htmlFor="email">อีเมล</Label>
        <Input
          id="email"
          name="email"
          type="email"
          autoComplete="username"
          required
          autoFocus
          placeholder="name@wynn.local"
          defaultValue={state.email}
          key={state.email ?? "email"}
          aria-invalid={!!state.error}
          aria-describedby={state.error ? "login-error" : undefined}
          className="h-10"
        />
      </div>
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <Label htmlFor="password">รหัสผ่าน</Label>
          <Popover>
            <PopoverTrigger className="rounded text-xs text-muted-foreground hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none">
              ลืมรหัสผ่าน?
            </PopoverTrigger>
            <PopoverContent align="end" className="w-64 text-sm">
              ติดต่อผู้ดูแลระบบ (Management) ให้รีเซ็ตรหัสผ่านจากหน้า <span className="font-medium">ตั้งค่า → ผู้ใช้</span> แล้วเข้าสู่ระบบด้วยรหัสชั่วคราว
              ระบบจะให้ตั้งรหัสใหม่ทันที
            </PopoverContent>
          </Popover>
        </div>
        <div className="relative">
          <Input
            id="password"
            name="password"
            type={show ? "text" : "password"}
            autoComplete="current-password"
            required
            placeholder="กรอกรหัสผ่าน"
            aria-invalid={!!state.error}
            aria-describedby={state.error ? "login-error" : undefined}
            className="h-10 pr-10"
          />
          <button
            type="button"
            onClick={() => setShow((v) => !v)}
            aria-label={show ? "ซ่อนรหัสผ่าน" : "แสดงรหัสผ่าน"}
            aria-pressed={show}
            className="absolute inset-y-0 right-0 flex w-10 items-center justify-center rounded-r-md text-muted-foreground hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          >
            {show ? <EyeOff className="size-4" aria-hidden /> : <Eye className="size-4" aria-hidden />}
          </button>
        </div>
      </div>
      {state.error && (
        <p id="login-error" role="alert" className="text-sm text-danger">
          {state.error}
        </p>
      )}
      <Button type="submit" className="h-10 w-full" disabled={pending}>
        {pending && <Loader2 className="size-4 animate-spin" aria-hidden />}
        เข้าสู่ระบบ
      </Button>
    </form>
  );
}
