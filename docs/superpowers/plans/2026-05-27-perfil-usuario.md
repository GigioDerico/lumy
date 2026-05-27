# Perfil do Usuário — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Criar página `/perfil` no dashboard web onde o usuário gerencia nome, foto, senha, dados do salão (admin) e visualiza o plano de assinatura; o avatar no header passa a ser um link clicável para essa página.

**Architecture:** Server Component (`page.tsx`) busca dados em paralelo e repassa como props para um Client Component layout (`PerfilPage`); cada seção tem seu próprio formulário e Server Action com validação Zod; upload de avatar usa o Storage client do browser diretamente.

**Tech Stack:** Next.js 15 App Router, TypeScript strict, Tailwind CSS, shadcn/ui, react-hook-form, zod, sonner (toast), Supabase SSR + Storage

---

## File Map

| Arquivo | Ação | Responsabilidade |
|---|---|---|
| `supabase/migrations/20260527120000_perfil_avatar_url.sql` | Criar | Coluna `avatar_url` em `profiles` + bucket `avatars` |
| `features/perfil/schemas/perfil-schemas.ts` | Criar | Zod schemas de validação |
| `features/perfil/actions/update-profile.ts` | Criar | Server Action: atualiza `name` e `avatar_url` |
| `features/perfil/actions/update-salon.ts` | Criar | Server Action: atualiza `salons.name` (guard admin) |
| `features/perfil/index.ts` | Criar | Exports públicos da feature |
| `app/(dashboard)/perfil/_components/assinatura-card.tsx` | Criar | Card informativo de plano (sem backend) |
| `app/(dashboard)/perfil/_components/seguranca-card.tsx` | Criar | Formulário troca de senha (browser client) |
| `app/(dashboard)/perfil/_components/salao-card.tsx` | Criar | Formulário nome do salão (admin only) |
| `app/(dashboard)/perfil/_components/dados-pessoais-card.tsx` | Criar | Formulário nome + upload de avatar |
| `app/(dashboard)/perfil/_components/perfil-page.tsx` | Criar | Client layout — monta seções, recebe props |
| `app/(dashboard)/perfil/page.tsx` | Criar | Server Component — fetch + guard |
| `components/lumy/dashboard-shell.tsx` | Modificar | Avatar/nome vira `<Link href="/perfil">` |

---

## Task 1: Migration — avatar_url + bucket avatars

**Files:**
- Create: `supabase/migrations/20260527120000_perfil_avatar_url.sql`

- [ ] **Step 1: Criar arquivo de migration**

```sql
-- supabase/migrations/20260527120000_perfil_avatar_url.sql

-- 1. Coluna avatar_url na tabela profiles
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS avatar_url text;

-- 2. Bucket de Storage para avatares (público)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'avatars',
  'avatars',
  true,
  5242880,  -- 5MB
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/gif']
)
ON CONFLICT (id) DO NOTHING;

-- 3. RLS do bucket: qualquer autenticado pode ler
CREATE POLICY IF NOT EXISTS "avatars: public read"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'avatars');

-- 4. RLS do bucket: usuário só faz upload no próprio path
CREATE POLICY IF NOT EXISTS "avatars: owner upload"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'avatars'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

-- 5. RLS do bucket: usuário só atualiza/deleta próprio arquivo
CREATE POLICY IF NOT EXISTS "avatars: owner update"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'avatars'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

CREATE POLICY IF NOT EXISTS "avatars: owner delete"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'avatars'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );
```

- [ ] **Step 2: Aplicar migration localmente**

```bash
npx supabase db push
```

Resultado esperado: sem erros; coluna `avatar_url` aparece em `profiles`.

- [ ] **Step 3: Verificar bucket no Supabase Studio**

Abrir `http://localhost:54323` → Storage → bucket `avatars` deve existir como público.

- [ ] **Step 4: Commit**

```bash
git add supabase/migrations/20260527120000_perfil_avatar_url.sql
git commit -m "feat(perfil): migration avatar_url + bucket avatars"
```

---

## Task 2: Schemas Zod

