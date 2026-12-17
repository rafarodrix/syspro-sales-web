"use client";

import { Suspense, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import Image from "next/image";
import { Eye, EyeOff, Loader2 } from "lucide-react";
import { limparCacheSessao } from "@/lib/cache-consulta";
import { authClient } from "@/lib/auth-client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ThemeToggle } from "@/components/theme-toggle";
import { destinoPosLoginSeguro } from "@/lib/safe-navigation";

function LoginForm() {
  const searchParams = useSearchParams();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [visivel, setVisivel] = useState(false);
  const [loading, setLoading] = useState(false);
  const [erro, setErro] = useState("");
  const enviando = useRef(false);
  const next = destinoPosLoginSeguro(searchParams.get("next"));

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (enviando.current) return;
    enviando.current = true;
    setLoading(true);
    setErro("");
    try {
      const { error } = await authClient.signIn.email({ email: email.trim(), password });
      if (error) {
        setErro("Não foi possível entrar. Confira seu e-mail e senha e tente novamente.");
        return;
      }
      limparCacheSessao();
      try { localStorage.setItem("syspro:session-changed", crypto.randomUUID()); } catch { /* armazenamento indisponível */ }
      window.location.replace(next);
    } catch {
      setErro("Não foi possível conectar ao servidor. Tente novamente.");
    } finally {
      enviando.current = false;
      setLoading(false);
    }
  }

  return (
    <section aria-labelledby="login-title" className="w-full max-w-sm min-w-0">
      <div className="mb-8 space-y-3">
        <Image src="/logo-escura.png" alt="Trilink Software" width={256} height={72} loading="eager" className="block mx-auto h-11 w-auto object-contain dark:hidden" />
        <Image src="/logo-clara.png" alt="Trilink Software" width={256} height={73} loading="eager" className="hidden mx-auto h-11 w-auto object-contain dark:block" />
        <p className="text-center text-sm font-medium text-muted-foreground">Syspro Reports</p>
        <h1 id="login-title" className="text-2xl font-semibold tracking-tight">Entrar</h1>
        <p className="text-sm text-muted-foreground">Acesse seus indicadores e relatórios.</p>
      </div>
      <form method="post" onSubmit={handleSubmit} aria-busy={loading} className="space-y-5">
        <div className="space-y-2">
          <Label htmlFor="email">E-mail</Label>
          <Input id="email" name="email" type="email" autoComplete="username" autoCapitalize="none" spellCheck={false} required value={email} onChange={e => setEmail(e.target.value)} className="h-11 sm:h-11 text-base" disabled={loading} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="password">Senha</Label>
          <div className="relative">
            <Input id="password" name="password" type={visivel ? "text" : "password"} autoComplete="current-password" required value={password} onChange={e => setPassword(e.target.value)} className="h-11 sm:h-11 pr-12 text-base" disabled={loading} />
            <Button type="button" variant="ghost" size="icon" className="absolute right-0 top-0 size-11 sm:size-11" aria-label={visivel ? "Ocultar senha" : "Mostrar senha"} onClick={() => setVisivel(v => !v)} disabled={loading}>
              {visivel ? <EyeOff aria-hidden /> : <Eye aria-hidden />}
            </Button>
          </div>
        </div>
        {erro ? <p role="alert" className="rounded-md bg-destructive/5 p-3 text-sm text-destructive">{erro}</p> : null}
        <Button type="submit" className="h-11 w-full sm:h-11" disabled={loading}>
          {loading ? <><Loader2 className="size-4 motion-safe:animate-spin" aria-hidden /> Entrando...</> : "Entrar"}
        </Button>
      </form>
      <p className="mt-6 text-xs text-muted-foreground">Problemas de acesso? Procure o administrador da sua empresa.</p>
    </section>
  );
}

export default function LoginPage() {
  return (
    <main className="flex min-h-dvh flex-col bg-background px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-[max(1rem,env(safe-area-inset-top))] sm:px-8">
      <header className="flex justify-end"><ThemeToggle variant="switch" /></header>
      <div className="flex flex-1 items-center justify-center py-8">
        <Suspense fallback={<p role="status" className="text-sm text-muted-foreground">Carregando acesso...</p>}>
          <LoginForm />
        </Suspense>
      </div>
      <footer className="text-center text-xs text-muted-foreground">Trilink Software</footer>
    </main>
  );
}
