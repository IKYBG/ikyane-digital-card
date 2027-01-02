import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: '/',
    name: 'Qard',
    short_name: 'Qard',
    description: 'Votre carte de contact, toujours à portée de main.',
    start_url: '/dashboard',
    scope: '/',
    display: 'standalone',
    orientation: 'portrait-primary',
    background_color: '#f7f7f5',
    theme_color: '#272b2c',
    icons: [
      { src: '/icons/qard-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icons/qard-512.png', sizes: '512x512', type: 'image/png' },
    ],
  };
}
