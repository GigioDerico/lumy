var specify = require('specify');

function formatData(date) {
  return new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(date);
}

function formatHorario(date) {
  return new Intl.DateTimeFormat('pt-BR', {
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

function formatDataExtenso(date) {
  return new Intl.DateTimeFormat('pt-BR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }).format(date);
}

specify('formatData: retorna data no formato dd/mm/aaaa', function (assert) {
  var data = new Date(2026, 0, 15); // 15 jan 2026
  assert.equal(formatData(data), '15/01/2026');
});

specify('formatData: preenche zeros à esquerda', function (assert) {
  var data = new Date(2026, 2, 5); // 5 mar 2026
  assert.equal(formatData(data), '05/03/2026');
});

specify('formatHorario: retorna horário no formato HH:MM', function (assert) {
  var data = new Date(2026, 0, 15, 14, 30);
  assert.equal(formatHorario(data), '14:30');
});

specify('formatHorario: formata hora cheia', function (assert) {
  var data = new Date(2026, 0, 15, 9, 0);
  assert.equal(formatHorario(data), '09:00');
});

specify('formatDataExtenso: contém dia da semana em pt-BR', function (assert) {
  var data = new Date(2026, 3, 19); // domingo, 19 abr 2026
  var resultado = formatDataExtenso(data);
  assert.ok(resultado.toLowerCase().includes('domingo'));
});

specify('formatDataExtenso: contém nome do mês em pt-BR', function (assert) {
  var data = new Date(2026, 3, 19); // abril 2026
  var resultado = formatDataExtenso(data);
  assert.ok(resultado.toLowerCase().includes('abril'));
});

specify.run();
