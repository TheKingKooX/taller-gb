// Conexión compartida a Firebase (mismo proyecto gb-taller-pe).
// La usan index.html (catálogo público) y admin.html (panel del taller).
import { initializeApp } from "https://www.gstatic.com/firebasejs/11.1.0/firebase-app.js";
import {
  getFirestore, collection, doc, getDoc, setDoc, updateDoc, deleteDoc, onSnapshot, serverTimestamp,
  writeBatch, increment, arrayUnion, runTransaction
} from "https://www.gstatic.com/firebasejs/11.1.0/firebase-firestore.js";
import {
  getAuth, GoogleAuthProvider, signInWithPopup, signOut, onAuthStateChanged,
  signInWithEmailAndPassword, sendPasswordResetEmail
} from "https://www.gstatic.com/firebasejs/11.1.0/firebase-auth.js";

const firebaseConfig = {
  apiKey: "AIzaSyCaVZ4mLLPphz5wIIONeFOwg63GecalRYU",
  authDomain: "gb-taller-pe.firebaseapp.com",
  projectId: "gb-taller-pe",
  storageBucket: "gb-taller-pe.firebasestorage.app",
  messagingSenderId: "34304901638",
  appId: "1:34304901638:web:0299a64fe66b57621d3987"
};

// ponytail: un solo admin por correo fijo; si el taller crece a varias
// personas, mover esto a una colección Firestore de "admins".
const ADMIN_EMAIL = "thekingkoox@gmail.com";

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);
export const auth = getAuth(app);
const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: "select_account" });

export function isAdmin(user) {
  return !!user && user.email === ADMIN_EMAIL;
}

export function watchAuth(cb) {
  return onAuthStateChanged(auth, cb);
}

// Panel: usuario "admin" (o el correo) + contraseña de Firebase Auth.
// La contraseña la crea el dueño con el enlace que llega a ADMIN_EMAIL.
export function loginAdmin(usuario, clave) {
  const u = usuario.trim().toLowerCase();
  return signInWithEmailAndPassword(auth, u === "admin" ? ADMIN_EMAIL : u, clave);
}

export function enviarEnlaceClaveAdmin() {
  return sendPasswordResetEmail(auth, ADMIN_EMAIL);
}

export function logout() {
  return signOut(auth);
}

// Login de clientes con Google (misma ventana emergente que el admin, sin
// restringir el correo: la cuenta de cliente se liga por WhatsApp, no por email).
export async function loginGoogleCliente() {
  const { user } = await signInWithPopup(auth, googleProvider);
  return user;
}

// ---- Cuentas de clientes (nombre + WhatsApp + PIN de 4 dígitos, o Google) ----
// Doc id = teléfono (9 dígitos). Mismo patrón que gb-taller-web/customers:
// get público por teléfono conocido (login), list solo admin, PIN en texto
// plano (riesgo aceptado para una tienda pequeña, no mueve dinero real aquí).
const clientesRef = collection(db, "clientes");

export async function obtenerCliente(telefono) {
  const snap = await getDoc(doc(clientesRef, telefono));
  return snap.exists() ? { telefono, ...snap.data() } : null;
}

export function crearClientePin(telefono, nombre, pin) {
  return setDoc(doc(clientesRef, telefono), {
    telefono, nombre, metodo: "pin", pin, pinSet: true,
    failedAttempts: 0, resetRequested: false, resetRequestedAt: null,
    pedidoIds: [], creadoEn: serverTimestamp(), actualizadoEn: serverTimestamp(),
  });
}

export function crearClienteGoogle(telefono, nombre) {
  return setDoc(doc(clientesRef, telefono), {
    telefono, nombre, metodo: "google", pin: "", pinSet: true,
    failedAttempts: 0, resetRequested: false, resetRequestedAt: null,
    pedidoIds: [], creadoEn: serverTimestamp(), actualizadoEn: serverTimestamp(),
  });
}

export function watchCliente(telefono, cb) {
  return onSnapshot(doc(clientesRef, telefono), (snap) => cb(snap.exists() ? { telefono, ...snap.data() } : null));
}

// Vincula la cuenta de Google (uid) al teléfono del cliente, para reconocerlo
// en cualquier dispositivo sin volver a pedir el teléfono.
const uidTelefonoRef = collection(db, "uid_telefono");

export function vincularUidTelefono(uid, telefono) {
  return setDoc(doc(uidTelefonoRef, uid), { telefono });
}

