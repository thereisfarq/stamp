const form = document.querySelector('#unlock');
const status = document.querySelector('#access-status');
const studio = document.querySelector('#studio');
const button = form.querySelector('button');
const lock = document.querySelector('#lock');
const bytes = (value) => Uint8Array.from(atob(value), character => character.charCodeAt(0));

form.addEventListener('submit', async event => {
  event.preventDefault();
  button.disabled = true;
  status.textContent = 'Unlocking…';
  let url;
  try {
    const response = await fetch('./builder.enc.json', { cache: 'no-store' });
    if (!response.ok || !response.headers.get('content-type')?.includes('application/json')) {
      status.textContent = 'The builder has not been configured for this deployment.';
      return;
    }
    const { salt, iv, ciphertext, iterations } = await response.json();
    const credentials = new FormData(form);
    const input = new TextEncoder().encode(JSON.stringify([
      String(credentials.get('username')).trim(), credentials.get('password')
    ]));
    const material = await crypto.subtle.importKey('raw', input, 'PBKDF2', false, ['deriveKey']);
    const key = await crypto.subtle.deriveKey(
      { name: 'PBKDF2', salt: bytes(salt), iterations, hash: 'SHA-256' },
      material, { name: 'AES-GCM', length: 256 }, false, ['decrypt']
    );
    const source = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: bytes(iv) }, key, bytes(ciphertext));
    url = URL.createObjectURL(new Blob([source], { type: 'text/javascript' }));
    const builder = await import(url);
    await builder.mount(studio);
    form.reset();
    status.textContent = '';
    document.querySelector('#gate').hidden = true;
    studio.hidden = false;
    lock.hidden = false;
    studio.querySelector('h1').focus();
  } catch (error) {
    status.textContent = error.name === 'OperationError'
      ? 'Check your username and passphrase.'
      : 'The builder could not load. Reload the page and try again.';
  } finally {
    if (url) URL.revokeObjectURL(url);
    button.disabled = false;
  }
});
lock.addEventListener('click', () => location.reload());
