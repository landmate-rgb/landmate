import rss from '@astrojs/rss';
import { getPublishedPosts } from '../utils/posts';

export async function GET(context) {
  const posts = await getPublishedPosts();
  return rss({
    title: 'El rincón del Landmate',
    description: 'Juegos de rol, campañas, mapas y ayudas de juego',
    site: context.site || 'https://github.io',
    items: posts.slice(0, 30).map((post) => ({
      title: post.data.title,
      pubDate: post.data.pubDate,
      link: `/blog/${post.id}/`,
    })),
  });
}
