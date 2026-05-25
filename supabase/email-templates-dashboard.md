# Templates de Email — Supabase Dashboard

> Copie e cole o HTML de cada template no Supabase Dashboard:
> **Authentication > Email Templates**

---

## Fluxo PKCE (recomendado)

Todos os templates agora usam o fluxo **PKCE** com `{{ .TokenHash }}` em vez do fluxo implícito com `{{ .ConfirmationURL }}`.
Isso resolve o problema de scanners de email (Gmail, Outlook) consumindo o token de uso único antes do usuário clicar.

**A rota que processa os links é:** `GET /auth/confirm?token_hash=...&type=...&next=...`

---

## 1. Invite User (Convite)

**Campo no dashboard:** `Invite user`
**Assunto sugerido:** `Bem-vindo ao Lumy — Você foi convidado`

```html
<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta name="color-scheme" content="light">
  <title>Bem-vindo ao Lumy</title>
  <!--[if mso]><noscript><xml>
    <o:OfficeDocumentSettings>
      <o:PixelsPerInch>96</o:PixelsPerInch>
    </o:OfficeDocumentSettings>
  </xml></noscript><![endif]-->
  <style>
    body, table, td, p, a, h1, h2 { -webkit-text-size-adjust: 100%; -ms-text-size-adjust: 100%; }
    table, td { mso-table-lspace: 0pt; mso-table-rspace: 0pt; }
    img { -ms-interpolation-mode: bicubic; border: 0; height: auto; max-width: 100%; display: block; }
    @media (max-width: 600px) {
      .wrapper { width: 100% !important; }
      .inner { padding-left: 20px !important; padding-right: 20px !important; }
      .header-inner { padding-left: 24px !important; padding-right: 24px !important; }
      .btn { width: 100% !important; max-width: 100% !important; }
      .btn-text { font-size: 16px !important; }
      .info-table { width: 100% !important; }
    }
  </style>
</head>
<body style="margin:0;padding:0;background-color:#F0EBF5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
  <table role="presentation" class="wrapper" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#F0EBF5;">
    <tr>
      <td align="center" style="padding:40px 16px;">
        <table role="presentation" width="560" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;width:100%;background-color:#ffffff;border-radius:16px;overflow:hidden;box-shadow:0 2px 16px rgba(107,63,153,0.10);">
          <tr>
            <td class="header-inner" style="background-color:#6B3F99;padding:44px 40px;text-align:center;border-radius:16px 16px 0 0;">
              <table role="presentation" cellpadding="0" cellspacing="0" border="0" align="center" style="margin-bottom:20px;">
                <tr>
                  <td width="64" height="64" style="background-color:rgba(255,255,255,0.15);border-radius:50%;text-align:center;vertical-align:middle;">
                    <svg width="28" height="28" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" style="display:block;margin:0 auto;">
                      <path d="M12 2L14.4 9.2H22L16.8 13.6L19.2 20.8L12 16L4.8 20.8L7.2 13.6L2 9.2H9.6L12 2Z" fill="white"/>
                    </svg>
                  </td>
                </tr>
              </table>
              <h1 style="margin:0;color:#ffffff;font-size:26px;font-weight:700;letter-spacing:-0.3px;">Bem-vindo ao Lumy</h1>
              <p style="margin:8px 0 0;color:rgba(255,255,255,0.80);font-size:15px;">Sua plataforma de gestão para salões de beleza</p>
            </td>
          </tr>
          <tr>
            <td class="inner" style="padding:40px;">
              <p style="margin:0 0 8px;color:#6B3F99;font-size:16px;font-weight:600;">Olá,</p>
              <p style="margin:0 0 24px;color:#4B5563;font-size:15px;line-height:1.7;">
                Você foi convidado(a) para fazer parte da equipe no <strong style="color:#6B3F99;">Lumy</strong>. Sua conta já foi criada e está pronta para uso.
              </p>
              <table role="presentation" cellpadding="0" cellspacing="0" border="0" align="center" style="margin:0 auto 32px;">
                <tr>
                  <td class="btn" align="center" style="border-radius:10px;background-color:#6B3F99;">
                    <!--[if mso]>
                    <v:roundrect xmlns:v="urn:schemas-microsoft-com:vml" xmlns:w="urn:schemas-microsoft-com:office:word" href="{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=invite&next=/dashboard" style="height:52px;v-text-anchor:middle;width:240px;" arcsize="20%" strokecolor="#6B3F99" fillcolor="#6B3F99">
                      <w:anchorlock/>
                      <center style="color:#ffffff;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:16px;font-weight:600;">Acessar minha conta</center>
                    </v:roundrect>
                    <![endif]-->
                    <a href="{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=invite&next=/dashboard" class="btn-text" style="display:inline-block;padding:15px 44px;background-color:#6B3F99;color:#ffffff;text-decoration:none;border-radius:10px;font-size:16px;font-weight:600;letter-spacing:0.2px;">Acessar minha conta</a>
                  </td>
                </tr>
              </table>
              <p style="margin:0 0 24px;font-size:13px;color:#9CA3AF;text-align:center;">
                Se o botão não funcionar, copie e cole este link no navegador:
              </p>
              <p style="margin:0 0 32px;font-size:12px;color:#6B7280;text-align:center;word-break:break-all;">
                {{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=invite&next=/dashboard
              </p>
              <table role="presentation" class="info-table" cellpadding="0" cellspacing="0" border="0" width="100%" style="background-color:#F5F0FA;border-left:4px solid #6B3F99;border-radius:0 8px 8px 0;">
                <tr>
                  <td style="padding:18px 20px;">
                    <p style="margin:0 0 6px;font-size:14px;color:#111827;"><span style="font-weight:600;">E-mail:</span> {{ .Email }}</p>
                    <p style="margin:0;font-size:13px;color:#6B7280;line-height:1.6;">
                      Clique no botão acima para definir sua senha de acesso.
                    </p>
                  </td>
                </tr>
              </table>
              <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%">
                <tr>
                  <td style="border-top:1px solid #E8D7F1;padding-top:28px;">
                    <p style="margin:0;font-size:13px;color:#9CA3AF;line-height:1.6;">
                      Se você não esperava este convite, pode ignorar este e-mail com segurança.
                    </p>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="background-color:#FAF7FD;padding:28px 40px;text-align:center;border-radius:0 0 16px 16px;">
              <p style="margin:0;font-size:12px;color:#9CA3AF;font-weight:500;">&copy; 2026 Lumy. Todos os direitos reservados.</p>
              <p style="margin:4px 0 0;font-size:11px;color:#C4B5D0;">Plataforma de gestão para salões de beleza</p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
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
  <meta name="color-scheme" content="light">
  <title>Confirme seu e-mail — Lumy</title>
  <!--[if mso]><noscript><xml>
    <o:OfficeDocumentSettings>
      <o:PixelsPerInch>96</o:PixelsPerInch>
    </o:OfficeDocumentSettings>
  </xml></noscript><![endif]-->
  <style>
    body, table, td, p, a, h1, h2 { -webkit-text-size-adjust: 100%; -ms-text-size-adjust: 100%; }
    table, td { mso-table-lspace: 0pt; mso-table-rspace: 0pt; }
    img { -ms-interpolation-mode: bicubic; border: 0; height: auto; max-width: 100%; display: block; }
    @media (max-width: 600px) {
      .wrapper { width: 100% !important; }
      .inner { padding-left: 20px !important; padding-right: 20px !important; }
      .header-inner { padding-left: 24px !important; padding-right: 24px !important; }
      .btn { width: 100% !important; max-width: 100% !important; }
      .btn-text { font-size: 16px !important; }
    }
  </style>
</head>
<body style="margin:0;padding:0;background-color:#F0EBF5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
  <table role="presentation" class="wrapper" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#F0EBF5;">
    <tr>
      <td align="center" style="padding:40px 16px;">
        <table role="presentation" width="560" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;width:100%;background-color:#ffffff;border-radius:16px;overflow:hidden;box-shadow:0 2px 16px rgba(107,63,153,0.10);">
          <tr>
            <td class="header-inner" style="background-color:#6B3F99;padding:44px 40px;text-align:center;border-radius:16px 16px 0 0;">
              <table role="presentation" cellpadding="0" cellspacing="0" border="0" align="center" style="margin-bottom:20px;">
                <tr>
                  <td width="64" height="64" style="background-color:rgba(255,255,255,0.15);border-radius:50%;text-align:center;vertical-align:middle;">
                    <svg width="28" height="28" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" style="display:block;margin:0 auto;">
                      <circle cx="12" cy="12" r="10" stroke="white" stroke-width="2"/>
                      <path d="M8 12L11 15L16 9" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                    </svg>
                  </td>
                </tr>
              </table>
              <h1 style="margin:0;color:#ffffff;font-size:26px;font-weight:700;letter-spacing:-0.3px;">Confirme seu e-mail</h1>
              <p style="margin:8px 0 0;color:rgba(255,255,255,0.80);font-size:15px;">Lumy</p>
            </td>
          </tr>
          <tr>
            <td class="inner" style="padding:40px;">
              <p style="margin:0 0 8px;color:#6B3F99;font-size:16px;font-weight:600;">Olá,</p>
              <p style="margin:0 0 24px;color:#4B5563;font-size:15px;line-height:1.7;">
                Obrigado por criar uma conta no <strong style="color:#6B3F99;">Lumy</strong>. Para ativar sua conta e começar a usar a plataforma, confirme seu endereço de e-mail clicando no botão abaixo.
              </p>
              <table role="presentation" cellpadding="0" cellspacing="0" border="0" align="center" style="margin:0 auto 32px;">
                <tr>
                  <td class="btn" align="center" style="border-radius:10px;background-color:#6B3F99;">
                    <!--[if mso]>
                    <v:roundrect xmlns:v="urn:schemas-microsoft-com:vml" xmlns:w="urn:schemas-microsoft-com:office:word" href="{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=signup&next=/dashboard" style="height:52px;v-text-anchor:middle;width:240px;" arcsize="20%" strokecolor="#6B3F99" fillcolor="#6B3F99">
                      <w:anchorlock/>
                      <center style="color:#ffffff;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:16px;font-weight:600;">Confirmar e-mail</center>
                    </v:roundrect>
                    <![endif]-->
                    <a href="{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=signup&next=/dashboard" class="btn-text" style="display:inline-block;padding:15px 44px;background-color:#6B3F99;color:#ffffff;text-decoration:none;border-radius:10px;font-size:16px;font-weight:600;letter-spacing:0.2px;">Confirmar e-mail</a>
                  </td>
                </tr>
              </table>
              <p style="margin:0 0 24px;font-size:13px;color:#9CA3AF;text-align:center;">
                Se o botão não funcionar, copie e cole este link no navegador:
              </p>
              <p style="margin:0 0 32px;font-size:12px;color:#6B7280;text-align:center;word-break:break-all;">
                {{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=signup&next=/dashboard
              </p>
              <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%">
                <tr>
                  <td style="border-top:1px solid #E8D7F1;padding-top:28px;">
                    <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="background-color:#F5F0FA;border-left:4px solid #6B3F99;border-radius:0 8px 8px 0;">
                      <tr>
                        <td style="padding:18px 20px;">
                          <p style="margin:0;font-size:13px;color:#6B3F99;font-weight:600;">Informação</p>
                          <p style="margin:6px 0 0;font-size:13px;color:#6B7280;line-height:1.6;">
                            Se você não criou esta conta, pode ignorar este e-mail com segurança.
                          </p>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="background-color:#FAF7FD;padding:28px 40px;text-align:center;border-radius:0 0 16px 16px;">
              <p style="margin:0;font-size:12px;color:#9CA3AF;font-weight:500;">&copy; 2026 Lumy. Todos os direitos reservados.</p>
              <p style="margin:4px 0 0;font-size:11px;color:#C4B5D0;">Plataforma de gestão para salões de beleza</p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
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
  <meta name="color-scheme" content="light">
  <title>Redefinir sua senha — Lumy</title>
  <!--[if mso]><noscript><xml>
    <o:OfficeDocumentSettings>
      <o:PixelsPerInch>96</o:PixelsPerInch>
    </o:OfficeDocumentSettings>
  </xml></noscript><![endif]-->
  <style>
    body, table, td, p, a, h1, h2 { -webkit-text-size-adjust: 100%; -ms-text-size-adjust: 100%; }
    table, td { mso-table-lspace: 0pt; mso-table-rspace: 0pt; }
    img { -ms-interpolation-mode: bicubic; border: 0; height: auto; max-width: 100%; display: block; }
    @media (max-width: 600px) {
      .wrapper { width: 100% !important; }
      .inner { padding-left: 20px !important; padding-right: 20px !important; }
      .header-inner { padding-left: 24px !important; padding-right: 24px !important; }
      .btn { width: 100% !important; max-width: 100% !important; }
      .btn-text { font-size: 16px !important; }
    }
  </style>
</head>
<body style="margin:0;padding:0;background-color:#F0EBF5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
  <table role="presentation" class="wrapper" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#F0EBF5;">
    <tr>
      <td align="center" style="padding:40px 16px;">
        <table role="presentation" width="560" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;width:100%;background-color:#ffffff;border-radius:16px;overflow:hidden;box-shadow:0 2px 16px rgba(107,63,153,0.10);">
          <tr>
            <td class="header-inner" style="background-color:#6B3F99;padding:44px 40px;text-align:center;border-radius:16px 16px 0 0;">
              <table role="presentation" cellpadding="0" cellspacing="0" border="0" align="center" style="margin-bottom:20px;">
                <tr>
                  <td width="64" height="64" style="background-color:rgba(255,255,255,0.15);border-radius:50%;text-align:center;vertical-align:middle;">
                    <svg width="28" height="28" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" style="display:block;margin:0 auto;">
                      <rect x="5" y="11" width="14" height="10" rx="2" fill="white"/>
                      <path d="M8 11V7C8 4.79086 9.79086 3 12 3C14.2091 3 16 4.79086 16 7V11" stroke="white" stroke-width="2" stroke-linecap="round"/>
                    </svg>
                  </td>
                </tr>
              </table>
              <h1 style="margin:0;color:#ffffff;font-size:26px;font-weight:700;letter-spacing:-0.3px;">Redefinir senha</h1>
              <p style="margin:8px 0 0;color:rgba(255,255,255,0.80);font-size:15px;">Lumy</p>
            </td>
          </tr>
          <tr>
            <td class="inner" style="padding:40px;">
              <p style="margin:0 0 8px;color:#6B3F99;font-size:16px;font-weight:600;">Olá,</p>
              <p style="margin:0 0 24px;color:#4B5563;font-size:15px;line-height:1.7;">
                Recebemos uma solicitação para redefinir a senha da sua conta no <strong style="color:#6B3F99;">Lumy</strong>. Clique no botão abaixo para criar uma nova senha.
              </p>
              <table role="presentation" cellpadding="0" cellspacing="0" border="0" align="center" style="margin:0 auto 32px;">
                <tr>
                  <td class="btn" align="center" style="border-radius:10px;background-color:#6B3F99;">
                    <!--[if mso]>
                    <v:roundrect xmlns:v="urn:schemas-microsoft-com:vml" xmlns:w="urn:schemas-microsoft-com:office:word" href="{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=recovery&next=/reset-password" style="height:52px;v-text-anchor:middle;width:260px;" arcsize="20%" strokecolor="#6B3F99" fillcolor="#6B3F99">
                      <w:anchorlock/>
                      <center style="color:#ffffff;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:16px;font-weight:600;">Redefinir minha senha</center>
                    </v:roundrect>
                    <![endif]-->
                    <a href="{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=recovery&next=/reset-password" class="btn-text" style="display:inline-block;padding:15px 44px;background-color:#6B3F99;color:#ffffff;text-decoration:none;border-radius:10px;font-size:16px;font-weight:600;letter-spacing:0.2px;">Redefinir minha senha</a>
                  </td>
                </tr>
              </table>
              <p style="margin:0 0 24px;font-size:13px;color:#9CA3AF;text-align:center;">
                Se o botão não funcionar, copie e cole este link no navegador:
              </p>
              <p style="margin:0 0 32px;font-size:12px;color:#6B7280;text-align:center;word-break:break-all;">
                {{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=recovery&next=/reset-password
              </p>
              <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%">
                <tr>
                  <td style="border-top:1px solid #E8D7F1;padding-top:28px;">
                    <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="background-color:#F5F0FA;border-left:4px solid #6B3F99;border-radius:0 8px 8px 0;">
                      <tr>
                        <td style="padding:18px 20px;">
                          <p style="margin:0;font-size:13px;color:#6B3F99;font-weight:600;">Segurança</p>
                          <p style="margin:6px 0 0;font-size:13px;color:#6B7280;line-height:1.6;">
                            Se você não solicitou a redefinição de senha, pode ignorar este e-mail com segurança. O link expira em <strong>1 hora</strong> e só pode ser usado uma vez.
                          </p>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="background-color:#FAF7FD;padding:28px 40px;text-align:center;border-radius:0 0 16px 16px;">
              <p style="margin:0;font-size:12px;color:#9CA3AF;font-weight:500;">&copy; 2026 Lumy. Todos os direitos reservados.</p>
              <p style="margin:4px 0 0;font-size:11px;color:#C4B5D0;">Plataforma de gestão para salões de beleza</p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
```

