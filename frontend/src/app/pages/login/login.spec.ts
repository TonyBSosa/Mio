import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { AuthService } from '../../services/auth.service';
import { TikTokLoginService } from '../../services/tiktok-login.service';

import { Login } from './login';

describe('Login', () => {
  let component: Login;
  let fixture: ComponentFixture<Login>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Login],
      providers: [
        provideRouter([]),
        // Esta prueba de enlaces no depende de sesiones guardadas por otros tests.
        { provide: AuthService, useValue: { estaAutenticado: () => false } },
        { provide: TikTokLoginService, useValue: { status: () => of({ enabled: false }) } },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(Login);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create and display visible links to terms and privacy policy', () => {
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(component).toBeTruthy();
    expect(el.querySelector('a[href="/terminos-y-condiciones"]')).toBeTruthy();
    expect(el.querySelector('a[href="/politica-de-privacidad"]')).toBeTruthy();
  });
});
