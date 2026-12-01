import { expect, test } from '@playwright/test';

test('socio logs in, finds a seeded title, and the API accepts the reservation', async ({
  page,
}) => {
  await page.goto('/login');
  await page.getByRole('button', { name: 'Socio Oro' }).click();
  await page.getByRole('button', { name: 'Entrar' }).click();

  await expect(page).toHaveURL(/\/profile$/);
  await expect(page.getByRole('heading', { name: 'Perfil actual' })).toBeVisible();
  await expect(page.getByText('u_member_oro')).toBeVisible();

  await page.getByRole('link', { name: 'Catalogo' }).click();
  await expect(page.getByRole('heading', { name: 'Catalogo' })).toBeVisible();
  await page.getByPlaceholder('Buscar por titulo').fill('Faro rojo');
  await page.getByRole('button', { name: 'Buscar' }).click();
  await expect(page.getByRole('cell', { name: 'Faro rojo' })).toBeVisible();

  await page.getByRole('button', { name: 'Reservar' }).click();
  await expect(page.getByRole('status')).toContainText('Reserva creada para Faro rojo.');

  await page.getByRole('link', { name: 'Mis reservas' }).click();
  await expect(page.getByRole('cell', { name: 'mat_lib_0001' })).toBeVisible();
});
