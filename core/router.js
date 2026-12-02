// Router por hash con control de acceso previo a la carga del módulo.
const rutas = new Map();
let autorizar = async () => false;
let denegado = cont => { cont.textContent = 'Acceso no autorizado.'; };
let revision = 0;
let iniciado = false;
async function navegar() {
  const turno = ++revision;
  const nombre = location.hash.replace(/^#\/?/, '').split('/')[0];
  const cont = document.getElementById('app-container');
  cont.replaceChildren();
  const vista = document.createElement('div');
  cont.append(vista);
  document.querySelectorAll('.nav-link').forEach(a => a.classList.toggle('activo', a.dataset.route === nombre));
  try {
    const permitido = await autorizar(nombre);
    if (turno !== revision) return;
    if (!permitido) { denegado(vista); return; }
    const cargar = rutas.get(nombre);
    if (!cargar) { vista.textContent = 'Esa pantalla no existe.'; return; }
    const modulo = await cargar();
    if (turno !== revision) return;
    await modulo.mount(vista);
  } catch (e) {
    if (turno !== revision) return;
    console.error(e);
    vista.textContent = 'No se pudo abrir esta pantalla. Volvé a intentar.';
  }
}
export const router = {
  register(nombre, cargar) { rutas.set(nombre, cargar); return this; },
  init(opciones) {
    autorizar = opciones.autorizar;
    denegado = opciones.denegado;
    if (!iniciado) { addEventListener('hashchange', navegar); iniciado = true; }
    return navegar();
  },
  refresh: navegar
};
