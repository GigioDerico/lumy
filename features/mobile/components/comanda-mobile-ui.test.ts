import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const loginPage = readFileSync("app/mobile/(auth)/login/page.tsx", "utf8");
const comandasList = readFileSync(
  "app/mobile/(app)/comandas/_components/comandas-list.tsx",
  "utf8"
);
const mobileComandasRoute = readFileSync("app/api/mobile/comandas/route.ts", "utf8");
const novaComandaForm = readFileSync(
  "app/mobile/(app)/comandas/nova/_components/nova-comanda-form.tsx",
  "utf8"
);

assert.match(loginPage, /Comanda Mobile/);
assert.match(loginPage, /Acesso da equipe pelo celular/);
assert.doesNotMatch(loginPage, /Uso rapido no celular da equipe/);

assert.match(comandasList, /title="Comanda"/);
assert.match(comandasList, /Atendimento pelo celular/);
assert.match(comandasList, /Nova comanda/);
assert.match(comandasList, /Fila de comandas/);
assert.doesNotMatch(comandasList, />\s*celular\s*</);
assert.match(mobileComandasRoute, /getMobileSession/);
assert.doesNotMatch(mobileComandasRoute, /getRequiredMobileEmployeeSession/);
assert.match(novaComandaForm, /Buscar cliente/);
assert.match(novaComandaForm, /Buscar serviço/);
assert.match(novaComandaForm, /Serviços selecionados/);
assert.doesNotMatch(novaComandaForm, /<select/);
assert.doesNotMatch(novaComandaForm, /type="checkbox"/);

console.log("comanda mobile ui ok");
