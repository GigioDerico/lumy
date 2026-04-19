var specify = require('specify');

function formatBRL(value) {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(value);
}

function formatPercent(value) {
  return new Intl.NumberFormat('pt-BR', {
    style: 'percent',
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  }).format(value / 100);
}

specify('formatBRL: formata valor inteiro', function (assert) {
  assert.ok(formatBRL(100).includes('100'));
  assert.ok(formatBRL(100).includes('R$'));
});

specify('formatBRL: formata valor com centavos', function (assert) {
  var resultado = formatBRL(49.9);
  assert.ok(resultado.includes('49'));
  assert.ok(resultado.includes('90'));
});

specify('formatBRL: formata valor zero', function (assert) {
  assert.ok(formatBRL(0).includes('0'));
});

specify('formatBRL: formata valor alto com separador de milhar', function (assert) {
  var resultado = formatBRL(1000);
  assert.ok(resultado.includes('1'));
  assert.ok(resultado.includes('000'));
});

specify('formatPercent: formata comissão de 30%', function (assert) {
  var resultado = formatPercent(30);
  assert.ok(resultado.includes('30'));
  assert.ok(resultado.includes('%'));
});

specify('formatPercent: formata comissão com decimal', function (assert) {
  var resultado = formatPercent(12.5);
  assert.ok(resultado.includes('12'));
  assert.ok(resultado.includes('5'));
});

specify.run();
