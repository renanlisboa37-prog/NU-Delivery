'use strict';

// Os identificadores também correspondem aos carrinhos salvos pela versão anterior.
const products = [
  { id: 0, name: 'Cerveja Pilsen Lata', size: '350 ml', price: 449, category: 'Cervejas' },
  { id: 1, name: 'Cerveja Puro Malte Long Neck', size: '355 ml', price: 749, category: 'Cervejas' },
  { id: 2, name: 'Cerveja Pilsen Garrafa', size: '600 ml', price: 1190, category: 'Cervejas' },
  { id: 3, name: 'Cachaça Mineira Artesanal', size: '700 ml', price: 5990, category: 'Destilados' },
  { id: 4, name: 'Vodka Tridestilada', size: '1 litro', price: 3990, category: 'Destilados' },
  { id: 5, name: 'Whisky 8 Anos', size: '1 litro', price: 10990, category: 'Destilados' },
  { id: 6, name: 'Gin Botânico', size: '750 ml', price: 7990, category: 'Destilados' },
  { id: 7, name: 'Vinho Tinto Seco', size: '750 ml', price: 4490, category: 'Vinhos' },
  { id: 8, name: 'Refrigerante Cola', size: '2 litros', price: 1090, category: 'Sem álcool' },
  { id: 9, name: 'Energético', size: '250 ml', price: 890, category: 'Sem álcool' },
  { id: 10, name: 'Água Mineral sem Gás', size: '500 ml', price: 300, category: 'Sem álcool' },
  { id: 11, name: 'Gelo em Cubos', size: '5 kg', price: 1500, category: 'Gelo e mais' }
];
const categories = [
  ['Todas', 'all'], ['Cervejas', 'beer'], ['Destilados', 'whisky'],
  ['Vinhos', 'wine'], ['Sem álcool', 'soft'], ['Gelo e mais', 'ice'], ['Favoritos', 'heart']
];
const alcoholic = new Set(['Cervejas', 'Destilados', 'Vinhos']);
const currency = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const timestamp = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
const money = cents => currency.format(cents / 100);
const el = id => document.getElementById(id);
const grid = el('grid');
const search = el('search');
const filters = el('filters');
const sheet = el('sheet');
const panel = el('panel');
const bottom = el('bottom');

function read(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback;
  } catch {
    return fallback;
  }
}
function save(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // O catálogo continua disponível quando o navegador só permite dados em memória.
    el('feedback').textContent = 'Dados disponíveis apenas nesta aba.';
  }
}
function validBag(data) {
  const bag = {};
  for (const { id } of products) {
    const quantity = data?.[id];
    if (Number.isInteger(quantity) && quantity > 0 && quantity <= 99) bag[id] = quantity;
  }
  return bag;
}
function readFavorites() {
  const ids = read('nu-favorites', []);
  return new Set(Array.isArray(ids) ? ids.filter(id => products[id]?.id === id) : []);
}
function readOrders() {
  const data = read('nu-orders', []);
  if (!Array.isArray(data)) return [];
  return data.filter(order => Number.isFinite(order?.date) && Number.isFinite(new Date(order.date).getTime()))
    .map(order => ({ date: order.date, items: validBag(order.items) }))
    .filter(order => Object.keys(order.items).length).slice(0, 20);
}
let bag = validBag(read('nu-cart', {}));
let favorites = readFavorites();
let orders = readOrders();
let category = 'Todas';
let view = '';

function getLines(items) {
  return products.filter(p => items[p.id] > 0);
}
function total(items) {
  return getLines(items).reduce((sum, p) => sum + p.price * items[p.id], 0);
}
function normalize(text) {
  return text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}
