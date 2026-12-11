const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const html = fs.readFileSync(path.join(__dirname, '../app/src/main/assets/index.html'), 'utf8');
const script = new vm.Script(html.match(/<script>([\s\S]*?)<\/script>/)[1]);

function launch({ raw = '', saveSucceeds = true, native = true } = {}) {
  let saved = raw;
  let writable = saveSucceeds;
  const alerts = [];
  const elements = new Map();
  const document = { activeElement: null, getElementById: id => elements.get(id) };
  for (const match of html.matchAll(/<[a-z][^>]*\bid="([^"]+)"[^>]*>/g)) {
    const classes = new Set((match[0].match(/class="([^"]*)"/)?.[1] || '').split(' '));
    let value = match[0].match(/value="([^"]*)"/)?.[1] || '';
    elements.set(match[1], {
      get value() { return value; },
      set value(next) { value = String(next); },
      innerHTML: '', textContent: '', disabled: false, style: {},
      classList: {
        add: name => classes.add(name),
        remove: name => classes.delete(name),
        contains: name => classes.has(name),
        toggle(name, enabled) { enabled ? classes.add(name) : classes.delete(name); }
      },
      focus() { document.activeElement = this; },
      blur() { document.activeElement = null; }
    });
  }
  elements.get('pcat').value = '0';
  elements.get('productForm').reset = () => {
    elements.get('pname').value = '';
    elements.get('pprice').value = '';
    elements.get('pstock').value = '0';
    elements.get('pcat').value = '0';
  };
  const storage = {
    load: () => saved,
    save(value) {
      if (!writable) return false;
      saved = value;
      return true;
    }
  };
  const context = vm.createContext({
    document,
    window: native ? { AlborStore: storage } : {},
    localStorage: {
      getItem(key) { assert.equal(key, 'albor.v1'); return saved; },
      setItem(key, value) {
        assert.equal(key, 'albor.v1');
        if (!storage.save(value)) throw Error('Storage full');
      }
    },
    confirm: () => true,
    alert: message => alerts.push(message),
    setTimeout: () => 0,
    clearTimeout() {},
    setInterval() {}
  });
  script.runInContext(context);
  return {
    context, elements, alerts,
    saved: () => saved,
    writable(value) { writable = value; }
  };
}

function legacyState() {
  return {
    products: [
      { id: 1, name: 'Americano editado', price: 4200, cat: 0, icon: '☕', active: false },
      { id: 25, name: 'Producto propio', price: 8000, cat: 2, icon: '🥐', active: true }
    ],
    sales: [{
      id: 8, day: '2026-12-10', time: '2026-12-10T15:00:00.000Z',
      items: [{ id: 1, name: 'Americano', price: 3500, qty: 2 }],
      total: 7000, cash: 10000, change: 3000, voided: false
    }],
    nextProduct: 26,
    nextSale: 9
  };
}

function configure(app, id, stock) {
  app.context.edit(id);
  app.elements.get('pstock').value = stock;
  app.elements.get('productForm').onsubmit({ preventDefault() {} });
}

function product(app, id) {
  return app.context.state.products.find(item => item.id === id);
}

test('instalación nueva tiene 25 productos, Masa madre a $15.000 y existencias cero', () => {
  const app = launch();
  assert.equal(app.context.state.products.length, 25);
  assert(app.context.state.products.every(item => item.stock === 0));
  assert.equal(product(app, 25).name, 'Masa madre 400gr');
  assert.equal(product(app, 25).price, 15000);
  app.context.add(1);
  assert.equal(app.context.items().length, 0);
  assert(app.elements.get('productGrid').innerHTML.includes('Agotado'));
});

test('actualización conserva productos propios, cambios de precio y ventas anteriores', () => {
  const previous = legacyState();
  const app = launch({ raw: JSON.stringify(previous) });
  assert.equal(app.context.blocked, false);
  assert.equal(product(app, 1).price, 4200);
  assert.equal(product(app, 1).active, false);
  assert.equal(product(app, 25).name, 'Producto propio');
  assert.equal(product(app, 26).name, 'Masa madre 400gr');
  assert.equal(app.context.state.nextProduct, 27);
  assert.equal(app.context.state.nextSale, 9);
  assert.deepEqual(JSON.parse(JSON.stringify(app.context.state.sales)), previous.sales);
  assert(app.context.state.products.every(item => item.stock === 0));
});

test('recargar la migración conserva existencias y evita duplicar Masa madre incluso renombrada', () => {
  const app = launch({ raw: JSON.stringify(legacyState()) });
  configure(app, 26, 7);
  app.context.edit(26);
  app.elements.get('pname').value = 'Pan de la casa';
  app.elements.get('productForm').onsubmit({ preventDefault() {} });
  const saved = app.saved();
  const reloaded = launch({ raw: saved });
  assert.equal(reloaded.saved(), saved);
  assert.equal(reloaded.context.state.products.length, 3);
  assert.equal(product(reloaded, 26).stock, 7);
  assert.equal(product(reloaded, 26).name, 'Pan de la casa');
});