export async function obtenerTelefonoPorUid(uid) {
  const snap = await getDoc(doc(uidTelefonoRef, uid));
  return snap.exists() ? snap.data().telefono : null;
}

// Usado tras un reset de admin: el cliente (mismo teléfono) crea un PIN nuevo.
export function establecerPinCliente(telefono, pin) {
  return updateDoc(doc(clientesRef, telefono), {
    pin, pinSet: true, failedAttempts: 0,
    resetRequested: false, resetRequestedAt: null, actualizadoEn: serverTimestamp(),
  });
}

export function registrarFalloPin(telefono, intentos) {
  return updateDoc(doc(clientesRef, telefono), { failedAttempts: intentos, actualizadoEn: serverTimestamp() });
}

export function limpiarFallosPin(telefono) {
  return updateDoc(doc(clientesRef, telefono), { failedAttempts: 0, actualizadoEn: serverTimestamp() });
}

export function solicitarResetPin(telefono) {
  return updateDoc(doc(clientesRef, telefono), {
    resetRequested: true, resetRequestedAt: serverTimestamp(), actualizadoEn: serverTimestamp(),
  });
}

export function watchClientes(cb, onError) {
  return onSnapshot(clientesRef, (snap) => cb(snap.docs.map((d) => ({ telefono: d.id, ...d.data() }))), onError);
}

// Admin: borra el PIN del cliente (vuelve a pinSet:false para que al reingresar cree uno nuevo).
export function restablecerPinCliente(telefono) {
  return updateDoc(doc(clientesRef, telefono), {
    pin: "", pinSet: false, failedAttempts: 0, resetRequested: false, resetRequestedAt: null,
    actualizadoEn: serverTimestamp(),
  });
}

// Admin: marca como atendida una solicitud de restablecimiento (p.ej. cuenta
// de Google, que no tiene PIN que resetear) sin tocar el PIN.
export function limpiarSolicitudReset(telefono) {
  return updateDoc(doc(clientesRef, telefono), {
    resetRequested: false, resetRequestedAt: null, failedAttempts: 0, actualizadoEn: serverTimestamp(),
  });
}

// Admin: elimina la cuenta de un cliente.
export function eliminarCliente(telefono) {
  return deleteDoc(doc(clientesRef, telefono));
}

// ---- Inventario (repuestos y accesorios) ----
const inventarioRef = collection(db, "inventario");

export function watchInventario(cb, onError) {
  return onSnapshot(inventarioRef, (snap) => {
    const items = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    cb(items);
  }, onError);
}

export function guardarProducto(id, data) {
  const ref = id ? doc(db, "inventario", id) : doc(inventarioRef);
  const payload = { ...data, actualizadoEn: serverTimestamp() };
  if (!id) payload.creadoEn = serverTimestamp();
  return setDoc(ref, payload, { merge: true });
}

export function eliminarProducto(id) {
  return deleteDoc(doc(db, "inventario", id));
}

// ---- Pedidos (carrito / checkout con QR) ----
const pedidosRef = collection(db, "pedidos");

// "pedido_estado/{id}" es un espejo público (mismo id que el pedido) para que el
// cliente vea el estado y su boleta sin necesitar login ni exponer el resto de pedidos.
function datosEstadoPublico(data, estado, receiptCode, verificadoEn) {
  return {
    cliente: data.cliente,
    telefono: data.telefono,
    items: data.items.map(({ nombre, cantidad, precio }) => ({ nombre, cantidad, precio })),
    total: data.total,
    estado,
    receiptCode: receiptCode || "",
    verificadoEn: verificadoEn || null,
  };
}

export function crearPedido(data) {
  const ref = doc(pedidosRef);
  const pedido = { ...data, estado: "Pendiente", creadoEn: serverTimestamp() };
  const batch = writeBatch(db);
  batch.set(ref, pedido);
  batch.set(doc(db, "pedido_estado", ref.id), datosEstadoPublico(data, "Pendiente", "", null));
  if (data.telefono) {
    batch.update(doc(clientesRef, data.telefono), { pedidoIds: arrayUnion(ref.id) });
  }
  return batch.commit().then(() => ref.id);
}