**Files:**
- Create: `features/perfil/schemas/perfil-schemas.ts`

- [ ] **Step 1: Criar arquivo de schemas**

```typescript
// features/perfil/schemas/perfil-schemas.ts
import { z } from "zod";

export const updateProfileSchema = z.object({
  name: z.string().min(2, "Mínimo 2 caracteres").max(100, "Máximo 100 caracteres").trim(),
  avatar_url: z.string().url("URL inválida").optional().or(z.literal("")),
});

export const updateSalonSchema = z.object({
  name: z.string().min(2, "Mínimo 2 caracteres").max(200, "Máximo 200 caracteres").trim(),
});

export const changePasswordSchema = z
  .object({
    password: z.string().min(8, "Mínimo 8 caracteres"),
    confirmPassword: z.string(),
  })
  .refine((d) => d.password === d.confirmPassword, {
    message: "Senhas não coincidem",
    path: ["confirmPassword"],
  });

export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
export type UpdateSalonInput = z.infer<typeof updateSalonSchema>;
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;
```

- [ ] **Step 2: Verificar TypeScript**

```bash
npx tsc --noEmit 2>&1 | grep perfil
```

Resultado esperado: sem erros.

- [ ] **Step 3: Commit**

```bash
git add features/perfil/schemas/perfil-schemas.ts
git commit -m "feat(perfil): zod schemas para update-profile, update-salon e change-password"
```

---

## Task 3: Server Action — update-profile

**Files:**
- Create: `features/perfil/actions/update-profile.ts`

- [ ] **Step 1: Criar Server Action**

```typescript
// features/perfil/actions/update-profile.ts
"use server";

import { revalidatePath } from "next/cache";

import { createServerClient } from "@/lib/supabase/server";

import { updateProfileSchema, type UpdateProfileInput } from "../schemas/perfil-schemas";

type UpdateProfileResult =
  | { success: true }
  | { success: false; error: string };

export async function updateProfile(input: UpdateProfileInput): Promise<UpdateProfileResult> {
  const parsed = updateProfileSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.errors[0]?.message ?? "Dados inválidos" };
  }

  const { name, avatar_url } = parsed.data;

  const supabase = await createServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { success: false, error: "Não autenticado" };
  }

  const updateData: { name: string; avatar_url?: string } = { name };
  if (avatar_url !== undefined && avatar_url !== "") {
    updateData.avatar_url = avatar_url;
  }

  const { error } = await supabase
    .from("profiles")
    .update(updateData)
    .eq("user_id", user.id);

  if (error) {
    console.error("update-profile error", error);
    return { success: false, error: "Erro ao salvar perfil" };
  }

  revalidatePath("/perfil");
  revalidatePath("/", "layout"); // Atualiza header com novo nome/avatar

  return { success: true };
}
```

- [ ] **Step 2: Verificar TypeScript**

```bash
npx tsc --noEmit 2>&1 | grep "update-profile"
```

Resultado esperado: sem erros.

- [ ] **Step 3: Commit**

```bash
git add features/perfil/actions/update-profile.ts
git commit -m "feat(perfil): server action update-profile"
```

---

## Task 4: Server Action — update-salon

**Files:**
- Create: `features/perfil/actions/update-salon.ts`

- [ ] **Step 1: Criar Server Action**

```typescript
// features/perfil/actions/update-salon.ts
"use server";

import { revalidatePath } from "next/cache";

import { createServerClient, createServiceRoleClient } from "@/lib/supabase/server";

import { updateSalonSchema, type UpdateSalonInput } from "../schemas/perfil-schemas";

type UpdateSalonResult =
  | { success: true }
  | { success: false; error: string };

export async function updateSalon(input: UpdateSalonInput): Promise<UpdateSalonResult> {
  const parsed = updateSalonSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.errors[0]?.message ?? "Dados inválidos" };
  }

  const { name } = parsed.data;

  const supabase = await createServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { success: false, error: "Não autenticado" };
  }

  // Verificar role no servidor — não confiar em props do client
  const admin = createServiceRoleClient();
  const { data: profile } = await admin
    .from("profiles")
    .select("role, salon_id")
    .eq("user_id", user.id)
    .maybeSingle<{ role: string; salon_id: string }>();

  if (!profile || profile.role !== "admin") {
    return { success: false, error: "Sem permissão" };
  }

  const { error } = await admin
    .from("salons")
    .update({ name })
    .eq("id", profile.salon_id);

  if (error) {
    console.error("update-salon error", error);
    return { success: false, error: "Erro ao salvar dados do salão" };
  }

  revalidatePath("/perfil");

  return { success: true };
}
```

