const { expect } = require('@playwright/test');

async function ensureDisclosureOpen(control) {
  const isDetails = await control.evaluate(node => node.matches('details'));
  const target = isDetails ? control.locator(':scope > summary') : control;
  const isOpen = () => control.evaluate(node => {
    if (node.matches('details')) return node.open;
    if (node.matches('summary') && node.parentElement?.matches('details')) return node.parentElement.open;
    return node.getAttribute('aria-expanded') === 'true';
  });
  await expect(target, 'Requested disclosure must be visible before opening').toBeVisible();
  if (!await isOpen()) await (await target).click();
  await expect.poll(isOpen, 'Requested disclosure did not open').toBe(true);
  return control;
}

module.exports = { ensureDisclosureOpen };
