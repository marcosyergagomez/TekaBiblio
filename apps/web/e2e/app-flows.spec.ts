import { expect, test } from '@playwright/test';

test('socio logs in, finds a seeded title, and the API accepts the reservation', async ({
  page,
}) => {
  await page.goto('/login');
  await page.getByTestId('demo-account-memberGold').click();
  await page.getByTestId('login-submit').click();

  await expect(page).toHaveURL(/\/profile$/);
  await expect(page.getByTestId('profile-page')).toBeVisible();
  await expect(page.getByTestId('profile-user-id')).toContainText('u_member_oro');

  await page.getByTestId('nav-catalog').click();
  await expect(page.getByTestId('catalog-page')).toBeVisible();
  await page.getByTestId('catalog-search').fill('Faro rojo');
  await page.getByTestId('catalog-search-submit').click();
  await expect(page.getByTestId('material-card-mat_lib_0001')).toBeVisible();
  await expect(page.getByTestId('material-title-mat_lib_0001')).toHaveText('Faro rojo');

  await page.getByTestId('reserve-mat_lib_0001').click();
  const notice = page.getByTestId('catalog-notice');
  await expect(notice).toHaveAttribute('data-tone', 'success');
  await expect(notice).toContainText('Reserva creada para Faro rojo.');

  await page.getByTestId('nav-reservations').click();
  await expect(page.getByTestId('reservations-page')).toBeVisible();
  await expect(page.getByTestId('reservation-material-mat_lib_0001')).toBeVisible();
});