- [ ] **Step 2: Verificar TypeScript**

```bash
npx tsc --noEmit 2>&1 | grep "update-salon"
```

Resultado esperado: sem erros.

- [ ] **Step 3: Commit**

```bash
git add features/perfil/actions/update-salon.ts
git commit -m "feat(perfil): server action update-salon com guard de role admin"
```

---

## Task 5: Feature index

**Files:**
- Create: `features/perfil/index.ts`

- [ ] **Step 1: Criar index**

```typescript
// features/perfil/index.ts
export { updateProfile } from "./actions/update-profile";
export { updateSalon } from "./actions/update-salon";
export {
  updateProfileSchema,
  updateSalonSchema,
  changePasswordSchema,
  type UpdateProfileInput,
  type UpdateSalonInput,
  type ChangePasswordInput,
} from "./schemas/perfil-schemas";
```

- [ ] **Step 2: Commit**

```bash
git add features/perfil/index.ts
git commit -m "feat(perfil): feature index"
```

---

## Task 6: AssinaturaCard

**Files:**
- Create: `app/(dashboard)/perfil/_components/assinatura-card.tsx`

- [ ] **Step 1: Criar componente**

```tsx
// app/(dashboard)/perfil/_components/assinatura-card.tsx
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

type AssinaturaCardProps = {
  salonCreatedAt: string; // ISO date string
};

export function AssinaturaCard({ salonCreatedAt }: AssinaturaCardProps) {
  const dataFormatada = new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  }).format(new Date(salonCreatedAt));

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Assinatura</CardTitle>
        <CardDescription>Informações do seu plano Lumy</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex items-center justify-between rounded-lg bg-muted/50 px-4 py-3">
          <div>
            <p className="text-sm font-medium">Plano atual</p>
            <p className="text-xs text-muted-foreground">Ativo desde {dataFormatada}</p>
          </div>
          <Badge variant="secondary" className="bg-primary/10 text-primary">
            Starter
          </Badge>
        </div>

        <div className="flex items-center gap-3">
          <Button variant="outline" size="sm" asChild>
            <a href="mailto:suporte@lumy.com.br">Gerenciar assinatura</a>
          </Button>
          <Badge variant="outline" className="text-xs text-muted-foreground">
            Em breve
          </Badge>
        </div>
      </CardContent>
    </Card>
  );
}
```

- [ ] **Step 2: Verificar TypeScript**

```bash
npx tsc --noEmit 2>&1 | grep "assinatura-card"
```

Resultado esperado: sem erros.

- [ ] **Step 3: Commit**

```bash
git add "app/(dashboard)/perfil/_components/assinatura-card.tsx"
git commit -m "feat(perfil): AssinaturaCard — placeholder informativo de plano"
```

---

## Task 7: SegurancaCard

**Files:**
- Create: `app/(dashboard)/perfil/_components/seguranca-card.tsx`

- [ ] **Step 1: Criar componente**

