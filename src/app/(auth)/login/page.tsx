"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { BrandLogo } from "@/components/ui/brand-logo";
import { WhatsAppDoodleBackground } from "@/components/ui/whatsapp-doodle-bg";
import { enableDemoMode } from "@/lib/auth/demo";
import { withBasePath } from "@/lib/base-path";
import { Eye, Lock, Mail } from "lucide-react";

// `useSearchParams` opts the component out of static prerendering
// unless it sits under a Suspense boundary. We split the form into
// a child component so the outer page can prerender the chrome
// (background, card frame) while the form hydrates with the query
// string on the client.
export default function LoginPage() {
  return (
    <Suspense fallback={null}>
      <LoginPageInner />
    </Suspense>
  );
}

function LoginPageInner() {
  const searchParams = useSearchParams();
  // Forwarded from `/join/<token>` when the visitor already has an
  // account. After a successful sign-in we send them to the join
  // page to accept rather than to /dashboard.
  const inviteToken = searchParams.get("invite");
  const t = useTranslations("LoginPage");

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const supabase = createClient();

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error) {
      setError(error.message);
      setLoading(false);
      return;
    }

    // Full-page navigation (not router.push) so the browser issues a
    // fresh top-level request that carries the just-written Supabase
    // auth cookies to the middleware gating /dashboard. A soft
    // client-side navigation can reach the protected route before the
    // server observes the new session, so the middleware bounces it
    // back to /login — which looks like the page "just refreshing"
    // instead of signing in (issue #365). Mirrors the deliberate full
    // reload the invite-accept flow already uses in join/[token].
    const destination = inviteToken
      ? `/join/${encodeURIComponent(inviteToken)}`
      : "/dashboard";
    window.location.href = withBasePath(destination);
  };

  const handleDemoLogin = () => {
    enableDemoMode();
    window.location.href = withBasePath("/dashboard");
  };

  return (
    <div className="relative flex min-h-screen items-center justify-center px-4 py-10">
      <WhatsAppDoodleBackground />

      <Card className="relative z-10 w-full max-w-md rounded-3xl border border-white/70 bg-card/95 ring-1 ring-inset ring-white/60 shadow-[0_24px_60px_-15px_rgba(16,185,129,0.28),0_14px_30px_-8px_rgba(0,0,0,0.18)] backdrop-blur-md transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_32px_72px_-14px_rgba(16,185,129,0.36),0_20px_38px_-10px_rgba(0,0,0,0.22)] dark:border-white/10 dark:ring-white/10">
        <CardHeader className="items-center space-y-1.5 pb-4 text-center">
          <div className="mb-2 flex items-center justify-center drop-shadow-[0_10px_18px_rgba(0,0,0,0.18)] transition-transform duration-300 hover:scale-105">
            <BrandLogo size="xl" priority={true} />
          </div>
          <CardTitle className="text-2xl font-bold tracking-tight text-foreground">
            {inviteToken ? t('titleAccept') : "Welcome to SAAMPARK"}
          </CardTitle>
          <CardDescription className="text-sm text-muted-foreground">
            {inviteToken
              ? t('descAccept')
              : "Sign in to your SAAMPARK WhatsApp Panel"}
          </CardDescription>
        </CardHeader>
        <CardContent className="pb-7">
          <form onSubmit={handleLogin} className="flex flex-col gap-4">
            {error && (
              <div className="rounded-lg border border-red-500/20 bg-red-500/10 px-4 py-3 text-sm text-red-500 dark:text-red-400">
                {error}
              </div>
            )}

            <div className="flex flex-col gap-2">
              <Label htmlFor="email" className="text-sm font-medium text-foreground">
                {t('emailLabel')}
              </Label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="email"
                  type="email"
                  placeholder={t('emailPlaceholder')}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  className="h-10 border-input bg-background pl-9 text-foreground shadow-xs transition-all duration-200 placeholder:text-muted-foreground hover:border-primary/50 focus-visible:border-primary focus-visible:ring-4 focus-visible:ring-primary/15"
                />
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <Label htmlFor="password" className="text-sm font-medium text-foreground">
                  {t('passwordLabel')}
                </Label>
                <Link
                  href="/forgot-password"
                  className="text-xs font-medium text-primary hover:text-primary/80"
                >
                  {t('forgotPassword')}
                </Link>
              </div>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="password"
                  type="password"
                  placeholder={t('passwordPlaceholder')}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  className="h-10 border-input bg-background pl-9 text-foreground shadow-xs transition-all duration-200 placeholder:text-muted-foreground hover:border-primary/50 focus-visible:border-primary focus-visible:ring-4 focus-visible:ring-primary/15"
                />
              </div>
            </div>

            <Button
              type="submit"
              disabled={loading}
              className="mt-1 h-10 w-full bg-gradient-to-b from-primary to-emerald-600 font-semibold text-primary-foreground shadow-[0_6px_16px_-4px_rgba(16,185,129,0.55),inset_0_1px_0_rgba(255,255,255,0.3)] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_10px_24px_-4px_rgba(16,185,129,0.65)] active:translate-y-0 disabled:opacity-50"
            >
              {loading ? t('signingIn') : t('signIn')}
            </Button>

            <div className="relative my-1 flex items-center">
              <div className="flex-grow border-t border-border" />
              <span className="mx-3 shrink-0 text-xs uppercase text-muted-foreground">
                or
              </span>
              <div className="flex-grow border-t border-border" />
            </div>

            <Button
              type="button"
              variant="outline"
              disabled={loading}
              onClick={handleDemoLogin}
              className="h-10 w-full border-primary/35 bg-primary/5 font-medium text-foreground shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/60 hover:bg-primary/10 hover:shadow-md active:translate-y-0"
            >
              <Eye className="mr-2 h-4 w-4 text-primary" />
              View as Demo
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
