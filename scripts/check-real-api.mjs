// Run only against the local API + Mailpit. Credentials/cookies stay in process memory.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
const origin = 'http://127.0.0.1:4200';
const png = await readFile(new URL('../e2e/fixtures/local-test.png', import.meta.url)).catch(
  () => null,
);
if (!png)
  throw new Error(
    'Place a valid PNG at e2e/fixtures/local-test.png before running this local smoke test.',
  );
const results = [];
function passed(label) {
  results.push(label);
  console.log('PASS:', label);
}
function client() {
  let cookie = '';
  return async (path, method = 'GET', body) => {
    const headers = { 'X-UPCX-Client': 'web', Origin: origin };
    if (cookie) headers.Cookie = cookie;
    const isForm = body instanceof FormData;
    if (body && !isForm) headers['Content-Type'] = 'application/json';
    const response = await fetch(origin + '/api' + path, {
      method,
      headers,
      credentials: 'include',
      body: body ? (isForm ? body : JSON.stringify(body)) : undefined,
    });
    const setCookie = response.headers.getSetCookie();
    if (setCookie.length) cookie = setCookie.map((value) => value.split(';')[0]).join('; ');
    const data = await response.json().catch(() => null);
    if (!response.ok)
      throw new Error(method + ' ' + path + ' (' + response.status + '): ' + JSON.stringify(data));
    return data;
  };
}
async function account(label) {
  const email = 'integration-' + randomUUID() + '@upc.edu.pe',
    password = 'Local-test-' + randomUUID();
  const api = client();
  const initial = await api('/auth/register', 'POST', {
    name: 'UPC-X local ' + label,
    email,
    password,
  });
  assert.ok(initial.challengeId);
  console.log('Waiting for the API resend cooldown (61 seconds): ' + label);
  await new Promise((resolve) => setTimeout(resolve, 61000));
  const resent = await api('/auth/resend', 'POST', { email });
  assert.ok(resent.challengeId);
  assert.notEqual(initial.challengeId, resent.challengeId);
  let code;
  for (let attempt = 0; attempt < 20; attempt++) {
    const mail = await fetch('http://localhost:8025/api/v1/messages').then((response) =>
      response.json(),
    );
    const message = mail.messages.find((message) =>
      message.To.some((recipient) => recipient.Address === email),
    );
    code = message?.Snippet.match(/\b[0-9]{6}\b/)?.[0];
    if (code) break;
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  if (!code) throw new Error('No OTP in local Mailpit');
  await api('/auth/verify', 'POST', { challengeId: resent.challengeId, code });
  await api('/auth/login', 'POST', { email, password });
  const me = await api('/auth/me');
  assert.equal(me.email, email);
  passed(label + ': register -> resend -> verify -> login -> auth/me');
  return { api, me };
}
const seller = await account('seller'),
  buyer = await account('buyer');
let listingId;
try {
  const form = new FormData();
  form.append('file', new File([png], 'local-test.png', { type: 'image/png' }));
  const image = await seller.api('/images', 'POST', form);
  assert.ok(image.id);
  passed('single multipart image upload');
  const input = {
    title: 'UPC-X integration ' + randomUUID(),
    description: 'Disposable local integration test listing.',
    price: 25.5,
    campus: 'Monterrico',
    category: 'Libros',
    condition: 'Usado',
    imageId: image.id,
  };
  const listing = await seller.api('/listings', 'POST', input);
  listingId = listing.id;
  assert.equal(listing.image_id, image.id);
  passed('publication with camelCase input / snake_case response');
  const collection = await buyer.api(
    '/listings?q=' +
      encodeURIComponent(input.title) +
      '&campus=Monterrico&category=Libros&limit=1&offset=0',
  );
  assert.equal(collection[0].id, listingId);
  assert.deepEqual(
    await buyer.api('/listings?q=' + encodeURIComponent(input.title) + '&limit=1&offset=1'),
    [],
  );
  passed('catalog search, campus/category, limit/offset');
  const detail = await buyer.api('/listings/' + listingId);
  assert.equal(detail.title, input.title);
  const profile = await buyer.api('/students/' + detail.seller_id);
  assert.equal(profile.id, seller.me.id);
  passed('listing detail and real seller profile');
  await buyer.api('/me/favorites/' + listingId, 'PUT');
  assert.ok((await buyer.api('/me/favorites')).some((item) => item.id === listingId));
  await buyer.api('/me/favorites/' + listingId, 'DELETE');
  assert.ok(!(await buyer.api('/me/favorites')).some((item) => item.id === listingId));
  await buyer.api('/me/favorites/' + listingId, 'PUT');
  await buyer.api('/me/favorites/' + listingId, 'DELETE');
  passed('favorites PUT -> GET -> DELETE -> undo PUT -> DELETE');
  const conversation = await buyer.api('/listings/' + listingId + '/contact', 'POST');
  assert.ok(conversation.id);
  assert.equal(conversation.listing_id, listingId);
  passed('contact returns a real conversation');
  assert.ok((await seller.api('/me/listings')).some((item) => item.id === listingId));
  const updated = await seller.api('/listings/' + listingId, 'PUT', {
    ...input,
    title: input.title + ' edited',
    price: 30,
  });
  assert.equal(updated.price, 30);
  passed('own listings and full PUT edit');
  const withdrawn = await seller.api('/listings/' + listingId, 'DELETE');
  assert.equal(withdrawn.status, 'withdrawn');
  assert.equal((await seller.api('/listings/' + listingId)).status, 'withdrawn');
  assert.ok(
    !(await buyer.api('/listings?q=' + encodeURIComponent(input.title))).some(
      (item) => item.id === listingId,
    ),
  );
  passed('withdrawal and removal from catalog');
  listingId = null;
} finally {
  if (listingId)
    await seller
      .api('/listings/' + listingId, 'DELETE')
      .catch((error) => console.error('Cleanup failed:', error.message));
  await seller.api('/auth/logout', 'POST', {});
  await buyer.api('/auth/logout', 'POST', {});
}
console.log('Local API smoke test passed (' + results.length + ' checks).');
