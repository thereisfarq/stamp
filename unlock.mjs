const form = document.querySelector('#unlock');
const status = document.querySelector('#access-status');
const studio = document.querySelector('#studio');
const button = form.querySelector('button');
const close = document.querySelector('#lock');

form.addEventListener('submit', async event => {
  event.preventDefault();
  const catchphrase = String(new FormData(form).get('catchphrase')).trim();
  if (catchphrase.toLowerCase() !== 'farqit') {
    status.textContent = 'Try the catchphrase again.';
    form.elements.catchphrase.select();
    return;
  }
  button.disabled = true;
  status.textContent = 'Opening…';
  try {
    const builder = await import('./builder.mjs');
    await builder.mount(studio);
    form.reset();
    status.textContent = '';
    document.querySelector('#gate').hidden = true;
    studio.hidden = false;
    close.hidden = false;
    studio.querySelector('h1').focus();
  } catch {
    status.textContent = 'The builder could not load. Reload the page and try again.';
  } finally {
    button.disabled = false;
  }
});
close.addEventListener('click', () => location.reload());
