"use client";

import { useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { updateProfile, updateProfileSchema, type UpdateProfileInput } from "@/features/perfil";
import { createBrowserClient } from "@/lib/supabase/browser";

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
      const ext = file.name.split(".").pop() ?? "jpg";
      const filePath = `${userId}/${Date.now()}.${ext}`;

      const { error: uploadError } = await supabase.storage
        .from("avatars")
        .upload(filePath, file, { upsert: true });

      if (uploadError) {
        toast.error("Erro ao fazer upload da foto");
        return;
      }

      const { data: urlData } = supabase.storage.from("avatars").getPublicUrl(filePath);
      const publicUrl = urlData.publicUrl;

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
        <div className="flex items-center gap-4">
          <div className="shrink-0">
            {currentAvatarUrl ? (
              <img
                src={currentAvatarUrl}
                alt={`Foto de ${name}`}
                className="size-16 rounded-full object-cover"
              />
            ) : (
              <span className="flex size-16 items-center justify-center rounded-full bg-primary/10 text-lg font-semibold text-primary">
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

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="profileName">Nome de exibição</Label>
            <Input
              id="profileName"
              type="text"
              placeholder="Seu nome"
              {...register("name")}
            />
            {errors.name && (
              <p className="text-xs text-destructive">{errors.name.message}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="profileEmail">E-mail</Label>
            <Input
              id="profileEmail"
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
