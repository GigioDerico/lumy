import assert from "node:assert/strict";

import { normalizeImportRow } from "./schemas";
import type {
  NormalizedCategory,
  NormalizedCustomer,
  NormalizedPackage,
  NormalizedService,
} from "../types";

const customer = normalizeImportRow("customers", "Clientes", 2, {
  nome: "Ana",
  email: "ANA@EXEMPLO.COM",
  telefone: "(11) 99999-1111",
  observacoes: "VIP",
  aniversario: "10/05/1990",
});
assert.equal(customer.success, true);
if (customer.success) {
  const data = customer.data as NormalizedCustomer;
  assert.equal(data.name, "Ana");
  assert.equal(data.email, "ana@exemplo.com");
  assert.equal(data.phone, "11999991111");
  assert.equal(data.birth_day, 10);
  assert.equal(data.birth_month, 5);
  assert.equal(data.birth_year, 1990);
}

const customerWithoutBirthYear = normalizeImportRow("customers", "Clientes", 3, {
  nome: "Bruna",
  aniversario: "25/12",
});
assert.equal(customerWithoutBirthYear.success, true);
if (customerWithoutBirthYear.success) {
  const data = customerWithoutBirthYear.data as NormalizedCustomer;
  assert.equal(data.birth_day, 25);
  assert.equal(data.birth_month, 12);
  assert.equal(data.birth_year, null);
}

const invalidCustomerBirthday = normalizeImportRow("customers", "Clientes", 4, {
  nome: "Carla",
  aniversario: "31/02",
});
assert.equal(invalidCustomerBirthday.success, false);
if (!invalidCustomerBirthday.success) {
  assert.equal(invalidCustomerBirthday.messages.some((m) => m.field === "aniversario"), true);
}

const category = normalizeImportRow("categories", "Categorias", 2, { nome: "Cabelo" });
assert.equal(category.success, true);
if (category.success) {
  const data = category.data as NormalizedCategory;
  assert.equal(data.color, "#6366f1");
  assert.equal(data.icon, "box");
  assert.equal(data.active, true);
}

const service = normalizeImportRow("services", "Servicos", 2, {
  nome: "Corte",
  preco: "R$ 80,00",
  duracao_minutos: "45",
  comissao_percentual: "30%",
  categoria_nome: "Cabelo",
});
assert.equal(service.success, true);
if (service.success) {
  const data = service.data as NormalizedService;
  assert.equal(data.price, 80);
  assert.equal(data.duration_minutes, 45);
  assert.equal(data.commission_rate, 30);
  assert.equal(data.category_name, "Cabelo");
}

const pack = normalizeImportRow("packages", "Pacotes", 2, {
  nome: "Dia da noiva",
  servicos_nomes: "Corte; Escova",
  preco: "300",
});
assert.equal(pack.success, true);
if (pack.success) {
  const data = pack.data as NormalizedPackage;
  assert.deepEqual(data.service_names, ["Corte", "Escova"]);
  assert.equal(data.price, 300);
}

const invalid = normalizeImportRow("services", "Servicos", 3, {
  nome: "",
  preco: "abc",
  duracao_minutos: "0",
  comissao_percentual: "120",
});
assert.equal(invalid.success, false);
if (!invalid.success) {
  assert.equal(invalid.messages.some((m) => m.field === "nome"), true);
  assert.equal(invalid.messages.some((m) => m.field === "preco"), true);
  assert.equal(invalid.messages.some((m) => m.field === "duracao_minutos"), true);
  assert.equal(invalid.messages.some((m) => m.field === "comissao_percentual"), true);
}

console.log("schemas ok");