function icon(name) {
  return `<svg aria-hidden="true"><use href="#${name}"/></svg>`;
}
function photo(product) {
  // O arquivo reúne quatro colunas e três linhas de fotos na ordem do catálogo.
  const x = product.id % 4 * 100 / 3;
  const y = Math.floor(product.id / 4) * 50;
  return `<span class="photo" aria-hidden="true" style="--column:${x}%;--row:${y}%"></span>`;
}
function actions(product) {
  const { id, name } = product;
  const q = bag[id] || 0;
  if (!q) {
    return `<button class="add primary" data-action="plus" data-id="${id}" aria-label="Adicionar ${name}">${icon('plus')}</button>`;
  }
  return `<div class="stepper">
    <button data-action="minus" data-id="${id}" aria-label="${q === 1 ? 'Remover' : 'Diminuir'} ${name}">${icon(q === 1 ? 'remove' : 'minus')}</button>
    <span>${q}</span>
    <button data-action="plus" data-id="${id}" aria-label="Aumentar ${name}" ${q === 99 ? 'disabled' : ''}>${icon('plus')}</button>
  </div>`;
}
function card(product) {
  const { id, name, size, price } = product;
  return `<article class="product ${bag[id] ? 'selected' : ''}">
    <button class="favorite icon-button" data-action="favorite" data-id="${id}"
       aria-pressed="${favorites.has(id)}" aria-label="Favoritar ${name}">${icon('heart')}</button>
    <div class="product-main">${photo(product)}</div>
    <h3>${name}</h3><span class="size">${size}</span>
    <div class="buy"><strong class="price">${money(price)}</strong>${actions(product)}</div>
  </article>`;
}
function emptyState(symbol, title, message) {
  return `<div class="empty">${icon(symbol)}<h3>${title}</h3><p>${message}</p>
    <button class="primary" data-action="browse">Ver catálogo</button></div>`;
}
function renderCatalog() {
  const terms = normalize(search.value.trim()).split(/\s+/);
  const matches = products.filter(p => {
    if (category === 'Favoritos' && !favorites.has(p.id)) return false;
    if (category !== 'Todas' && category !== 'Favoritos' && category !== p.category) return false;
    const words = normalize([p.name, p.size, p.category, p.size.replace(/ /g, '')].join(' '));
    return terms.every(word => words.includes(word));
  });
  const sort = el('sort-order').value;
  if (sort === 'low') matches.sort((a,b) => a.price - b.price);
  if (sort === 'high') matches.sort((a,b) => b.price - a.price);
  if (sort === 'name') matches.sort((a,b) => a.name.localeCompare(b.name, 'pt-BR'));
  for (const filter of filters.children) {
    filter.setAttribute('aria-pressed', String(filter.dataset.category === category));
  }
  el('clear').hidden = !search.value;
  document.body.classList.toggle('searching', Boolean(search.value.trim()));
  el('heading').textContent = search.value.trim() ? 'Resultados da busca' : 'O que vai ser hoje?';
  if (matches.length) grid.innerHTML = matches.map(card).join('');
  else if (category === 'Favoritos' && favorites.size === 0) {
    grid.innerHTML = emptyState('heart', 'Seus favoritos', 'Toque no coração de um produto para guardar aqui.');
  } else {
    grid.innerHTML = emptyState('magnify', 'Nenhum produto encontrado', 'Experimente outro nome ou escolha outra categoria.');
  }
  el('feedback').textContent = matches.length === 1 ? '1 produto encontrado' : matches.length + ' produtos encontrados';
}
function renderSummary() {
  const count = Object.values(bag).reduce((sum, q) => sum + q, 0);
  el('count').textContent = count;
  el('item-count').textContent = count === 1 ? '1 item' : count + ' itens';
  el('subtotal').textContent = money(total(bag));
  el('summary').hidden = count === 0;
  document.body.classList.toggle('has-cart', count > 0);
  document.querySelector('.cart-button').setAttribute('aria-label',
    'Carrinho, ' + el('item-count').textContent + ', ' + el('subtotal').textContent);
}
function updateBag() {
  save('nu-cart', bag);
  renderCatalog();
  renderSummary();
  if (sheet.open && view === 'cart') showCart();
}
function showPanel(type, title, html, footer = '') {
  const changeView = type !== view || !sheet.open;
  view = type;
  el('sheet-title').textContent = title;
  panel.innerHTML = html;
  bottom.innerHTML = footer;
  if (!sheet.open) sheet.showModal();
  if (changeView) {
    panel.scrollTop = 0;
    sheet.querySelector('[data-action="dismiss"]').focus({preventScroll:true});
  }
}
function bill(items) {
  return `<div class="sum-line"><b>Total</b><strong>${money(total(items))}</strong></div>`;
}
function showCart() {
  const lines = getLines(bag);
  if (!lines.length) {
    showPanel('cart', 'Seu carrinho', emptyState('bag', 'Carrinho vazio', 'Escolha seus produtos para montar um pedido.'));
    return;
  }
  const html = lines.map(p => `<div class="line">
    ${photo(p)}
    <div class="line-info">
      <strong>${p.name}</strong>
      <span class="size">${p.size} · ${money(p.price)} cada</span>
      <div class="buy">${actions(p)}<strong>${money(bag[p.id] * p.price)}</strong></div>
    </div>
  </div>`).join('');
  showPanel('cart', 'Seu carrinho', html + '<button class="text-button" data-action="dismiss">Continuar comprando</button>',
    bill(bag) + '<button class="primary" data-action="review">Revisar pedido</button>');
}
function orderList(items) {
  return `<ul>${getLines(items).map(p => `<li>${items[p.id]} × ${p.name} · ${p.size}</li>`).join('')}</ul>`;
}
function review() {
  const hasAlcohol = getLines(bag).some(p => alcoholic.has(p.category));
  const age = hasAlcohol ? `<label class="age"><input type="checkbox" required> Tenho 18 anos ou mais</label>` : '';
  showPanel('review', 'Revisar pedido', `
    <div class="order">${orderList(bag)}${bill(bag)}
      <button class="text-button" data-action="cart">Editar carrinho</button>
    </div>
    <form class="checkout" id="checkout">
      <label>Endereço em Belo Horizonte
        <input required class="address" pattern=".*\\S.*" autocomplete="street-address" maxlength="220"
          placeholder="Rua, número e bairro" title="Informe o endereço de entrega">
      </label>
      ${age}
      <p class="note">Esta é uma simulação. O endereço fica apenas nesta tela. O pedido não gera cobrança nem entrega.</p>
      <button class="primary" type="submit">Confirmar simulação</button>
    </form>`);
  el('checkout').addEventListener('submit', event => {
    event.preventDefault();
    if (view !== 'review' || !getLines(bag).length) return;
    const order = { date: Date.now(), items: bag };
    orders = [order, ...orders].slice(0, 20);
    save('nu-orders', orders);
    bag = {};
    updateBag();
    showPanel('success', 'Pedido simulado', `<div class="empty">
      ${icon('check')}<h3>Simulação concluída!</h3>
      <p>Total de ${money(total(order.items))}. Você pode consultar o resumo em Pedidos.</p>
      <button class="primary" data-action="orders">Ver meus pedidos</button>
    </div>`, '<button class="text-button" data-action="browse">Voltar ao catálogo</button>');
  });
}
function showOrders() {
  const html = orders.map((order, i) => `<section class="order">
    <strong>Pedido simulado</strong><time>${timestamp.format(order.date)}</time>
    ${orderList(order.items)}
    <div class="sum-line"><strong>${money(total(order.items))}</strong>
    <button class="text-button" data-action="repeat" data-id="${i}">Adicionar de novo</button></div>
  </section>`).join('');
  showPanel('orders', 'Meus pedidos', html || emptyState('receipt', 'Nenhum pedido por aqui', 'Suas simulações ficam neste navegador.'));
}
function installHelp() {
  const isOnline = location.protocol === 'https:' || location.protocol === 'http:';
  const qr = isOnline
    ? '<p class="note">Aponte a câmera do celular para abrir o NU Delivery.</p><canvas id="qr" role="img" aria-label="QR Code do NU Delivery"></canvas>'
    : '<p class="note">Para instalar, abra no celular o link do site publicado.</p>';
  showPanel('install', 'Usar no celular', `<div class="install">
    ${qr}
    <h3>iPhone</h3>
    <p>No Safari, toque em <b>Compartilhar</b> e em <b>Adicionar à Tela de Início</b>. Se aparecer, ative <b>Abrir como App da Web</b> e toque em <b>Adicionar</b>.</p>
    <h3>Android</h3>
    <p>No Chrome, abra o menu de três pontos. Toque em <b>Instalar e criar atalho</b> ou <b>Adicionar à tela inicial</b> e confirme.</p>
  </div>`);
  if (isOnline) drawSiteCode(el('qr'), new URL('./', location.href).href);
}
function goToCatalog() {
  if (sheet.open) sheet.close();
  search.value = '';
  category = 'Todas';
  filters.scrollLeft = 0;
  renderCatalog();
  el('catalogo').scrollIntoView();
}
function changeQuantity(id, delta) {
  const qty = Math.min(99, (bag[id] || 0) + delta);
  if (qty <= 0) delete bag[id];
  else bag[id] = qty;
  updateBag();
  el('feedback').textContent = products[id].name + ' no carrinho: ' + Math.max(0,qty);
}
function repeatOrder(index) {
  const items = orders[index].items;
  for (const product of getLines(items)) {
    const id = product.id;
    bag[id] = Math.min(99, items[id] + (bag[id] || 0));
  }
  updateBag();
  showCart();
}
function toggleFavorite(id) {
  if (favorites.has(id)) favorites.delete(id);
  else favorites.add(id);
  save('nu-favorites', [...favorites]);
  renderCatalog();
  el('feedback').textContent = favorites.has(id) ? 'Produto salvo nos favoritos' : 'Produto removido dos favoritos';
}
filters.innerHTML = categories.map(([name, symbol]) =>
  `<button data-category="${name}">${icon(symbol)}${name}</button>`).join('');
