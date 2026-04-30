# Templates de Email - Supabase Dashboard

> Copie e cole o HTML diretamente no Supabase Dashboard:  
> **Dashboard > Authentication > Email Templates**

---

## 1. Invite User (Convite)

**Campo no dashboard:** `Invite user`  
**Assunto sugerido:** `Bem-vindo ao Lumy - Você foi convidado`

```html
<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Bem-vindo ao Lumy</title>
  <style>
    body { margin: 0; padding: 0; background-color: #f3f4f6; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; }
    .container { max-width: 480px; margin: 40px auto; background: #ffffff; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 6px -1px rgba(0,0,0,0.1); }
    .header { background: #7c3aed; padding: 32px 24px; text-align: center; }
    .header h1 { color: #ffffff; margin: 0; font-size: 24px; font-weight: 700; }
    .header p { color: #e9d5ff; margin: 8px 0 0; font-size: 14px; }
    .content { padding: 32px 24px; }
    .content p { color: #374151; font-size: 15px; line-height: 1.6; margin: 0 0 16px; }
    .button { display: inline-block; background: #7c3aed; color: #ffffff; text-decoration: none; padding: 14px 28px; border-radius: 8px; font-weight: 600; font-size: 15px; margin: 8px 0 24px; }
    .divider { border-top: 1px solid #e5e7eb; margin: 24px 0; }
    .info-box { background: #f9fafb; border-left: 4px solid #7c3aed; padding: 16px; border-radius: 0 8px 8px 0; }
    .info-box p { margin: 0 0 8px; font-size: 14px; color: #4b5563; }
    .info-box p:last-child { margin-bottom: 0; }
    .label { font-weight: 600; color: #111827; }
    .footer { padding: 24px; text-align: center; background: #f9fafb; }
    .footer p { margin: 0; font-size: 12px; color: #9ca3af; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>Bem-vindo ao Lumy</h1>
      <p>Sua plataforma de gestão para salões de beleza</p>
    </div>
    <div class="content">
      <p>Olá,</p>
      <p>Você foi convidado(a) para fazer parte da equipe no <strong>Lumy</strong>. Sua conta já foi criada e está pronta para uso.</p>
      <a href="{{ .ConfirmationURL }}" class="button">Acessar minha conta</a>
      <div class="divider"></div>
      <div class="info-box">
        <p><span class="label">E-mail:</span> {{ .Email }}</p>
        <p><span class="label">Primeiro acesso:</span> Clique no botão acima para definir sua senha</p>
      </div>
      <p style="font-size: 13px; color: #6b7280; margin-top: 16px;">Se você não esperava este convite, pode ignorar este e-mail com segurança.</p>
    </div>
    <div class="footer">
      <p>&copy; Lumy. Todos os direitos reservados.</p>
    </div>
  </div>
</body>
</html>
```

---

## 2. Confirm Signup (Confirmação de cadastro)

**Campo no dashboard:** `Confirm signup`  
**Assunto sugerido:** `Confirme seu e-mail no Lumy`

```html
<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Confirme seu e-mail</title>
  <style>
    body { margin: 0; padding: 0; background-color: #f3f4f6; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; }
    .container { max-width: 480px; margin: 40px auto; background: #ffffff; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 6px -1px rgba(0,0,0,0.1); }
    .header { background: #7c3aed; padding: 32px 24px; text-align: center; }
    .header h1 { color: #ffffff; margin: 0; font-size: 24px; font-weight: 700; }
    .header p { color: #e9d5ff; margin: 8px 0 0; font-size: 14px; }
    .content { padding: 32px 24px; }
    .content p { color: #374151; font-size: 15px; line-height: 1.6; margin: 0 0 16px; }
    .button { display: inline-block; background: #7c3aed; color: #ffffff; text-decoration: none; padding: 14px 28px; border-radius: 8px; font-weight: 600; font-size: 15px; margin: 8px 0 24px; }
    .divider { border-top: 1px solid #e5e7eb; margin: 24px 0; }
    .footer { padding: 24px; text-align: center; background: #f9fafb; }
    .footer p { margin: 0; font-size: 12px; color: #9ca3af; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>Confirme seu e-mail</h1>
      <p>Lumy - Plataforma para salões de beleza</p>
    </div>
    <div class="content">
      <p>Olá,</p>
      <p>Obrigado por criar uma conta no <strong>Lumy</strong>. Para ativar sua conta e começar a usar a plataforma, confirme seu endereço de e-mail clicando no botão abaixo:</p>
      <a href="{{ .ConfirmationURL }}" class="button">Confirmar meu e-mail</a>
      <div class="divider"></div>
      <p style="font-size: 13px; color: #6b7280;">Se você não criou esta conta, pode ignorar este e-mail com segurança.</p>
    </div>
    <div class="footer">
      <p>&copy; Lumy. Todos os direitos reservados.</p>
    </div>
  </div>
</body>
</html>
```

