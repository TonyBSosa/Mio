// Lista permitida, sin decodificar entradas ni admitir URLs externas, fragmentos o parámetros adicionales.
export function retornoPublicoSeguro(valor: unknown): string {
  return typeof valor === 'string' &&
    !/[\r\n]/.test(valor) &&
    /^\/catalogo\/[a-f\d]{24}(?:\?(?:(?:producto|deseo)=[a-f\d]{24}|compras=1))?$/i.test(valor)
    ? valor
    : '';
}
