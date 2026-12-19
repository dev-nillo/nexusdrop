/* NexusDrop — núcleo compartilhado (vitrine)
   - Cliente REST mínimo para o Supabase (substitui o SDK de ~110 KB)
   - Utilidades de preço, texto e carrinho usadas pelas duas páginas */
'use strict';

window.NEXUS = (function () {
  const SUPABASE_URL = 'https://ofktrfgwbrzewftjewze.supabase.co';
  const SUPABASE_KEY = 'sb_publishable_lBDn3j8kduTfeAtkRpgWLw_Mubzm1IF';
  const EMAIL_PEDIDO = 'nexusdropof@gmail.com';

  const BASE_HEADERS = {
    'apikey': SUPABASE_KEY,
    'Authorization': 'Bearer ' + SUPABASE_KEY
  };

  // Fetch com limite de tempo: evita carregamento infinito quando a rede oscila.
  function fetchComTimeout(url, opts, ms) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), ms || 15000);
    return fetch(url, Object.assign({}, opts, { signal: ctrl.signal })).finally(() => clearTimeout(timer));
  }

  // GET no PostgREST: dbGet('products', 'select=id,name&limit=10')
  async function dbGet(tabela, query) {
    const res = await fetchComTimeout(SUPABASE_URL + '/rest/v1/' + tabela + '?' + query, { headers: BASE_HEADERS });
    if (!res.ok) {
      const corpo = await res.text().catch(() => '');
      throw new Error('HTTP ' + res.status + (corpo ? ': ' + corpo.slice(0, 160) : ''));
    }
    return res.json();
  }

  // GET com contagem exata: devolve { data, total } (total vem do header Content-Range).
  async function dbGetCount(tabela, query) {
    const res = await fetchComTimeout(SUPABASE_URL + '/rest/v1/' + tabela + '?' + query, {
      headers: Object.assign({}, BASE_HEADERS, { 'Prefer': 'count=exact' })
    });
    if (!res.ok) {
      const corpo = await res.text().catch(() => '');
      throw new Error('HTTP ' + res.status + (corpo ? ': ' + corpo.slice(0, 160) : ''));
    }
    const data = await res.json();
    const faixa = res.headers.get('Content-Range') || '';
    const total = Number(faixa.split('/')[1]);
    return { data, total: Number.isFinite(total) ? total : data.length };
  }

  // INSERT no PostgREST: dbInsert('orders', [pedido])
  async function dbInsert(tabela, linhas) {
    const res = await fetchComTimeout(SUPABASE_URL + '/rest/v1/' + tabela, {
      method: 'POST',
      headers: Object.assign({}, BASE_HEADERS, {
        'Content-Type': 'application/json',
        'Prefer': 'return=minimal'
      }),
      body: JSON.stringify(linhas)
    });
    if (!res.ok) {
      const corpo = await res.text().catch(() => '');
      throw new Error('HTTP ' + res.status + (corpo ? ': ' + corpo.slice(0, 160) : ''));
    }
    return true;
  }

  // ---------- números e texto ----------
  // Aceita 129.9, "129,90", "1.299,90" e devolve NaN quando é lixo.
  function num(v) {
    if (v === null || v === undefined) return NaN;
    if (typeof v === 'number') return Number.isFinite(v) ? v : NaN;
    let s = String(v).trim().replace(/[^0-9,.-]/g, '');
    if (!s) return NaN;
    const ultimaVirgula = s.lastIndexOf(',');
    const ultimoPonto = s.lastIndexOf('.');
    if (ultimaVirgula >= 0 && ultimoPonto >= 0) {
      if (ultimaVirgula > ultimoPonto) s = s.replace(/\./g, '').replace(',', '.');
      else s = s.replace(/,/g, '');
    } else if (ultimaVirgula >= 0) {
      const casas = s.length - ultimaVirgula - 1;
      s = casas === 1 || casas === 2 ? s.replace(',', '.') : s.replace(/,/g, '');
    } else if (/^-?\d{1,3}(?:\.\d{3})+$/.test(s)) {
      s = s.replace(/\./g, '');
    }
    const n = Number(s);
    return Number.isFinite(n) ? n : NaN;
  }

  function brl(v) {
    const n = num(v);
    return Number.isFinite(n)
      ? n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
      : 'R$ 0,00';
  }

  function esc(v) {
    return String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  function limparDesc(v) {
    return String(v ?? '').replace(/\s*Categoria:[^.]*(\.|$)/gi, ' ').replace(/\s+/g, ' ').trim();
  }

  function normalizarTxt(v) {
    return String(v ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
  }

  // Placeholder leve para imagens quebradas (sem request extra).
  const PLACEHOLDER = 'data:image/svg+xml;utf8,' + encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300">' +
    '<rect width="400" height="300" fill="#eef1f7"/>' +
    '<path d="M200 108l52 30v60l-52 30-52-30v-60z" fill="none" stroke="#c3cbe0" stroke-width="6" stroke-linejoin="round"/>' +
    '<path d="M148 138l52 30 52-30M200 168v60" fill="none" stroke="#c3cbe0" stroke-width="6" stroke-linejoin="round"/>' +
    '</svg>'
  );

  // ---------- carrinho ----------
  function normalizarItem(i) {
    if (!i || typeof i !== 'object') return null;
    const preco = num(i.price);
    if (!Number.isFinite(preco) || preco < 0) return null;
    if (i.id === null || i.id === undefined || i.id === '') return null;
    return {
      id: i.id,
      name: String(i.name || 'Produto'),
      price: preco,
      image: String(i.image || ''),
      qty: Math.max(1, Math.floor(num(i.qty) || 1)),
      size: (i.size === null || i.size === undefined || i.size === '') ? null : String(i.size),
      supplier: (i.supplier === null || i.supplier === undefined || i.supplier === '') ? null : String(i.supplier)
    };
  }

  function lerCarrinho() {
    let bruto = [];
    try {
      const salvo = JSON.parse(localStorage.getItem('nexus_cart') || '[]');
      bruto = Array.isArray(salvo) ? salvo : [];
    } catch (e) { bruto = []; }
    return bruto.map(normalizarItem).filter(Boolean);
  }

  function gravarCarrinho(cart) {
    try { localStorage.setItem('nexus_cart', JSON.stringify(cart)); return true; }
    catch (e) { return false; }
  }

  function paraItemCarrinho(prod, qty, size) {
    return {
      id: prod.id,
      name: String(prod.name || 'Produto'),
      price: num(prod.price),
      image: String(prod.image || ''),
      qty: qty || 1,
      size: size || null,
      supplier: (prod.supplier === null || prod.supplier === undefined || prod.supplier === '') ? null : String(prod.supplier)
    };
  }

  function atualizarBadgeCarrinho() {
    const el = document.getElementById('cartCount');
    if (!el) return;
    el.textContent = lerCarrinho().reduce((a, b) => a + b.qty, 0);
  }

  // ---------- feedback ----------
  function toast(msg, tipo) {
    let wrap = document.getElementById('toastWrap');
    if (!wrap) {
      wrap = document.createElement('div');
      wrap.id = 'toastWrap';
      wrap.className = 'toast-wrap';
      wrap.setAttribute('aria-live', 'polite');
      document.body.appendChild(wrap);
    }
    const el = document.createElement('div');
    el.className = 'toast' + (tipo === 'err' ? ' err' : '');
    const icon = tipo === 'err' ? 'i-warning' : 'i-circle-check';
    el.innerHTML = '<svg class="ico" aria-hidden="true"><use href="assets/icones.svg#' + icon + '"></use></svg><span></span>';
    el.querySelector('span').textContent = msg;
    wrap.appendChild(el);
    setTimeout(() => { el.style.opacity = '0'; el.style.transition = 'opacity .25s'; }, 2600);
    setTimeout(() => el.remove(), 3000);
  }

  function abrirEmail(texto, assunto) {
    const subject = assunto || 'Contato - NexusDrop';
    const body = texto || 'Olá! Vim pela loja NexusDrop e queria tirar uma dúvida.';
    window.location.href = 'mailto:' + EMAIL_PEDIDO
      + '?subject=' + encodeURIComponent(subject)
      + '&body=' + encodeURIComponent(body);
  }

  function linkEmail(texto, assunto) {
    const subject = assunto || 'Contato - NexusDrop';
    const body = texto || '';
    return 'mailto:' + EMAIL_PEDIDO
      + '?subject=' + encodeURIComponent(subject)
      + '&body=' + encodeURIComponent(body);
  }

  return {
    cfg: { url: SUPABASE_URL, key: SUPABASE_KEY, email: EMAIL_PEDIDO },
    dbGet, dbGetCount, dbInsert,
    num, brl, esc, limparDesc, normalizarTxt,
    PLACEHOLDER,
    normalizarItem, lerCarrinho, gravarCarrinho, paraItemCarrinho, atualizarBadgeCarrinho,
    toast, abrirEmail, linkEmail
  };
})();