---

## 3. Reset Password (Recuperação de senha)

**Campo no dashboard:** `Reset password`  
**Assunto sugerido:** `Redefinir sua senha do Lumy`

```html
<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Redefinir sua senha</title>
  <style>
    body { margin: 0; padding: 0; background-color: #f3f4f6; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; }
    .container { max-width: 480px; margin: 40px auto; background: #ffffff; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 6px -1px rgba(0,0,0,0.1); }
    .header { background: #7c3aed; padding: 32px 24px; text-align: center; }
    .header h1 { color: #ffffff; margin: 0; font-size: 24px; font-weight: 700; }
    .header p { color: #e9d5ff; margin: 8px 0 0; font-size: 14px; }
    .content { padding: 32px 24px; }
    .content p { color: #374151; font-size: 15px; line-height: 1.6; margin: 0 0 16px; }
    .button { display: inline-block; background: #7c3aed; color: #ffffff; text-decoration: none; padding: 14px 28px; border-radius: 8px; font-weight: 600; font-size: 15px; margin: 8px 0 24px; }
    .divider { border-top: 1px solid #e5e7eb; margin: 24px 0; }
    .footer { padding: 24px; text-align: center; background: #f9fafb; }
    .footer p { margin: 0; font-size: 12px; color: #9ca3af; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>Redefinir senha</h1>
      <p>Lumy - Plataforma para salões de beleza</p>
    </div>
    <div class="content">
      <p>Olá,</p>
      <p>Recebemos uma solicitação para redefinir a senha da sua conta no <strong>Lumy</strong>. Clique no botão abaixo para criar uma nova senha:</p>
      <a href="{{ .ConfirmationURL }}" class="button">Redefinir minha senha</a>
      <div class="divider"></div>
      <p style="font-size: 13px; color: #6b7280;">Se você não solicitou a redefinição de senha, pode ignorar este e-mail com segurança. O link expira em 1 hora.</p>
    </div>
    <div class="footer">
      <p>&copy; Lumy. Todos os direitos reservados.</p>
    </div>
  </div>
</body>
</html>
```

---

## 4. Change Email (Alteração de e-mail)

**Campo no dashboard:** `Change email address`  
**Assunto sugerido:** `Confirme a alteração do seu e-mail no Lumy`

```html
<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Confirme a alteração de e-mail</title>
  <style>
    body { margin: 0; padding: 0; background-color: #f3f4f6; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; }
    .container { max-width: 480px; margin: 40px auto; background: #ffffff; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 6px -1px rgba(0,0,0,0.1); }
    .header { background: #7c3aed; padding: 32px 24px; text-align: center; }
    .header h1 { color: #ffffff; margin: 0; font-size: 24px; font-weight: 700; }
    .header p { color: #e9d5ff; margin: 8px 0 0; font-size: 14px; }
    .content { padding: 32px 24px; }
    .content p { color: #374151; font-size: 15px; line-height: 1.6; margin: 0 0 16px; }
    .button { display: inline-block; background: #7c3aed; color: #ffffff; text-decoration: none; padding: 14px 28px; border-radius: 8px; font-weight: 600; font-size: 15px; margin: 8px 0 24px; }
    .divider { border-top: 1px solid #e5e7eb; margin: 24px 0; }
    .footer { padding: 24px; text-align: center; background: #f9fafb; }
    .footer p { margin: 0; font-size: 12px; color: #9ca3af; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>Alteração de e-mail</h1>
      <p>Lumy - Plataforma para salões de beleza</p>
    </div>
    <div class="content">
      <p>Olá,</p>
      <p>Você solicitou a alteração do endereço de e-mail da sua conta no <strong>Lumy</strong>. Clique no botão abaixo para confirmar esta alteração:</p>
      <a href="{{ .ConfirmationURL }}" class="button">Confirmar novo e-mail</a>
      <div class="divider"></div>
      <p style="font-size: 13px; color: #6b7280;">Se você não solicitou esta alteração, pode ignorar este e-mail com segurança.</p>
    </div>
    <div class="footer">
      <p>&copy; Lumy. Todos os direitos reservados.</p>
    </div>
  </div>
</body>
</html>
```