test('la migración respeta un producto Masa madre ya creado y sus precios', () => {
  const previous = legacyState();
  previous.products[1].name = 'Masa madre 400 gr';
  const app = launch({ raw: JSON.stringify(previous) });
  assert.equal(app.context.state.products.length, 2);
  assert.equal(product(app, 25).price, 8000);
});

test('contadores anteriores desactualizados se ajustan sin reutilizar identificadores', () => {
  const previous = legacyState();
  previous.nextProduct = 2;
  previous.nextSale = 1;
  const app = launch({ raw: JSON.stringify(previous) });
  assert.equal(product(app, 26).name, 'Masa madre 400gr');
  assert.equal(app.context.state.nextSale, 9);
});

test('migración fallida conserva los datos originales y bloquea ventas hasta reintentar', () => {
  const original = JSON.stringify(legacyState());
  const app = launch({ raw: original, saveSucceeds: false });
  assert(app.context.blocked);
  assert.equal(app.saved(), original);
  app.context.add(25);
  assert.equal(app.context.items().length, 0);
  const retried = launch({ raw: app.saved() });
  assert.equal(retried.context.blocked, false);
  assert.equal(retried.context.state.schemaVersion, 2);
});

test('JSON ilegible y esquemas futuros quedan protegidos de sobrescrituras', () => {
  for (const raw of ['{invalid', JSON.stringify({ ...legacyState(), schemaVersion: 3 })]) {
    const app = launch({ raw });
    assert(app.context.blocked);
    assert.equal(app.context.commit(app.context.initial()), false);
    assert.equal(app.saved(), raw);
  }
});

test('configurar existencias habilita el producto y limita lo agregado al carrito', () => {
  const app = launch();
  configure(app, 1, 2);
  app.context.add(1);
  app.context.add(1);
  app.context.add(1);
  assert.equal(app.context.items()[0].qty, 2);
  assert.equal(product(app, 1).stock, 2);
  app.context.minus(1);
  app.context.add(1);
  assert.equal(app.context.items()[0].qty, 2);
  app.context.clearCart(false);
  assert.equal(product(app, 1).stock, 2);
});

test('venta descuenta cada producto y conserva recibido y vueltas', () => {
  const app = launch();
  configure(app, 1, 3);
  configure(app, 25, 2);
  app.context.add(1);
  app.context.add(1);
  app.context.add(25);
  app.context.setCash(30000);
  app.context.sell();
  assert.equal(product(app, 1).stock, 1);
  assert.equal(product(app, 25).stock, 1);
  assert.equal(app.context.state.sales[0].total, 22000);
  assert.equal(app.context.state.sales[0].change, 8000);
  assert(app.context.state.sales[0].stockDeducted);
  assert.equal(app.context.items().length, 0);
  assert.equal(app.context.cash, 0);
  app.context.sell();
  assert.equal(app.context.state.sales.length, 1);
});

test('pago insuficiente conserva existencias y carrito', () => {
  const app = launch();
  configure(app, 1, 1);
  app.context.add(1);
  app.context.setCash(3000);
  app.context.sell();
  assert.equal(product(app, 1).stock, 1);
  assert.equal(app.context.state.sales.length, 0);
  assert(app.elements.get('pay').disabled);
});

test('existencias se comprueban de nuevo al cobrar y una venta fallida no descuenta parcialmente', () => {
  const app = launch();
  configure(app, 1, 2);
  configure(app, 2, 1);
  app.context.add(1);
  app.context.add(2);
  product(app, 2).stock = 0;
  app.context.setCash(10000);
  app.context.sell();
  assert.equal(product(app, 1).stock, 2);
  assert.equal(app.context.state.sales.length, 0);
  assert.equal(app.context.items().length, 2);
});

test('fallo de guardado permite reintentar una venta sin duplicar descuentos', () => {
  const app = launch();
  configure(app, 1, 2);
  app.context.add(1);
  app.context.setCash(5000);
  const original = app.saved();
  app.writable(false);
  app.context.sell();
  assert.equal(app.saved(), original);
  assert.equal(product(app, 1).stock, 2);
  assert.equal(app.context.state.sales.length, 0);
  assert.equal(app.context.items().length, 1);
  app.writable(true);
  app.context.sell();
  assert.equal(product(app, 1).stock, 1);
  assert.equal(app.context.state.sales.length, 1);
});

