import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { expect, it, vi } from 'vitest';
import AuthGuard from './AuthGuard';

const session = vi.hoisted(() => ({ loading: true, user: null as null | { id: string } }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => session }));

it('hides protected records until authorization and redirects signed-out users', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const container = document.createElement('div');
  const root = createRoot(container);
  const render = () => act(async () => {
    root.render(
      <MemoryRouter initialEntries={['/app']}>
        <Routes>
          <Route path="/app" element={<AuthGuard>Private records</AuthGuard>} />
          <Route path="/auth/login" element="Sign in" />
        </Routes>
      </MemoryRouter>,
    );
  });
  try {
    await render();
    expect(container.textContent).toBe('');
    session.loading = false;
    session.user = { id: 'staff' };
    await render();
    expect(container.textContent).toBe('Private records');
    session.user = null;
    await render();
    expect(container.textContent).toBe('Sign in');
  } finally {
    await act(async () => root.unmount());
    vi.unstubAllGlobals();
  }
});
