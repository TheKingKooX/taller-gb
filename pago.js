// Motor EMVCo Perú (QR interoperable Yape/Plin, tag 54 = monto dinámico + CRC-16/CCITT-FALSE).
// Portado tal cual de gb-taller-web/index.html (ya probado en producción).
// Requiere window.qrcode (assets/qrcode.min.js) cargado antes de usar buildQrSvgFromText.

export function crc16CcittFalse(str) {
  let crc = 0xFFFF;
  for (let i = 0; i < str.length; i++) {
    crc ^= (str.charCodeAt(i) & 0xFF) << 8;
    for (let j = 0; j < 8; j++) {
      crc = (crc & 0x8000) ? ((crc << 1) ^ 0x1021) : (crc << 1);
    }
  }
  return (crc & 0xFFFF).toString(16).toUpperCase().padStart(4, "0");
}

// Inserta el monto exacto (tag 54) en una trama EMVCo "000201..." ya existente
// (la que se obtiene escaneando el QR oficial "Mi QR" de Yape) y recalcula el CRC.
export function injectEmvcoAmount(rawEmvco, amountNumber) {
  if (!rawEmvco || !rawEmvco.startsWith("000201")) return null;
  const tags = [];
  let i = 0;
  while (i + 4 <= rawEmvco.length) {
    const tag = rawEmvco.slice(i, i + 2);
    const len = parseInt(rawEmvco.slice(i + 2, i + 4), 10);
    if (isNaN(len) || i + 4 + len > rawEmvco.length) return null;
    const val = rawEmvco.slice(i + 4, i + 4 + len);
    if (tag !== "63") tags.push([tag, val]);
    i += 4 + len;
  }
  const map = new Map(tags);
  if (!map.has("00")) return null;
  if (map.has("01")) map.set("01", "12"); // 12 = QR Dinámico de monto único
  map.set("54", amountNumber.toFixed(2));
  if (!map.has("53")) map.set("53", "604"); // 604 = Soles (PEN)
  const ordered = [...map.entries()].sort((a, b) => Number(a[0]) - Number(b[0]));
  const body = ordered.map(([t, v]) => t + String(v.length).padStart(2, "0") + v).join("") + "6304";
  return body + crc16CcittFalse(body);
}

// Dibuja el QR como SVG inline (sin canvas, se ve nítido a cualquier tamaño).
export function buildQrSvgFromText(payload) {
  if (typeof window.qrcode !== "function") return "";
  const qr = window.qrcode(0, "M");
  qr.addData(payload);
  qr.make();
  const count = qr.getModuleCount();
  const margin = 4; // zona silenciosa ISO/IEC 18004
  const size = count + margin * 2;
  let paths = "";
  for (let r = 0; r < count; r++) {
    for (let c = 0; c < count; c++) {
      if (qr.isDark(r, c)) paths += `<rect x="${c + margin}" y="${r + margin}" width="1" height="1" fill="#111"/>`;
    }
  }
  return `<svg viewBox="0 0 ${size} ${size}" xmlns="http://www.w3.org/2000/svg" shape-rendering="crispEdges"><rect width="${size}" height="${size}" fill="#fff"/>${paths}</svg>`;
}

// Lee una imagen (foto/captura del QR oficial) y extrae su trama EMVCo con jsQR.
// Requiere window.jsQR (assets/jsQR.min.js) cargado.
export function leerEmvcoDeImagen(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        const maxDim = 900;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const w = Math.round(img.width * scale), h = Math.round(img.height * scale);
        const canvas = document.createElement("canvas");
        canvas.width = w; canvas.height = h;
        const ctx = canvas.getContext("2d");
        ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        const data = ctx.getImageData(0, 0, w, h);
        const decoded = typeof window.jsQR === "function" ? window.jsQR(data.data, w, h, { inversionAttempts: "attemptBoth" }) : null;
        if (decoded?.data?.startsWith("000201")) resolve(decoded.data);
        else reject(new Error("no se detectó un QR EMVCo válido en la imagen"));
      };
      img.onerror = () => reject(new Error("archivo no es una imagen válida"));
      img.src = e.target.result;
    };
    reader.onerror = () => reject(new Error("no se pudo leer el archivo"));
    reader.readAsDataURL(file);
  });
}
