import assert from "node:assert/strict";
import {
  toWhatsappNumber,
  buildBookingMessage,
  buildBookingWhatsappUrl,
  buildRescheduleMessage,
  buildRescheduleWhatsappUrl,
} from "./whatsapp";

// número BR ganha DDI 55
assert.equal(toWhatsappNumber("(11) 98765-4321"), "5511987654321");
assert.equal(toWhatsappNumber("11987654321"), "5511987654321");
// já com DDI não duplica
assert.equal(toWhatsappNumber("5511987654321"), "5511987654321");

const args = {
  customerName: "Ana",
  customerPhone: "11987654321",
  salonName: "Salão X",
  serviceName: "Corte",
  professionalName: "Maria",
  startTime: "2026-07-10T13:00:00-03:00",
  endTime: "2026-07-10T13:30:00-03:00",
  price: 40,
};

const msg = buildBookingMessage(args);
assert.ok(msg.includes("Salão X"), "mensagem cita salão");
assert.ok(msg.includes("Corte"), "mensagem cita serviço");
assert.ok(msg.includes("Maria"), "mensagem cita profissional");
assert.ok(msg.includes("R$ 40.00"), "mensagem cita valor");

const url = buildBookingWhatsappUrl(args);
assert.ok(url.startsWith("https://wa.me/5511987654321?text="), "url wa.me com número");
assert.ok(url.includes(encodeURIComponent("Corte")), "url contém texto codificado");

// sem salonName a mensagem ainda funciona
const noSalon = buildBookingMessage({ ...args, salonName: null });
assert.ok(noSalon.includes("está confirmado"), "fallback sem salão");

// recusa / remarcar
const reschedArgs = {
  customerName: "Ana",
  customerPhone: "11987654321",
  salonName: "Salão X",
  serviceName: "Corte",
  startTime: "2026-07-10T13:00:00-03:00",
};
const reMsg = buildRescheduleMessage(reschedArgs);
assert.ok(reMsg.includes("remarcar"), "mensagem propõe remarcar");
assert.ok(reMsg.includes("Corte"), "mensagem cita serviço");
const reUrl = buildRescheduleWhatsappUrl(reschedArgs);
assert.ok(reUrl.startsWith("https://wa.me/5511987654321?text="), "url remarcar wa.me");

console.log("whatsapp.test ok");