export function watchPedidos(cb, onError) {
  return onSnapshot(pedidosRef, (snap) => {
    cb(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
  }, onError);
}

// Lectura pública en tiempo real del estado/boleta de un pedido propio (pestaña "Mis pedidos").
export function watchPedidoEstado(id, cb) {
  return onSnapshot(doc(db, "pedido_estado", id), (snap) => cb(snap.exists() ? { id, ...snap.data() } : null));
}

function boletaCode(id) {
  return "BV-" + id.slice(0, 6).toUpperCase();
}

export function actualizarEstadoPedido(id, estado, dispositivo) {
  const batch = writeBatch(db);
  batch.update(doc(db, "pedidos", id), { estado, ...(dispositivo ? { dispositivo } : {}) });
  batch.update(doc(db, "pedido_estado", id), { estado });
  return batch.commit();
}

// Confirma el pago de un pedido y descuenta el stock vendido de una sola vez.
// Usa set+merge (no update) en pedido_estado: así se autorepara si el pedido es
// de antes de que existiera este espejo público (no tendría ese documento aún).
export function confirmarPagoPedido(pedido, dispositivo) {
  const batch = writeBatch(db);
  batch.update(doc(db, "pedidos", pedido.id), { estado: "Pagado", ...(dispositivo ? { dispositivo } : {}) });
  batch.set(
    doc(db, "pedido_estado", pedido.id),
    datosEstadoPublico(pedido, "Pagado", boletaCode(pedido.id), serverTimestamp()),
    { merge: true }
  );
  for (const item of pedido.items || []) {
    batch.update(doc(db, "inventario", item.productoId), { stock: increment(-item.cantidad) });
  }
  return batch.commit();
}

export function eliminarPedido(id) {
  const batch = writeBatch(db);
  batch.delete(doc(db, "pedidos", id));
  batch.delete(doc(db, "pedido_estado", id));
  return batch.commit();
}

// ---- Configuración de pago (QR Yape/Plin EMVCo + Lemon Cash) ----
const configPagoRef = doc(db, "config", "pago");

export function watchConfigPago(cb, onError) {
  return onSnapshot(configPagoRef, (snap) => cb(snap.exists() ? snap.data() : {}), onError);
}

export function guardarConfigPago(data) {
  return setDoc(configPagoRef, { ...data, actualizadoEn: serverTimestamp() });
}

// ---- Datos del negocio (RUC, razón social, dirección…): públicos, solo Admin edita ----
const configNegocioRef = doc(db, "config", "negocio");

export function watchConfigNegocio(cb, onError) {
  return onSnapshot(configNegocioRef, (snap) => cb(snap.exists() ? snap.data() : {}), onError);
}

export function guardarConfigNegocio(data) {
  return setDoc(configNegocioRef, { ...data, actualizadoEn: serverTimestamp() });
}

// ---- Libro de Reclamaciones (Indecopi) ----
// Numeración correlativa: el id del reclamo es su número y un contador lo
// asigna dentro de una transacción (las reglas exigen que ambos coincidan).
const contadorReclamosRef = doc(db, "contadores", "reclamos");

export function crearReclamo(data) {
  return runTransaction(db, async (tx) => {
    const c = await tx.get(contadorReclamosRef);
    const numero = (c.exists() ? c.data().n : 0) + 1;
    tx.set(contadorReclamosRef, { n: numero });
    tx.set(doc(db, "reclamos", String(numero)), { ...data, numero, estado: "Pendiente", creadoEn: serverTimestamp() });
    return numero;
  });
}

export function watchReclamos(cb, onError) {
  return onSnapshot(collection(db, "reclamos"), (snap) => cb(snap.docs.map((d) => ({ id: d.id, ...d.data() }))), onError);
}

export function responderReclamo(id, respuesta, dispositivo) {
  return updateDoc(doc(db, "reclamos", id), {
    respuesta, estado: "Respondido", respondidoEn: serverTimestamp(), ...(dispositivo ? { dispositivo } : {}),
  });
}

// ---- Citas de taller (agendar servicio) ----
const citasRef = collection(db, "citas");

export function crearCita(data) {
  return setDoc(doc(citasRef), { ...data, estado: "Pendiente", creadoEn: serverTimestamp() });
}

export function watchCitas(cb, onError) {
  return onSnapshot(citasRef, (snap) => {
    cb(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
  }, onError);
}

export function actualizarEstadoCita(id, estado, dispositivo) {
  return updateDoc(doc(db, "citas", id), { estado, ...(dispositivo ? { dispositivo } : {}) });
}

export function eliminarCita(id) {
  return deleteDoc(doc(db, "citas", id));
}