```tsx
// app/(dashboard)/perfil/_components/seguranca-card.tsx
"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { zodResolver } from "@hookform/resolvers/zod";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createBrowserClient } from "@/lib/supabase/browser";
import { changePasswordSchema, type ChangePasswordInput } from "@/features/perfil";

export function SegurancaCard() {
  const [isLoading, setIsLoading] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<ChangePasswordInput>({
    resolver: zodResolver(changePasswordSchema),
  });

  async function onSubmit(data: ChangePasswordInput) {
    setIsLoading(true);
    try {
      const supabase = createBrowserClient();
      const { error } = await supabase.auth.updateUser({ password: data.password });
      if (error) {
        toast.error("Erro ao atualizar senha. Tente novamente.");
        return;
      }
      toast.success("Senha atualizada com sucesso!");
      reset();
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Segurança</CardTitle>
        <CardDescription>Altere a senha da sua conta</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="password">Nova senha</Label>
            <Input
              id="password"
              type="password"
              autoComplete="new-password"
              placeholder="Mínimo 8 caracteres"
              {...register("password")}
            />
            {errors.password && (
              <p className="text-xs text-destructive">{errors.password.message}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="confirmPassword">Confirmar nova senha</Label>
            <Input
              id="confirmPassword"
              type="password"
              autoComplete="new-password"
              placeholder="Repita a nova senha"
              {...register("confirmPassword")}
            />
            {errors.confirmPassword && (
              <p className="text-xs text-destructive">{errors.confirmPassword.message}</p>
            )}
          </div>

          <Button type="submit" disabled={isLoading} className="min-h-11">
            {isLoading ? "Salvando..." : "Alterar senha"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
```

- [ ] **Step 2: Verificar TypeScript**

```bash
npx tsc --noEmit 2>&1 | grep "seguranca-card"
```

Resultado esperado: sem erros.

- [ ] **Step 3: Commit**

```bash
git add "app/(dashboard)/perfil/_components/seguranca-card.tsx"
git commit -m "feat(perfil): SegurancaCard — troca de senha via Supabase Auth"
```

---

## Task 8: SalaoCard

**Files:**
- Create: `app/(dashboard)/perfil/_components/salao-card.tsx`

- [ ] **Step 1: Criar componente**

```tsx
// app/(dashboard)/perfil/_components/salao-card.tsx
"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { zodResolver } from "@hookform/resolvers/zod";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { updateSalon, updateSalonSchema, type UpdateSalonInput } from "@/features/perfil";

type SalaoCardProps = {
  salonName: string;
  salonCreatedAt: string;
};

export function SalaoCard({ salonName, salonCreatedAt }: SalaoCardProps) {
  const [isLoading, setIsLoading] = useState(false);

  const dataFormatada = new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  }).format(new Date(salonCreatedAt));

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<UpdateSalonInput>({
    resolver: zodResolver(updateSalonSchema),
    defaultValues: { name: salonName },
  });

  async function onSubmit(data: UpdateSalonInput) {
    setIsLoading(true);
    try {
      const result = await updateSalon(data);
      if (!result.success) {
        toast.error(result.error);
        return;
      }
      toast.success("Dados do salão atualizados!");
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Salão</CardTitle>
        <CardDescription>Dados do seu estabelecimento</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="salonName">Nome do salão</Label>
            <Input
              id="salonName"
              type="text"
              placeholder="Nome do estabelecimento"
              {...register("name")}
            />
            {errors.name && (
              <p className="text-xs text-destructive">{errors.name.message}</p>
            )}
          </div>

          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>Cadastrado em {dataFormatada}</span>
          </div>

          <Button type="submit" disabled={isLoading} className="min-h-11">
            {isLoading ? "Salvando..." : "Salvar"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
```

- [ ] **Step 2: Verificar TypeScript**

```bash
npx tsc --noEmit 2>&1 | grep "salao-card"
```

Resultado esperado: sem erros.

- [ ] **Step 3: Commit**

```bash
git add "app/(dashboard)/perfil/_components/salao-card.tsx"
git commit -m "feat(perfil): SalaoCard — edição de nome do salão (admin only)"
```

---

## Task 9: DadosPessoaisCard

**Files:**
- Create: `app/(dashboard)/perfil/_components/dados-pessoais-card.tsx`

- [ ] **Step 1: Criar componente**

