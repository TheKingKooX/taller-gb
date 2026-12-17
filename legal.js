// Datos del negocio (config/negocio) para las páginas legales y el pie de la tienda.
// Lo que esté vacío en el panel simplemente no se muestra.
export function lineasProveedor(cfg) {
  return [
    cfg.razonSocial,
    cfg.ruc && `RUC ${cfg.ruc}`,
    cfg.direccion,
  ].filter(Boolean);
}

export function pintarProveedor(el, cfg) {
  const nombre = cfg.nombreComercial || 'GB MotoParts';
  const datos = [...lineasProveedor(cfg), cfg.correo, cfg.telefono && `Tel. ${cfg.telefono}`].filter(Boolean);
  el.replaceChildren();
  const b = document.createElement('b');
  b.textContent = nombre;
  el.append(b);
  for (const linea of datos) {
    const s = document.createElement('div');
    s.textContent = linea;
    el.append(s);
  }
}
