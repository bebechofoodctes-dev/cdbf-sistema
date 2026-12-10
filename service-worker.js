
self.addEventListener('push', event => {
  let datos = {};

  try {
    datos = event.data?.json() || {};
  } catch {
    datos = { body: event.data?.text() };
  }

  event.waitUntil(
    self.registration.showNotification(
      datos.title || '🏍️ ¡Pedido listo!',
      {
        body: datos.body || 'Tenés un pedido listo para retirar.',
        icon: new URL('./icons/delivery-192.png', self.registration.scope).href,
        badge: new URL('./icons/delivery-192.png', self.registration.scope).href,
        data: {
          url: new URL('./#/delivery', self.registration.scope).href
        }
      }
    )
  );
});

self.addEventListener('notificationclick', event => {
  event.notification.close();

  const url = new URL(
    './#/delivery',
    self.registration.scope
  ).href;

  event.waitUntil(
    clients.matchAll({
      type: 'window',
      includeUncontrolled: true
    }).then(ventanas => {
      for (const ventana of ventanas) {
        if (ventana.url === url) {
          return ventana.focus();
        }
      }

      return clients.openWindow(url);
    })
  );
});