test('anulación repone exactamente una vez y la recarga conserva el resultado', () => {
  const app = launch();
  configure(app, 1, 2);
  app.context.add(1);
  app.context.setCash(3500);
  app.context.sell();
  app.context.voidSale(1);
  assert.equal(product(app, 1).stock, 2);
  assert(app.context.state.sales[0].voided);
  assert.equal(app.context.sum(app.context.activeSales(app.context.today())), 0);
  const reloaded = launch({ raw: app.saved() });
  reloaded.context.voidSale(1);
  assert.equal(product(reloaded, 1).stock, 2);
});

test('anular una venta de la versión 1.0 no inventa existencias', () => {
  const app = launch({ raw: JSON.stringify(legacyState()) });
  configure(app, 1, 10);
  app.context.voidSale(8);
  assert.equal(product(app, 1).stock, 10);
  assert(app.context.state.sales[0].voided);
});

test('fallo al guardar una anulación conserva la venta y las existencias', () => {
  const app = launch();
  configure(app, 1, 2);
  app.context.add(1);
  app.context.setCash(3500);
  app.context.sell();
  app.writable(false);
  app.context.voidSale(1);
  assert.equal(product(app, 1).stock, 1);
  assert.equal(app.context.state.sales[0].voided, false);
  app.writable(true);
  app.context.voidSale(1);
  assert.equal(product(app, 1).stock, 2);
});

test('ediciones conservan precios históricos y protegen los productos del carrito', () => {
  const app = launch();
  configure(app, 1, 3);
  app.context.add(1);
  configure(app, 1, 0);
  assert.equal(product(app, 1).stock, 3);
  app.context.setCash(3500);
  app.context.sell();
  app.context.edit(1);
  app.elements.get('pprice').value = '4500';
  app.elements.get('productForm').onsubmit({ preventDefault() {} });
  assert.equal(product(app, 1).price, 4500);
  assert.equal(app.context.state.sales[0].items[0].price, 3500);
});

test('teclado propio permite ingresar, borrar y aceptar dinero con vueltas correctas', () => {
  const app = launch();
  configure(app, 1, 1);
  app.context.add(1);
  app.context.openNumber('cash');
  for (const digit of '100000') app.context.numberKey(digit);
  app.context.numberKey('backspace');
  app.context.acceptNumber();
  assert.equal(app.context.cash, 10000);
  assert.equal(app.elements.get('change').textContent, app.context.money(6500));
  assert(app.elements.get('numberOverlay').classList.contains('hidden'));
});

test('teclado propio edita precios y existencias y permite cancelar cambios', () => {
  const app = launch();
  app.context.edit(1);
  for (const [field, digits] of [['pprice', '6000'], ['pstock', '12']]) {
    app.context.openNumber(field);
    for (const digit of digits) app.context.numberKey(digit);
    app.context.acceptNumber();
    assert.equal(app.elements.get(field).value, digits);
  }
  app.context.openNumber('pstock');
  app.context.numberKey('0');
  app.context.closeNumber();
  assert.equal(app.elements.get('pstock').value, '12');
  app.elements.get('productForm').onsubmit({ preventDefault() {} });
  assert.equal(product(app, 1).price, 6000);
  assert.equal(product(app, 1).stock, 12);
});

test('teclado valida precios positivos, cero existencias y máximos numéricos', () => {
  const app = launch();
  app.context.openNumber('pprice');
  app.context.numberKey('clear');
  app.context.acceptNumber();
  assert.equal(app.context.numberField, 'pprice');
  for (const digit of '100000000') app.context.numberKey(digit);
  app.context.numberKey('9');
  assert.equal(app.context.numberDraft, '100000000');
  app.context.acceptNumber();
  assert.equal(app.elements.get('pprice').value, '100000000');
  app.context.openNumber('pstock');
  app.context.numberKey('clear');
  app.context.acceptNumber();
  assert.equal(app.elements.get('pstock').value, '0');
});

test('campos numéricos abren el teclado propio y son de solo lectura para el teclado Android', () => {
  for (const id of ['cash', 'pprice', 'pstock']) {
    const input = html.match(new RegExp('<input id="' + id + '"[^>]*>'))[0];
    assert.match(input, /\breadonly\b/);
    assert.match(input, /inputmode="none"/);
    assert(input.includes('openNumber(\'' + id + '\')'));
  }
});

test('persistencia en navegador conserva ventas y existencias al recargar', () => {
  const app = launch({ native: false });
  configure(app, 1, 2);
  app.context.add(1);
  app.context.setCash(3500);
  app.context.sell();
  const reloaded = launch({ raw: app.saved(), native: false });
  assert.equal(product(reloaded, 1).stock, 1);
  assert.equal(reloaded.context.state.sales.length, 1);
});
