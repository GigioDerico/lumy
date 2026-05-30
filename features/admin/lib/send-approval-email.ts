import { Resend } from "resend";

const resend = new Resend(process.env.RESEND_API_KEY);

interface SendApprovalEmailParams {
  to: string;
  userName: string;
  salonName: string;
}

export async function sendApprovalEmail({
  to,
  userName,
  salonName,
}: SendApprovalEmailParams): Promise<void> {
  const { error } = await resend.emails.send({
    from: "Lumy <noreply@lumy.com.br>",
    to,
    subject: "Sua conta no Lumy foi aprovada! 🎉",
    html: `
      <div style="font-family: Inter, sans-serif; max-width: 520px; margin: 0 auto; padding: 32px 24px;">
        <h1 style="font-size: 22px; font-weight: 600; color: #1a1a1a; margin-bottom: 8px;">
          Sua conta foi aprovada!
        </h1>
        <p style="color: #555; font-size: 15px; line-height: 1.6; margin-bottom: 24px;">
          Olá, ${userName}! O salão <strong>${salonName}</strong> foi aprovado e já está ativo no Lumy.
          Acesse agora para começar a usar o sistema.
        </p>
        <a
          href="https://app.lumy.com.br/dashboard"
          style="display: inline-block; background: #6F2D5C; color: #fff; text-decoration: none;
                 padding: 12px 24px; border-radius: 8px; font-size: 15px; font-weight: 600;"
        >
          Acessar o Lumy
        </a>
        <p style="color: #999; font-size: 13px; margin-top: 32px;">
          Qualquer dúvida, entre em contato com nosso suporte.
        </p>
      </div>
    `,
  });

  if (error) {
    console.error("[sendApprovalEmail] Resend error:", error);
  }
}
