import { router } from './core/router.js';
import { auth, authReady, iniciarSesion, obtenerPermisos, cerrarSesion } from './modules/firebase-init/firebase-init.js';
import { onAuthStateChanged } from 'https://www.gstatic.com/firebasejs/11.0.2/firebase-auth.js';

const loginCSS = document.createElement('link');
loginCSS.rel = 'stylesheet';
loginCSS.href = new URL('./styles/login.css', import.meta.url).href;
document.head.append(loginCSS);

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
  cont.innerHTML = `<section class="cdbf-login" aria-label="Acceso BebechoFood y CavaDrinks">
    <div class="cdbf-login-panel">
      <div class="cdbf-login-brand" role="img" aria-label="BebechoFood × CavaDrinks"></div>
      <form id="login-cdbf">
        <label class="cdbf-login-field"><span aria-hidden="true">✉</span><input name="correo" type="email" aria-label="Correo electrónico" placeholder="Correo electrónico" autocomplete="username" required></label>
        <div class="cdbf-login-field"><span aria-hidden="true">♙</span><input name="clave" type="password" aria-label="Contraseña" placeholder="Contraseña" autocomplete="current-password" required><button class="cdbf-eye" type="button" aria-label="Mostrar contraseña" aria-pressed="false"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg></button></div>
        <button class="cdbf-submit" type="submit">INICIAR SESIÓN <span aria-hidden="true">»</span></button>
        <p role="status" aria-live="polite"></p>
      </form>
      <div class="cdbf-login-footer" role="img" aria-label="¿Listo para comenzar tu misión?"></div>
    </div>
  </section>`;
  const form = cont.querySelector('form');
  const ojo = form.querySelector('.cdbf-eye');
  ojo.addEventListener('click', () => {
    const visible = form.elements.clave.type === 'password';
    form.elements.clave.type = visible ? 'text' : 'password';
    ojo.setAttribute('aria-pressed', String(visible));
    ojo.setAttribute('aria-label', visible ? 'Ocultar contraseña' : 'Mostrar contraseña');
  });
  form.addEventListener('submit', async e => {
    e.preventDefault();
    if (ocupado) return;
    ocupado = true;
    const boton = form.querySelector('button[type=submit]');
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