---

## 4. Change Email (Alteração de e-mail)

**Campo no dashboard:** `Change email address`
**Assunto sugerido:** `Confirme a alteração do seu e-mail no Lumy`

> Usa o mesmo template de confirmação de cadastro (`confirmation.html`).

---

## 5. Magic Link (Link mágico)

**Campo no dashboard:** `Magic link`
**Assunto sugerido:** `Seu link de acesso ao Lumy`

> Usa o mesmo template de confirmação de cadastro (`confirmation.html`).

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
  - `https://lumy-beta.vercel.app/auth/confirm`
  - `https://lumy-beta.vercel.app/reset-password`
  - `https://lumy-beta.vercel.app/dashboard`
  - `https://lumy-beta.vercel.app/login`
- [ ] Salve todas as alterações
- [ ] Faça um teste enviando um convite para seu próprio e-mail

---

## Variáveis Disponíveis nos Templates

| Variável | Descrição |
|----------|-----------|
| `{{ .SiteURL }}` | URL base do site configurado |
| `{{ .TokenHash }}` | Hash do token para fluxo PKCE |
| `{{ .Email }}` | Endereço de e-mail do usuário |
| `{{ .Token }}` | Token de confirmação (OTP numérico) |
| `{{ .ConfirmationURL }}` | URL completa (fluxo implícito — não recomendado) |
| `{{ .RedirectTo }}` | URL de redirecionamento configurada |

> **Importante:** Todos os templates usam o fluxo PKCE (`{{ .TokenHash }}`) com a rota `/auth/confirm` em vez do fluxo implícito (`{{ .ConfirmationURL }}`). Isso evita que scanners de email consumam o token antes do usuário clicar.
