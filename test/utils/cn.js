var specify = require('specify');
var clsx = require('clsx');
var { twMerge } = require('tailwind-merge');

function cn() {
  var inputs = Array.prototype.slice.call(arguments);
  return twMerge(clsx(inputs));
}

specify('cn: combina classes simples', function (assert) {
  assert.equal(cn('foo', 'bar'), 'foo bar');
});

specify('cn: resolve conflito de padding no Tailwind', function (assert) {
  assert.equal(cn('px-4', 'px-2'), 'px-2');
});

specify('cn: ignora valores falsy', function (assert) {
  assert.equal(cn('foo', null, undefined, false, 'bar'), 'foo bar');
});

specify('cn: suporta classes condicionais via objeto', function (assert) {
  assert.equal(cn({ 'font-bold': true, 'text-sm': false }), 'font-bold');
});

specify('cn: resolve conflito de cor de texto', function (assert) {
  assert.equal(cn('text-primary', 'text-destructive'), 'text-destructive');
});

specify('cn: combina clsx condicional com tailwind-merge', function (assert) {
  var ativo = true;
  assert.equal(cn('btn', ativo && 'btn-ativo', 'px-4', 'px-2'), 'btn btn-ativo px-2');
});

specify('cn: retorna string vazia sem argumentos', function (assert) {
  assert.equal(cn(), '');
});

specify.run();
