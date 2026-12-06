// Reglas propias, deterministas. El catálogo delimita códigos personalizados,
// en lugar de asumir un prefijo o longitud de código de la POC.
const fold = v => String(v || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim().replace(/\s+/g, ' ');
function detect(content, products, context = {}) {
  const text = fold(content);
  if (/[?¿]/.test(text) || /\b(cuanto|cuesta|precio|hay|tiene|tienen|disponible|puedo|podria|sera)\b/.test(text)) return { tipo: 'consulta' };
  if (/\b(no|nunca|tampoco|cancelar|cancelo|sin)\b/.test(text)) return { tipo: 'negacion' };
  const matches = products.filter(p => {
    const code = fold(p.codigo); if (!code) return false;
    const pos = text.indexOf(code);
    return pos >= 0 && (pos === 0 || !/[\p{L}\p{N}_-]/u.test(text[pos - 1])) &&
      (pos + code.length === text.length || !/[\p{L}\p{N}_-]/u.test(text[pos + code.length]));
  });
  const verb = /\b(mio|mia|quiero|aparto|apartado|reservar|reservo)\b/.test(text);
  if (matches.length > 1) return { tipo: 'ambigua', motivo: 'Varios códigos' };
  const p = matches[0];
  if (p) {
    const bare = text === fold(p.codigo);
    // Exigir una frase cerrada; mencionar un código dentro de conversación no compra.
    const remainder = text.replace(fold(p.codigo), '').replace(/\b(mio|mia|quiero|aparto|apartado|reservar|reservo|por favor)\b/g, '').replace(/[\s,.!]/g, '');
    if ((verb && !remainder) || (bare && context.codigoSolo)) return { tipo: 'clara', productoId: String(p._id) };
    if (verb || bare) return { tipo: 'ambigua', productoId: String(p._id), motivo: 'Confirmar intención o cantidad' };
    return { tipo: 'general' };
  }
  if (verb) {
    if (/^(mio|mia|quiero|aparto|apartado|reservar|reservo)[.! ]*$/.test(text) && context.destacadoId) {
      return { tipo: context.usarDestacado ? 'clara' : 'ambigua', productoId: String(context.destacadoId), motivo: 'Sin código; contexto al recibir' };
    }
    return { tipo: /[a-z]+[-_]?\d/i.test(text) ? 'inexistente' : 'ambigua', motivo: 'Producto por identificar' };
  }
  return { tipo: 'general' };
}
module.exports = { fold, detect };
