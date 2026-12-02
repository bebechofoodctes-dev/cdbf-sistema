// modules/firebase-init/firebase-init.js
import { initializeApp } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-app.js";
import { getFirestore, doc, getDocFromServer } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-firestore.js";
import { getAuth, signInAnonymously, signInWithEmailAndPassword, signOut } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-auth.js";

const firebaseConfig = {
  apiKey: "AIzaSyB0GWTLaywOq2fEdrME8jVMygsdjj49NL4",
  authDomain: "gestion-cdbf.firebaseapp.com",
  projectId: "gestion-cdbf",
  storageBucket: "gestion-cdbf.firebasestorage.app",
  messagingSenderId: "514312606131",
  appId: "1:514312606131:web:38a1ccac8f9c819a5b7bc6"
};

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);
export const auth = getAuth(app);

// Compatibilidad temporal con los módulos anteriores.
export const authReady = (async () => {
  try {
    await auth.authStateReady();
    if (auth.currentUser) return auth.currentUser;
    return (await signInAnonymously(auth)).user;
  } catch (err) {
    console.error('Error de autenticación inicial:', err.code || err.message);
    return null;
  }
})();

export async function iniciarSesion(correo, clave) {
  await authReady;
  return (await signInWithEmailAndPassword(auth, correo.trim(), clave)).user;
}

export async function obtenerPermisos() {
  await authReady;
  const usuario = auth.currentUser;
  if (!usuario || usuario.isAnonymous) return null;
  const snap = await getDocFromServer(doc(db, 'permisos', usuario.uid));
  if (auth.currentUser?.uid !== usuario.uid || !snap.exists()) return null;
  const datos = snap.data();
  if (datos.activo !== true || !Array.isArray(datos.roles) || typeof datos.staff_id !== 'string' || !datos.staff_id.trim()) return null;
  return { uid: usuario.uid, staff_id: datos.staff_id, roles: datos.roles.filter(r => typeof r === 'string'), activo: true };
}

export async function tienePermiso(rol) {
  if (!['ADMIN', 'CAJERO', 'COCINA', 'DELIVERY'].includes(rol)) return false;
  const permisos = await obtenerPermisos();
  return Boolean(permisos && (permisos.roles.includes('ADMIN') || permisos.roles.includes(rol)));
}

export async function cerrarSesion() {
  await authReady;
  await signOut(auth);
  // Mantener operativos los módulos antiguos durante la migración.
  // Eliminar este acceso anónimo cuando todos los módulos estén adaptados.
  await signInAnonymously(auth);
}
