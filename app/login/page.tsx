import { Motto } from "@/components/app-shell";
import { VizGrindMark } from "@/components/brand-logo";
import { LoginForm } from "@/features/auth/login-form";

export default function LoginPage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-4 py-10">
      <div className="mb-8">
        <VizGrindMark className="h-20 w-20 drop-shadow-[0_0_30px_rgba(255,90,31,0.28)]" title="VizGrind logo" />
        <h1 className="mt-5 text-5xl font-black leading-none">VizGrind</h1>
        <div className="mt-3 max-w-xs">
          <Motto />
        </div>
      </div>

      <LoginForm />
    </main>
  );
}
