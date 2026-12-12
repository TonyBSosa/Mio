import { TestBed } from '@angular/core/testing';
import { HttpErrorResponse } from '@angular/common/http';
import { AppErrorHandler } from './app-error-handler';
import { ToastService } from './toast.service';

describe('Errores centrales locales y seguros', () => {
  let handler: AppErrorHandler;
  const toast = { error: vi.fn() };
  beforeEach(() => {
    toast.error.mockReset();
    TestBed.configureTestingModule({ providers: [AppErrorHandler, { provide: ToastService, useValue: toast }] });
    handler = TestBed.inject(AppErrorHandler);
  });
  afterEach(() => vi.restoreAllMocks());
  it('no imprime el error original ni repite el mismo incidente', () => {
    const output = vi.spyOn(console, 'error').mockImplementation(() => {});
    const error = new Error('JWT PRIVADO https://example.invalid/?token=PRIVADO');
    handler.handleError(error); handler.handleError(error);
    expect(output).toHaveBeenCalledTimes(1); expect(toast.error).toHaveBeenCalledTimes(1);
    const line = output.mock.calls[0][0] as string;
    expect(JSON.parse(line).category).toBe('unexpected'); expect(line).not.toContain('PRIVADO');
    expect(toast.error.mock.calls[0][0]).toContain('Consulta el estado');
  });
  it.each([[0,'connectivity'],[401,'authorization'],[403,'authorization'],[422,'validation'],[503,'remote_service']])('clasifica HTTP %s sin declararlo error crítico ni añadir otro toast', (status, category) => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const critical = vi.spyOn(console, 'error').mockImplementation(() => {});
    handler.handleError(new HttpErrorResponse({ status: Number(status), url: '/api/pedidos?token=PRIVADO', error: { password: 'PRIVADO' } }));
    expect(JSON.parse(warn.mock.calls[0][0] as string).category).toBe(category);
    expect(JSON.stringify(warn.mock.calls)).not.toContain('PRIVADO');
    expect(critical).not.toHaveBeenCalled(); expect(toast.error).not.toHaveBeenCalled();
  });
});