---

## 5. Magic Link (Link mágico)

**Campo no dashboard:** `Magic link`  
**Assunto sugerido:** `Seu link de acesso ao Lumy`

```html
<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Seu link de acesso</title>
  <style>
    body { margin: 0; padding: 0; background-color: #f3f4f6; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; }
    .container { max-width: 480px; margin: 40px auto; background: #ffffff; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 6px -1px rgba(0,0,0,0.1); }
    .header { background: #7c3aed; padding: 32px 24px; text-align: center; }
    .header h1 { color: #ffffff; margin: 0; font-size: 24px; font-weight: 700; }
    .header p { color: #e9d5ff; margin: 8px 0 0; font-size: 14px; }
    .content { padding: 32px 24px; }
    .content p { color: #374151; font-size: 15px; line-height: 1.6; margin: 0 0 16px; }
    .button { display: inline-block; background: #7c3aed; color: #ffffff; text-decoration: none; padding: 14px 28px; border-radius: 8px; font-weight: 600; font-size: 15px; margin: 8px 0 24px; }
    .divider { border-top: 1px solid #e5e7eb; margin: 24px 0; }
    .footer { padding: 24px; text-align: center; background: #f9fafb; }
    .footer p { margin: 0; font-size: 12px; color: #9ca3af; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>Link de acesso</h1>
      <p>Lumy - Plataforma para salões de beleza</p>
    </div>
    <div class="content">
      <p>Olá,</p>
      <p>Clique no botão abaixo para acessar sua conta no <strong>Lumy</strong> sem precisar de senha:</p>
      <a href="{{ .ConfirmationURL }}" class="button">Acessar minha conta</a>
      <div class="divider"></div>
      <p style="font-size: 13px; color: #6b7280;">Este link é válido por poucos minutos e pode ser usado apenas uma vez. Se você não solicitou este acesso, pode ignorar este e-mail.</p>
    </div>
    <div class="footer">
      <p>&copy; Lumy. Todos os direitos reservados.</p>
    </div>
  </div>
</body>
</html>
```

---

## Checklist de Configuração no Supabase Dashboard

- [ ] Acesse [supabase.com/dashboard](https://supabase.com/dashboard)
- [ ] Selecione o projeto **Lumy**
- [ ] Vá em **Authentication > Email Templates**
- [ ] Cole cada template HTML no campo correspondente
- [ ] Configure os assuntos (subjects) conforme sugerido acima
- [ ] Vá em **Authentication > URL Configuration**
- [ ] Defina **Site URL** como: `https://lumy-beta.vercel.app`
- [ ] Adicione em **Redirect URLs**:
  - `https://lumy-beta.vercel.app/auth/callback`
  - `https://lumy-beta.vercel.app/reset-password`
  - `https://lumy-beta.vercel.app/login`
- [ ] Salve todas as alterações
- [ ] Faça um teste enviando um convite para seu próprio e-mail

---

## Variáveis Disponíveis nos Templates

| Variável | Descrição |
|----------|-----------|
| `{{ .ConfirmationURL }}` | Link de confirmação/ação (gerado automaticamente) |
| `{{ .Email }}` | Endereço de e-mail do usuário |
| `{{ .Token }}` | Token de confirmação (OTP) |
| `{{ .TokenHash }}` | Hash do token |
| `{{ .SiteURL }}` | URL base do site configurado |

> **Nota:** O Supabase gera automaticamente a URL completa em `.ConfirmationURL` baseada no `site_url` e no tipo de ação.

---

## Dados do Primeiro Acesso (Invite)

No template de convite (`invite.html`), os dados exibidos são:
- **E-mail:** variável `{{ .Email }}`
- **Primeiro acesso:** instrução para clicar no botão e definir senha

> O Supabase Auth envia o e-mail de convite com um link que permite ao usuário definir sua própria senha no primeiro acesso. Não é necessário enviar a senha no e-mail por questões de segurança.
