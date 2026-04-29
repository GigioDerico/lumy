import assert from "node:assert/strict";

import { normalizeImportRow } from "./schemas";

const customer = normalizeImportRow("customers", "Clientes", 2, {
  nome: "Ana",
  email: "ANA@EXEMPLO.COM",
  telefone: "(11) 99999-1111",
  observacoes: "VIP",
});
assert.equal(customer.success, true);
if (customer.success) {
  assert.equal(customer.data.name, "Ana");
  assert.equal(customer.data.email, "ana@exemplo.com");
  assert.equal(customer.data.phone, "11999991111");
}

const category = normalizeImportRow("categories", "Categorias", 2, { nome: "Cabelo" });
assert.equal(category.success, true);
if (category.success) {
  assert.equal(category.data.color, "#6366f1");
  assert.equal(category.data.icon, "box");
  assert.equal(category.data.active, true);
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
  assert.equal(service.data.price, 80);
  assert.equal(service.data.duration_minutes, 45);
  assert.equal(service.data.commission_rate, 30);
  assert.equal(service.data.category_name, "Cabelo");
}

const pack = normalizeImportRow("packages", "Pacotes", 2, {
  nome: "Dia da noiva",
  servicos_nomes: "Corte; Escova",
  preco: "300",
});
assert.equal(pack.success, true);
if (pack.success) {
  assert.deepEqual(pack.data.service_names, ["Corte", "Escova"]);
  assert.equal(pack.data.price, 300);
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
