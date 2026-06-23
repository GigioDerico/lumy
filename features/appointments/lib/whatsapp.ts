// Monta a mensagem e o link wa.me para o salão confirmar o agendamento ao cliente.

const TZ = "America/Sao_Paulo";

export interface BookingWhatsappArgs {
  customerName: string;
  customerPhone: string;
  salonName?: string | null;
  serviceName: string;
  professionalName: string;
  startTime: string; // ISO
  endTime: string; // ISO
  price: number; // em reais
}

function digitsOnly(input: string): string {
  return (input ?? "").replace(/\D/g, "");
}

// Garante DDI 55 para números BR (11 dígitos = DDD+9+8).
export function toWhatsappNumber(phone: string): string {
  const d = digitsOnly(phone);
  if (d.length <= 11) return `55${d}`;
  return d;
}

function fmtDate(iso: string): string {
  return new Date(iso).toLocaleDateString("pt-BR", { timeZone: TZ });
}

function fmtTime(iso: string): string {
  return new Date(iso).toLocaleTimeString("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: TZ,
  });
}

export function buildBookingMessage(args: BookingWhatsappArgs): string {
  const lines = [
    `Olá ${args.customerName}! 👋`,
    "",
    args.salonName
      ? `Seu agendamento no ${args.salonName} está confirmado ✅`
      : "Seu agendamento está confirmado ✅",
    "",
    `💇 Serviço: ${args.serviceName}`,
    `👤 Profissional: ${args.professionalName}`,
    `📅 Data: ${fmtDate(args.startTime)}`,
    `🕐 Horário: ${fmtTime(args.startTime)} às ${fmtTime(args.endTime)}`,
    `💰 Valor: R$ ${args.price.toFixed(2)}`,
    "",
    "Até breve!",
  ];
  return lines.join("\n");
}

export function buildBookingWhatsappUrl(args: BookingWhatsappArgs): string {
  const number = toWhatsappNumber(args.customerPhone);
  const text = encodeURIComponent(buildBookingMessage(args));
  return `https://wa.me/${number}?text=${text}`;
}

export interface RescheduleWhatsappArgs {
  customerName: string;
  customerPhone: string;
  salonName?: string | null;
  serviceName: string;
  startTime: string; // ISO — horário solicitado que não foi possível atender
}

export function buildRescheduleMessage(args: RescheduleWhatsappArgs): string {
  const lines = [
    `Olá ${args.customerName}! 👋`,
    "",
    args.salonName
      ? `Aqui é do ${args.salonName}.`
      : "Sobre o seu pedido de agendamento.",
    `Infelizmente não conseguimos atender ${args.serviceName} em ${fmtDate(args.startTime)} às ${fmtTime(args.startTime)}.`,
    "",
    "Podemos remarcar para outro dia/horário? Me diga sua preferência que eu confirmo por aqui. 🙏",
  ];
  return lines.join("\n");
}

export function buildRescheduleWhatsappUrl(args: RescheduleWhatsappArgs): string {
  const number = toWhatsappNumber(args.customerPhone);
  const text = encodeURIComponent(buildRescheduleMessage(args));
  return `https://wa.me/${number}?text=${text}`;
}
