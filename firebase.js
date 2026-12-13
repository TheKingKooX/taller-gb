// Conexión compartida a Firebase (mismo proyecto gb-taller-pe).
// La usan index.html (catálogo público) y admin.html (panel del taller).
import { initializeApp } from "https://www.gstatic.com/firebasejs/11.1.0/firebase-app.js";
import {
  getFirestore, collection, doc, setDoc, updateDoc, deleteDoc, onSnapshot, serverTimestamp,
  writeBatch, increment
} from "https://www.gstatic.com/firebasejs/11.1.0/firebase-firestore.js";
import {
  getAuth, GoogleAuthProvider, signInWithPopup, signOut, onAuthStateChanged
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

export async function loginGoogle() {
  await signInWithPopup(auth, googleProvider);
}

export function logout() {
  return signOut(auth);
}

// ---- Inventario (repuestos y accesorios) ----
const inventarioRef = collection(db, "inventario");

export function watchInventario(cb) {
  return onSnapshot(inventarioRef, (snap) => {
    const items = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    cb(items);
  });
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

export function crearPedido(data) {
  return setDoc(doc(pedidosRef), { ...data, estado: "Pendiente", creadoEn: serverTimestamp() });
}

export function watchPedidos(cb) {
  return onSnapshot(pedidosRef, (snap) => {
    cb(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
  });
}

export function actualizarEstadoPedido(id, estado, dispositivo) {
  return updateDoc(doc(db, "pedidos", id), { estado, ...(dispositivo ? { dispositivo } : {}) });
}

// Confirma el pago de un pedido y descuenta el stock vendido de una sola vez.
export function confirmarPagoPedido(pedido, dispositivo) {
  const batch = writeBatch(db);
  batch.update(doc(db, "pedidos", pedido.id), { estado: "Pagado", ...(dispositivo ? { dispositivo } : {}) });
  for (const item of pedido.items || []) {
    batch.update(doc(db, "inventario", item.productoId), { stock: increment(-item.cantidad) });
  }
  return batch.commit();
}

export function eliminarPedido(id) {
  return deleteDoc(doc(db, "pedidos", id));
}

// ---- Configuración de pago (QR Yape/Plin EMVCo + Lemon Cash) ----
const configPagoRef = doc(db, "config", "pago");

export function watchConfigPago(cb) {
  return onSnapshot(configPagoRef, (snap) => cb(snap.exists() ? snap.data() : {}));
}

export function guardarConfigPago(data) {
  return setDoc(configPagoRef, { ...data, actualizadoEn: serverTimestamp() });
}

// ---- Citas de taller (agendar servicio) ----
const citasRef = collection(db, "citas");

export function crearCita(data) {
  return setDoc(doc(citasRef), { ...data, estado: "Pendiente", creadoEn: serverTimestamp() });
}

export function watchCitas(cb) {
  return onSnapshot(citasRef, (snap) => {
    cb(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
  });
}

export function actualizarEstadoCita(id, estado, dispositivo) {
  return updateDoc(doc(db, "citas", id), { estado, ...(dispositivo ? { dispositivo } : {}) });
}

export function eliminarCita(id) {
  return deleteDoc(doc(db, "citas", id));
}
