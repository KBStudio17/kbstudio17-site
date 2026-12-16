// Woodworking shop: renders shop/inventory.json into the #shop section.
(function () {
  var root = document.getElementById('shop-grid');
  if (!root) return;
  var notice = document.getElementById('shop-notice');
  var filters = document.getElementById('shop-filters');
  var dialog = document.getElementById('shop-dialog');
  var CONTACT = 'support@kbstudio17.com';
  var items = [];
  var filter = 'all';

  function el(tag, attrs, kids) {
    var n = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) {
      if (k === 'text') n.textContent = attrs[k];
      else if (k.slice(0, 2) === 'on') n.addEventListener(k.slice(2), attrs[k]);
      else n.setAttribute(k, attrs[k]);
    });
    (kids || []).forEach(function (c) { if (c) n.appendChild(c); });
    return n;
  }
  function money(c) { return '$' + (c / 100).toFixed(c % 100 ? 2 : 0).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
  function say(msg, kind) {
    notice.textContent = msg || '';
    notice.className = 'shop-notice' + (msg ? ' show' : '') + (kind ? ' ' + kind : '');
  }
  function requestLink(item) {
    var subject = 'Request: something like "' + item.name + '"';
    var bodyText = 'Hi KB Studio 17,\n\nI saw "' + item.name + '" in the shop and would like something similar.\n\nSize, wood, finish, or other details:\n\n\nName:\n';
    return 'mailto:' + CONTACT + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(bodyText);
  }
  function shippingLink(item) {
    var subject = 'Shipping quote: "' + item.name + '"';
    var bodyText = 'Hi KB Studio 17,\n\nI would like "' + item.name + '" shipped. Please send me a shipping quote.\n\nShip to (city, state, ZIP):\n\nName:\n';
    return 'mailto:' + CONTACT + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(bodyText);
  }
  function action(item, big) {
    var cls = 'button ' + (big ? '' : 'small-button ');
    if (item.external) {
      // Print-on-demand item (e.g. apparel): the button links out to the Fourthwall shop.
      return el('a', { class: cls + 'primary', href: item.external, target: '_blank', rel: 'noopener', text: 'Buy · ' + money(item.price), onclick: function (e) { e.stopPropagation(); } });
    }
    if (item.status === 'sold') {
      // Sold: the purchase button stays in place but greyed out, with a quiet link to ask for something similar.
      return el('div', { class: 'shop-sold-actions' }, [
        el('button', { class: cls + 'primary is-soldout', type: 'button', disabled: '', text: 'Sold' }),
        el('a', { class: 'shop-request', href: requestLink(item), text: 'Request one like this' })
      ]);
    }
    return el('button', { class: cls + 'primary', type: 'button', text: 'Buy · ' + money(item.price), onclick: function (e) { e.stopPropagation(); buy(item, e.currentTarget); } });
  }

  function buy(item, btn) {
    var label = btn.textContent;
    btn.disabled = true; btn.textContent = 'Opening checkout…';
    fetch('/api/checkout', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: item.id }) })
      .then(function (r) { return r.json().then(function (d) { return { status: r.status, data: d }; }); })
      .then(function (r) {
        if (r.data.url) { window.location.href = r.data.url; return; }
        if (r.status === 409) { item.status = 'sold'; if (dialog.open) dialog.close(); render(); }
        throw new Error(r.data.error || 'Checkout could not be started.');
      })
      .catch(function (e) {
        btn.disabled = false; btn.textContent = label;
        say(e.message + ' You can also email ' + CONTACT + '.', 'warn');
        notice.scrollIntoView({ block: 'center', behavior: 'smooth' });
      });
  }

  function open(item) {
    var main = el('img', { class: 'shop-dialog-main', src: item.photos[0] || '', alt: item.name });
    var thumbs = item.photos.length > 1 ? el('div', { class: 'shop-thumbs' }, item.photos.map(function (p, i) {
      return el('button', { type: 'button', 'aria-label': 'Photo ' + (i + 1), onclick: function () { main.src = p; } }, [el('img', { src: p, alt: '' })]);
    })) : null;
    var sold = item.status === 'sold';
    dialog.replaceChildren(
      el('button', { class: 'shop-close', type: 'button', 'aria-label': 'Close', text: '✕', onclick: function () { dialog.close(); } }),
      el('div', { class: 'shop-dialog-body' }, [
        el('div', { class: 'shop-dialog-media' }, [main, thumbs]),
        el('div', { class: 'shop-dialog-copy' }, [
          el('p', { class: 'eyebrow', text: sold ? 'Sold' : 'Available · one of a kind' }),
          el('h2', { text: item.name }),
          el('p', { class: 'shop-price', text: sold ? 'Sold for ' + money(item.price) : money(item.price) }),
          item.description ? el('p', { class: 'shop-desc', text: item.description }) : null,
          el('p', { class: 'small', text: sold
            ? 'This piece has found a home. Every build depends on the material at hand, so a similar piece will be its own original.'
            : 'Local pickup in Aurora, Colorado. Shipping is available on request for an additional charge. Secure checkout by Stripe.' }),
          sold ? null : el('a', { class: 'shop-request', href: shippingLink(item), text: 'Ask about shipping this piece' }),
          action(item, true)
        ])
      ])
    );
    dialog.showModal();
  }

  function card(item) {
    var sold = item.status === 'sold';
    // Sold pieces are a record only: one photo, no detail view. Available pieces open to all their photos.
    var attrs = { class: 'shop-card' + (sold ? ' is-sold' : '') };
    if (item.external) {
      // External (print-on-demand) item: the whole card opens the Fourthwall product page.
      attrs.tabindex = '0'; attrs.role = 'link'; attrs['aria-label'] = item.name;
      attrs.onclick = function () { window.open(item.external, '_blank', 'noopener'); };
      attrs.onkeydown = function (e) { if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); window.open(item.external, '_blank', 'noopener'); } };
    } else if (!sold) {
      attrs.tabindex = '0'; attrs.role = 'button'; attrs['aria-label'] = item.name;
      attrs.onclick = function () { open(item); };
      attrs.onkeydown = function (e) { if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); open(item); } };
    }
    return el('article', attrs, [
      el('div', { class: 'shop-photo' }, [
        el('img', { src: item.photos[0] || '', alt: item.name + (sold ? ' (sold)' : ''), loading: 'lazy' }),
        sold ? el('span', { class: 'shop-badge', text: 'Sold' }) : null
      ]),
      el('div', { class: 'shop-card-copy' }, [
        el('h3', { text: item.name }),
        el('p', { class: 'shop-price', text: sold ? 'Sold for ' + money(item.price) : money(item.price) }),
        sold && item.description ? el('p', { class: 'shop-card-desc', text: item.description }) : null,
        action(item, false)
      ])
    ]);
  }

  // Product data for search engines (Google reads this to show price, photo and stock in results).
  function productData() {
    try {
      var base = location.origin + '/';
      var list = items.filter(function (it) { return !it.external; }).map(function (it, n) {
        var p = {
          '@type': 'Product', name: it.name, sku: it.id,
          description: String(it.description || it.name).replace(/\s+/g, ' ').trim(),
          image: (it.photos || []).map(function (ph) { return base + ph; }),
          url: base + 'piece/' + it.id,
          brand: { '@type': 'Brand', name: 'KB Studio 17' },
          material: 'Wood',
          offers: {
            '@type': 'Offer', priceCurrency: 'USD', price: (it.price / 100).toFixed(2),
            availability: it.status === 'sold' ? 'https://schema.org/SoldOut' : 'https://schema.org/InStock',
            itemCondition: 'https://schema.org/NewCondition', url: base + 'piece/' + it.id,
            seller: { '@type': 'Organization', name: 'KB Studio 17' }
          }
        };
        return { '@type': 'ListItem', position: n + 1, item: p };
      });
      var s = document.getElementById('shop-ld') || document.createElement('script');
      s.type = 'application/ld+json'; s.id = 'shop-ld';
      s.textContent = JSON.stringify({ '@context': 'https://schema.org', '@type': 'ItemList', name: 'KB Studio 17 Woodworking', itemListElement: list });
      document.head.appendChild(s);
    } catch (e) {}
  }

  function render() {
    var ext = items.filter(function (i) { return i.external; });
    var avail = items.filter(function (i) { return !i.external && i.status !== 'sold'; });
    var sold = items.filter(function (i) { return !i.external && i.status === 'sold'; });
    // External (print-on-demand) items always sit last in the grid.
    var list = (filter === 'available' ? avail : avail.concat(sold)).concat(ext);
    filters.hidden = !sold.length || !avail.length;
    if (!list.length) {
      root.replaceChildren(el('p', { class: 'shop-empty', text: items.length
        ? 'Everything here has sold. Switch to “All work” to see past pieces and request something similar.'
        : 'New pieces are on the bench. Check back soon, or ask about a custom build below.' }));
      return;
    }
    root.replaceChildren.apply(root, list.map(card));
  }

  filters.addEventListener('click', function (e) {
    var b = e.target.closest('button[data-filter]');
    if (!b) return;
    filter = b.getAttribute('data-filter');
    Array.prototype.forEach.call(filters.querySelectorAll('button'), function (x) { x.setAttribute('aria-pressed', String(x === b)); });
    render();
  });
  dialog.addEventListener('click', function (e) { if (e.target === dialog) dialog.close(); });

  // Each piece has its own link (…/woodworking.html#piece-<id>) that opens straight to it,
  // so a specific piece can be shared without giving every piece a separate page.
  var HASH = '#piece-';
  function setHash(h) { try { history.replaceState(null, '', location.pathname + location.search + h); } catch (e) {} }
  var openPiece = open;
  function shareUrl(item) { return location.origin + '/piece/' + encodeURIComponent(item.id); }
  function shareButton(item) {
    var label = 'Share this piece';
    var b = el('button', { class: 'shop-share', type: 'button', text: label });
    b.addEventListener('click', function () {
      var url = shareUrl(item);
      function done(text) { b.textContent = text; setTimeout(function () { b.textContent = label; }, 2500); }
      if (navigator.share) { navigator.share({ title: item.name + ' | KB Studio 17 Woodworking', url: url }).catch(function () {}); return; }
      if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(url).then(function () { done('Link copied'); }, function () { window.prompt('Copy this link:', url); }); return; }
      window.prompt('Copy this link:', url);
    });
    return b;
  }
  open = function (item) {
    openPiece(item); setHash(HASH + item.id);
    var copy = dialog.querySelector('.shop-dialog-copy');
    if (copy) copy.appendChild(shareButton(item));
  };
  dialog.addEventListener('close', function () { if (location.hash.indexOf(HASH) === 0) setHash('#shop'); });
  function openFromLink() {
    if (location.hash.indexOf(HASH) !== 0) return;
    var id = decodeURIComponent(location.hash.slice(HASH.length));
    var item = items.filter(function (i) { return i.id === id; })[0];
    var shop = document.getElementById('shop');
    if (!item || item.external) { if (shop) shop.scrollIntoView(); return; }
    var soldOpens = !!root.querySelector('.shop-card.is-sold[role="button"]');
    if (dialog.open) dialog.close();
    if (item.status !== 'sold' || soldOpens) open(item);
    else if (shop) { setHash('#shop'); shop.scrollIntoView(); }
  }
  var drawShop = render, linkChecked = false;
  render = function () { drawShop(); if (!linkChecked && items.length) { linkChecked = true; openFromLink(); } };
  window.addEventListener('hashchange', openFromLink);

  function load() {
    return fetch('shop/inventory.json', { cache: 'no-store' })
      .then(function (r) { return r.json(); })
      .then(function (d) { items = (d.items || []).filter(function (i) { return i && i.id && i.photos; }); render(); productData(); })
      .catch(function () { root.replaceChildren(el('p', { class: 'shop-empty', text: 'The shop could not load. Please refresh the page.' })); });
  }

  // On a device where the owner has unlocked the Shop Manager, show a shortcut to post a piece.
  try {
    if (localStorage.getItem('kb-shop-key')) {
      filters.parentNode.insertBefore(el('p', { class: 'shop-owner' }, [
        el('a', { class: 'button primary', href: 'shop-admin.html', text: '+ Add a piece' }),
        el('span', { text: 'Only you see this button.' })
      ]), filters);
    }
  } catch (e) {}

  var paid = new URLSearchParams(location.search).get('paid');
  load().then(function () {
    if (!paid) return;
    say('Thank you! Your payment went through. I will email you shortly to arrange pickup.', 'good');
    history.replaceState(null, '', location.pathname + '#shop');
    fetch('/api/confirm?session_id=' + encodeURIComponent(paid))
      .then(function (r) { return r.json(); })
      .then(function (d) {
        if (!d.ok) return;
        // The site rebuilds about a minute after a sale; show it as sold right away for this visitor.
        items.forEach(function (i) { if (i.id === d.id) i.status = 'sold'; });
        render();
      }).catch(function () {});
  });
})();
