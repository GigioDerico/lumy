// Monta a mensagem de parabéns e o link wa.me para enviar ao aniversariante,
// com opção de incluir um presente (desconto em um serviço ou em todos).

import { toWhatsappNumber } from "@/features/appointments/lib/whatsapp";

export type DiscountUnit = "percent" | "reais";

export interface BirthdayGift {
  discountValue: number; // valor numérico do desconto
  discountUnit: DiscountUnit;
  serviceName?: string | null; // vazio/null => todos os serviços
}

export interface BirthdayWhatsappArgs {
  customerName: string;
  customerPhone: string;
  salonName?: string | null;
  gift?: BirthdayGift | null;
}

function formatDiscount(gift: BirthdayGift): string {
  if (gift.discountUnit === "percent") {
    return `${gift.discountValue}% de desconto`;
  }
  return `R$ ${gift.discountValue.toFixed(2).replace(".", ",")} de desconto`;
}

export function buildBirthdayMessage(args: BirthdayWhatsappArgs): string {
  const firstName = (args.customerName ?? "").trim().split(/\s+/)[0] || args.customerName;

  const lines = [
    `🎉 Feliz aniversário, ${firstName}! 🎂`,
    "",
    args.salonName
      ? `Toda a equipe do ${args.salonName} deseja um dia incrível, cheio de alegria e realizações! 🥳`
      : "Desejamos um dia incrível, cheio de alegria e realizações! 🥳",
  ];

  if (args.gift && args.gift.discountValue > 0) {
    const target = args.gift.serviceName?.trim()
      ? `em ${args.gift.serviceName.trim()}`
      : "em todos os nossos serviços";
    lines.push(
      "",
      `🎁 E pra comemorar com a gente, preparamos um presente especial: ${formatDiscount(args.gift)} ${target}! 💖`,
      "Vem aproveitar, será um prazer te receber. ✨"
    );
  }

  lines.push("", "Com carinho! 🤗");
  return lines.join("\n");
}

export function buildBirthdayWhatsappUrl(args: BirthdayWhatsappArgs): string {
  const number = toWhatsappNumber(args.customerPhone);
  const text = encodeURIComponent(buildBirthdayMessage(args));
  return `https://wa.me/${number}?text=${text}`;
}
