import { ElementRef } from '@angular/core';
import { convertToParamMap } from '@angular/router';
import { Login } from '../pages/login/login';
import { retornoPublicoSeguro } from './retorno-publico';

describe('Retorno seguro tras login comercial', () => {
  const id = '507f1f77bcf86cd799439101';
  it.each(['', '?producto=' + id, '?deseo=' + id, '?compras=1'])(
    'conserva el contexto interno %s',
    (suffix) => {
      const volver = '/catalogo/' + id + suffix,
        router = { navigateByUrl: vi.fn() },
        auth = { estaAutenticado: () => true, getRol: () => 'cliente', redirigirPorRol: vi.fn() };
      const login = new Login(
        auth as any,
        new ElementRef(document.createElement('div')),
        {} as any,
        { snapshot: { queryParamMap: convertToParamMap({ volver }) } } as any,
        router as any,
      );
      login.ngOnInit();
      expect(router.navigateByUrl).toHaveBeenCalledWith(volver);
      expect(auth.redirigirPorRol).not.toHaveBeenCalled();
    },
  );
  it.each([
    'https://evil.test',
    '//evil.test',
    '/catalogo/' + id + '?compras=1&next=https://evil.test',
    '/catalogo/' + id + '#x',
    '/catalogo/' + id + '?producto=%2f%2fevil.test',
    '/admin/usuarios',
    '%2fcatalogo%2f' + id,
    '/catalogo/' + id + '\n',
  ])('rechaza %s', (volver) => expect(retornoPublicoSeguro(volver)).toBe(''));
  it('no da acciones de comprador al vendedor por el parámetro de retorno', () => {
    const router = { navigateByUrl: vi.fn() },
      auth = { estaAutenticado: () => true, getRol: () => 'vendedor', redirigirPorRol: vi.fn() };
    const login = new Login(
      auth as any,
      new ElementRef(document.createElement('div')),
      {} as any,
      {
        snapshot: {
          queryParamMap: convertToParamMap({ volver: '/catalogo/' + id + '?compras=1' }),
        },
      } as any,
      router as any,
    );
    login.ngOnInit();
    expect(router.navigateByUrl).not.toHaveBeenCalled();
    expect(auth.redirigirPorRol).toHaveBeenCalledOnce();
  });
});