```tsx
// app/(dashboard)/perfil/_components/dados-pessoais-card.tsx
"use client";

import { useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { zodResolver } from "@hookform/resolvers/zod";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createBrowserClient } from "@/lib/supabase/browser";
import { updateProfile, updateProfileSchema, type UpdateProfileInput } from "@/features/perfil";

type DadosPessoaisCardProps = {
  userId: string;
  name: string;
  email: string;
  avatarUrl: string | null;
};

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 1) return (parts[0]?.slice(0, 2) ?? "").toUpperCase();
  return `${parts[0]?.[0] ?? ""}${parts[parts.length - 1]?.[0] ?? ""}`.toUpperCase();
}

export function DadosPessoaisCard({ userId, name, email, avatarUrl }: DadosPessoaisCardProps) {
  const [isLoading, setIsLoading] = useState(false);
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);
  const [currentAvatarUrl, setCurrentAvatarUrl] = useState(avatarUrl);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const {
    register,
    handleSubmit,
    getValues,
    formState: { errors },
  } = useForm<UpdateProfileInput>({
    resolver: zodResolver(updateProfileSchema),
    defaultValues: { name, avatar_url: avatarUrl ?? "" },
  });

  async function handleAvatarChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploadingAvatar(true);
    try {
      const supabase = createBrowserClient();
      const filePath = `${userId}/${Date.now()}.${file.name.split(".").pop()}`;

      const { error: uploadError } = await supabase.storage
        .from("avatars")
        .upload(filePath, file, { upsert: true });

      if (uploadError) {
        toast.error("Erro ao fazer upload da foto");
        return;
      }

      const { data: urlData } = supabase.storage.from("avatars").getPublicUrl(filePath);
      const publicUrl = urlData.publicUrl;

      // Usar valor atual do form para não sobrescrever nome editado mas não salvo
      const result = await updateProfile({ name: getValues("name"), avatar_url: publicUrl });
      if (!result.success) {
        toast.error(result.error);
        return;
      }

      setCurrentAvatarUrl(publicUrl);
      toast.success("Foto atualizada!");
    } finally {
      setIsUploadingAvatar(false);
    }
  }

  async function onSubmit(data: UpdateProfileInput) {
    setIsLoading(true);
    try {
      const result = await updateProfile(data);
      if (!result.success) {
        toast.error(result.error);
        return;
      }
      toast.success("Perfil atualizado!");
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Dados pessoais</CardTitle>
        <CardDescription>Seu nome e foto de perfil</CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Avatar */}
        <div className="flex items-center gap-4">
          <div className="relative">
            {currentAvatarUrl ? (
              <img
                src={currentAvatarUrl}
                alt={`Foto de ${name}`}
                className="size-16 rounded-full object-cover sm:size-14"
              />
            ) : (
              <span className="flex size-16 items-center justify-center rounded-full bg-primary/10 text-lg font-semibold text-primary sm:size-14">
                {getInitials(name)}
              </span>
            )}
          </div>
          <div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isUploadingAvatar}
              className="min-h-11"
              onClick={() => fileInputRef.current?.click()}
            >
              {isUploadingAvatar ? "Enviando..." : "Alterar foto"}
            </Button>
            <p className="mt-1 text-xs text-muted-foreground">JPG, PNG, WebP ou GIF. Máx 5MB.</p>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              className="hidden"
              onChange={handleAvatarChange}
            />
          </div>
        </div>

        {/* Formulário */}
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="name">Nome de exibição</Label>
            <Input
              id="name"
              type="text"
              placeholder="Seu nome"
              {...register("name")}
            />
            {errors.name && (
              <p className="text-xs text-destructive">{errors.name.message}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="email">E-mail</Label>
            <Input
              id="email"
              type="email"
              value={email}
              disabled
              className="cursor-not-allowed opacity-60"
            />
            <p className="text-xs text-muted-foreground">
              Para alterar o e-mail, entre em contato com o suporte.
            </p>
          </div>

          <Button type="submit" disabled={isLoading} className="min-h-11">
            {isLoading ? "Salvando..." : "Salvar"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
```

- [ ] **Step 2: Verificar TypeScript**

```bash
npx tsc --noEmit 2>&1 | grep "dados-pessoais-card"
```

Resultado esperado: sem erros.

- [ ] **Step 3: Commit**

