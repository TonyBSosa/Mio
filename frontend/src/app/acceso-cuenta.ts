import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { map } from 'rxjs';
import { AuthService } from './services/auth.service';
import { AccountPolicyService } from './services/account-policy.service';

export const accesoCuenta: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  const policy = inject(AccountPolicyService);
  const spaces: Record<string, string> = {
    vendedor: '/dashboard', cliente: '/cliente/inicio', admin: '/admin/usuarios',
  };
  return policy.load().pipe(map(enabled => enabled ? true :
    router.createUrlTree([spaces[auth.getRol()] || '/login'])));
};
