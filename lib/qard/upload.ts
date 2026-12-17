export async function uploadProfileImage(bucket: 'avatars' | 'banners', image: Blob) {
  const form = new FormData();
  form.set('bucket', bucket);
  form.set('file', image, 'image');
  const response = await fetch('/api/media', { method: 'POST', body: form });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error ?? 'Envoi impossible');
  return result as { url: string; path: string };
}