```bash
git add "app/(dashboard)/perfil/_components/dados-pessoais-card.tsx"
git commit -m "feat(perfil): DadosPessoaisCard — nome + upload de avatar"
```

---

## Task 10: PerfilPage (Client layout)

**Files:**
- Create: `app/(dashboard)/perfil/_components/perfil-page.tsx`

- [ ] **Step 1: Criar componente**

```tsx
// app/(dashboard)/perfil/_components/perfil-page.tsx
"use client";

import { AssinaturaCard } from "./assinatura-card";
import { DadosPessoaisCard } from "./dados-pessoais-card";
import { SegurancaCard } from "./seguranca-card";
import { SalaoCard } from "./salao-card";

type PerfilPageProps = {
  userId: string;
  name: string;
  email: string;
  avatarUrl: string | null;
  role: "admin" | "professional" | "receptionist";
  salon: {
    name: string;
    createdAt: string;
  } | null;
};

export function PerfilPage({ userId, name, email, avatarUrl, role, salon }: PerfilPageProps) {
  return (
    <section className="mx-auto w-full max-w-2xl space-y-4 md:space-y-6">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">Perfil</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Gerencie seus dados de conta e acesso.
        </p>
      </header>

      <DadosPessoaisCard
        userId={userId}
        name={name}
        email={email}
        avatarUrl={avatarUrl}
      />

      <SegurancaCard />

      {role === "admin" && salon ? (
        <SalaoCard salonName={salon.name} salonCreatedAt={salon.createdAt} />
      ) : null}

      <AssinaturaCard salonCreatedAt={salon?.createdAt ?? new Date().toISOString()} />
    </section>
  );
}
```

- [ ] **Step 2: Verificar TypeScript**

```bash
npx tsc --noEmit 2>&1 | grep "perfil-page"
```

Resultado esperado: sem erros.

- [ ] **Step 3: Commit**

```bash
git add "app/(dashboard)/perfil/_components/perfil-page.tsx"
git commit -m "feat(perfil): PerfilPage — layout client com seções condicionais"
```

---

## Task 11: page.tsx (Server Component)

**Files:**
- Create: `app/(dashboard)/perfil/page.tsx`

- [ ] **Step 1: Criar página**

```tsx
// app/(dashboard)/perfil/page.tsx
import { redirect } from "next/navigation";

import { createServerClient, createServiceRoleClient } from "@/lib/supabase/server";

import { PerfilPage } from "./_components/perfil-page";

export default async function PerfilRoute() {
  const supabase = await createServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const admin = createServiceRoleClient();

  const { data: profile } = await admin
    .from("profiles")
    .select("name, role, salon_id, avatar_url")
    .eq("user_id", user.id)
    .maybeSingle<{
      name: string;
      role: "admin" | "professional" | "receptionist";
      salon_id: string;
      avatar_url: string | null;
    }>();

  if (!profile) {
    redirect("/login");
  }

  let salon: { name: string; createdAt: string } | null = null;

  if (profile.role === "admin") {
    const { data: salonData } = await admin
      .from("salons")
      .select("name, created_at")
      .eq("id", profile.salon_id)
      .maybeSingle<{ name: string; created_at: string }>();

    if (salonData) {
      salon = { name: salonData.name, createdAt: salonData.created_at };
    }
  } else {
    // Não-admins veem a data do salão na AssinaturaCard — buscar só created_at
    const { data: salonData } = await admin
      .from("salons")
      .select("created_at")
      .eq("id", profile.salon_id)
      .maybeSingle<{ created_at: string }>();

    if (salonData) {
      salon = { name: "", createdAt: salonData.created_at };
    }
  }

  return (
    <PerfilPage
      userId={user.id}
      name={profile.name}
      email={user.email ?? ""}
      avatarUrl={profile.avatar_url}
      role={profile.role}
      salon={salon}
    />
  );
}
```

- [ ] **Step 2: Verificar TypeScript**

```bash
npx tsc --noEmit 2>&1 | grep "perfil/page"
```

Resultado esperado: sem erros.

- [ ] **Step 3: Commit**

