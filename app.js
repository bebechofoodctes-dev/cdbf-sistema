import { router } from './core/router.js';
import { auth, authReady, iniciarSesion, obtenerPermisos, cerrarSesion } from './modules/firebase-init/firebase-init.js';
import { onAuthStateChanged } from 'https://www.gstatic.com/firebasejs/11.0.2/firebase-auth.js';

const modulos = { cajero: '🧾 Cajero', cocina: '👨‍🍳 Cocina', delivery: '🛵 Delivery', admin: '📊 Admin' };
let permisos = null;
let ocupado = false;
const botonSalir = document.getElementById('cerrar-sesion');
function permitido(nombre) {
  return Boolean(permisos && auth.currentUser?.uid === permisos.uid && (nombre === '' || (Object.hasOwn(modulos, nombre) && (permisos.roles.includes('ADMIN') || permisos.roles.includes(nombre.toUpperCase())))));
}
function menu() {
  document.querySelectorAll('.nav-link').forEach(a => { a.hidden = !permitido(a.dataset.route); });
  botonSalir.hidden = !auth.currentUser || auth.currentUser.isAnonymous;
}
function login(cont) {
  cont.innerHTML = `<div class="welcome-screen"><h1>🍔 Sistema CDBF</h1><form id="login-cdbf"><p>Ingresá con tu cuenta personal</p><p><input name="correo" type="email" placeholder="Correo electrónico" autocomplete="username" required></p><p><input name="clave" type="password" placeholder="Contraseña" autocomplete="current-password" required></p><button type="submit">Iniciar sesión</button><p role="status"></p></form></div>`;
  const form = cont.querySelector('form');
  form.addEventListener('submit', async e => {
    e.preventDefault();
    if (ocupado) return;
    ocupado = true;
    const boton = form.querySelector('button');
    boton.disabled = true;
    const estado = form.querySelector('[role=status]');
    try {
      await iniciarSesion(form.elements.correo.value, form.elements.clave.value);
      permisos = await obtenerPermisos();
      if (!permisos) { await cerrarSesion(); throw new Error('Sin permisos'); }
      form.elements.clave.value = '';
      menu();
      await router.refresh();
    } catch (err) {
      permisos = null; menu();
      estado.textContent = 'No se pudo ingresar. Revisá tus datos y permisos.';
      form.elements.clave.value = '';
    } finally { ocupado = false; boton.disabled = false; }
  });
}
function denegado(cont) {
  if (!permisos) { login(cont); return; }
  cont.innerHTML = '<div class="welcome-screen"><h1>Acceso no autorizado</h1><a href="#/">Volver al inicio</a></div>';
}
function home(cont) {
  cont.innerHTML = '<div class="welcome-screen"><h1>🍔 Sistema CDBF</h1><p>Seleccioná un módulo para empezar</p><div class="module-cards"></div></div>';
  const cards = cont.querySelector('.module-cards');
  for (const [nombre, titulo] of Object.entries(modulos)) {
    if (!permitido(nombre)) continue;
    const a = document.createElement('a');
    a.href = '#/' + nombre; a.className = 'module-card'; a.textContent = titulo; cards.append(a);
  }
}
router.register('', () => Promise.resolve({ mount: home }))
  .register('cocina', () => import('./modules/cocina/cocina.js'))
  .register('cajero', () => import('./modules/cajero/cajero.js'))
  .register('delivery', () => import('./modules/delivery/delivery.js'))
  .register('admin', () => import('./modules/admin/admin.js'));

botonSalir.addEventListener('click', async () => {
  if (ocupado) return;
  ocupado = true; permisos = null; menu();
  try { await cerrarSesion(); location.hash = '#/'; }
  catch (e) { console.error(e); }
  finally { ocupado = false; location.reload(); }
});
await authReady;
try { permisos = await obtenerPermisos(); } catch (e) { console.error(e); }
menu();
router.init({ autorizar: async nombre => {
  if (!permisos || auth.currentUser?.uid !== permisos.uid) return false;
  try { permisos = await obtenerPermisos(); } catch { permisos = null; }
  menu(); return permitido(nombre);
}, denegado });
let uidAnterior = auth.currentUser?.uid;
onAuthStateChanged(auth, usuario => {
  const uid = usuario?.uid;
  if (uid === uidAnterior) return;
  uidAnterior = uid;
  if (ocupado) return;
  // Reiniciar para desmontar los módulos anteriores y sus listeners.
  location.reload();
});