filters.addEventListener('click', event => {
  const button = event.target.closest('[data-category]');
  if (!button) return;
  category = button.dataset.category;
  renderCatalog();
  button.scrollIntoView({ block:'nearest', inline:'nearest' });
});
el('sort-order').addEventListener('change', renderCatalog);
search.addEventListener('input', () => {
  const wasSearching = document.body.classList.contains('searching');
  renderCatalog();
  if (wasSearching || search.value.trim()) el('catalogo').scrollIntoView({ behavior: 'instant' });
});
el('search-form').addEventListener('submit', event => {
  event.preventDefault();
  search.blur();
  el('catalogo').scrollIntoView();
});
el('clear').addEventListener('click', () => {
  search.value = '';
  renderCatalog();
  el('catalogo').scrollIntoView({ behavior: 'instant' });
  search.focus();
});
const handlers = {
  cart: showCart, orders: showOrders, review, phone: installHelp, repeat: repeatOrder,
  dismiss: () => sheet.close(), browse: goToCatalog, favorite: toggleFavorite,
  plus: id => changeQuantity(id, 1), minus: id => changeQuantity(id, -1)
};
document.addEventListener('click', event => {
  const button = event.target.closest('button[data-action]');
  if (!button) return;
  const { action, id } = button.dataset;
  handlers[action](Number(id));
  if (id !== undefined && !button.isConnected && event.detail === 0) {
    const root = sheet.open ? sheet : grid;
    const focus = root.querySelector(`[data-id="${id}"][data-action="${action}"]:enabled`) ||
      root.querySelector(`[data-id="${id}"][data-action="plus"], [data-id="${id}"][data-action="minus"]`) ||
      root.querySelector('button');
    focus?.focus({ preventScroll:true });
  }
});
sheet.addEventListener('click', event => {
  if (event.target !== sheet) return;
  const bounds = sheet.getBoundingClientRect();
  if (event.clientX < bounds.left || event.clientY < bounds.top) sheet.close();
});
sheet.addEventListener('close', () => {
  panel.replaceChildren();
  bottom.replaceChildren();
  view = '';
});
window.addEventListener('storage', event => {
  if (event.key === 'nu-cart') {
    bag = validBag(read('nu-cart', {}));
    renderSummary();
    if (sheet.open && (view === 'cart' || view === 'review')) showCart();
  }
  if (event.key === 'nu-favorites') favorites = readFavorites();
  if (event.key === 'nu-orders') {
    orders = readOrders();
    if (sheet.open && view === 'orders') showOrders();
  }
  renderCatalog();
});
renderCatalog();
renderSummary();