```bash
git add "app/(dashboard)/perfil/page.tsx"
git commit -m "feat(perfil): page.tsx — server component com fetch de dados"
```

---

## Task 12: Header link — DashboardShell

**Files:**
- Modify: `components/lumy/dashboard-shell.tsx`

O bloco relevante está nas linhas 278–287:

```tsx
// ANTES (linha 278):
<div className="hidden items-center gap-3 border-l border-border pl-3 sm:flex">
  <span className="flex size-9 items-center justify-center rounded-full bg-primary text-xs font-semibold text-primary-foreground">
    {userName.slice(0, 2).toUpperCase()}
  </span>
  <div className="leading-tight">
    <p className="text-sm font-medium">{userName}</p>
    <p className="text-xs text-muted-foreground">{userRole}</p>
  </div>
  <LogoutButton />
</div>
```

- [ ] **Step 1: Adicionar import de Link e atualizar o bloco de usuário**

Em `components/lumy/dashboard-shell.tsx`, `Link` já está importado (linha 2). Substituir o bloco:

```tsx
// DEPOIS (substituir o div de linhas 278-287 por):
<div className="hidden items-center gap-3 border-l border-border pl-3 sm:flex">
  <Link
    href="/perfil"
    className="flex items-center gap-3 rounded-md px-2 py-1 transition-opacity hover:opacity-75"
  >
    <span className="flex size-9 items-center justify-center rounded-full bg-primary text-xs font-semibold text-primary-foreground">
      {userName.slice(0, 2).toUpperCase()}
    </span>
    <div className="leading-tight">
      <p className="text-sm font-medium">{userName}</p>
      <p className="text-xs text-muted-foreground">{userRole}</p>
    </div>
  </Link>
  <LogoutButton />
</div>
```

- [ ] **Step 2: Verificar TypeScript**

```bash
npx tsc --noEmit 2>&1 | grep "dashboard-shell"
```

Resultado esperado: sem erros.

- [ ] **Step 3: Testar visualmente**

```bash
npm run dev
```

Abrir `http://localhost:3000` → fazer login → verificar que clicar no avatar/nome navega para `/perfil`. Verificar que o botão "Sair" ainda funciona independentemente.

- [ ] **Step 4: Commit**

```bash
git add components/lumy/dashboard-shell.tsx
git commit -m "feat(perfil): header avatar vira link clicável para /perfil"
```

---

## Task 13: Validação e testes manuais

**Files:** Nenhum arquivo novo.

- [ ] **Step 1: Verificar build sem erros**

```bash
npm run build 2>&1 | tail -20
```

Resultado esperado: `✓ Compiled successfully` sem erros TypeScript.

- [ ] **Step 2: Testar fluxo DadosPessoaisCard**

1. Fazer login → clicar no avatar no header → deve navegar para `/perfil`
2. Alterar o nome → clicar Salvar → toast "Perfil atualizado!" → nome no header deve atualizar
3. Clicar "Alterar foto" → selecionar imagem → toast "Foto atualizada!" → avatar no header deve mostrar a imagem

- [ ] **Step 3: Testar fluxo SegurancaCard**

1. Inserir nova senha (< 8 chars) → erro "Mínimo 8 caracteres"
2. Senhas diferentes → erro "Senhas não coincidem"
3. Senha válida e igual → toast "Senha atualizada com sucesso!" → formulário limpa

- [ ] **Step 4: Testar SalaoCard (admin only)**

1. Logar como admin → `/perfil` deve mostrar SalaoCard
2. Logar como professional → `/perfil` NÃO deve mostrar SalaoCard
3. Tentar chamar `updateSalon` como professional via DevTools/curl → deve retornar `{ success: false, error: "Sem permissão" }`

- [ ] **Step 5: Testar responsividade**

Abrir DevTools → alternar entre:
- 320px: cards full-width, sem overflow horizontal, botões ≥ 44px
- 768px: layout padrão
- 1024px+: `max-w-2xl` centralizado

- [ ] **Step 6: Commit final**

```bash
git add .
git commit -m "feat(perfil): validação completa — página de gerenciamento de perfil"
```
