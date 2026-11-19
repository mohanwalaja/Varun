import { api, Design, Scene } from './api';

export const FAMILY_LABELS: Record<string, string> = {
  'luxury-editorial': 'Luxury Editorial',
  'premium-corporate': 'Premium Corporate',
  minimalist: 'Minimalist',
  'modern-geometric': 'Modern Geometric',
  'traditional-indian': 'Traditional Indian',
  'south-indian-artistic': 'South Indian Artistic',
  cinematic: 'Cinematic',
  'premium-typography': 'Premium Typography',
  'three-d-graphic': '3D Graphic',
  'abstract-artistic': 'Abstract Artistic',
};

/**
 * Every slot the renderer understands. "credit-bar" only appears inside the
 * cinematic bar decoration, "seal" strikes the logo as a medallion on the art.
 */
export const LOGO_PLACEMENTS = [
  'top-center', 'top-left', 'top-right',
  'bottom-center', 'bottom-left', 'bottom-right',
  'badge', 'seal', 'credit-bar',
];

export const FORMAT_OPTIONS = [
  { key: 'ig_portrait', label: 'IG portrait', dims: '1080 × 1350' },
  { key: 'ig_square', label: 'IG square', dims: '1080 × 1080' },
  { key: 'fb_landscape', label: 'Facebook', dims: '1200 × 630' },
  { key: 'ig_story', label: 'Story', dims: '1080 × 1920' },
];

export interface GalleryResponse {
  occasion: {
    id: number;
    type: string;
    name: string;
    slug: string | null;
    summary: string;
    localName: string | null;
    priceLabel: string | null;
    serviceUrl: string | null;
    hashtags: string[];
  };
  format: string;
  count: number;
  concepts: { design: Design; scene: Scene }[];
}

export async function fetchGallery(type: string, id: number, format: string): Promise<GalleryResponse> {
  return api.get<GalleryResponse>(`/api/catalog/designs/gallery?type=${encodeURIComponent(type)}&id=${id}&format=${encodeURIComponent(format)}`);
}

export async function buildSceneFor(type: string, id: number, styleSlug: string, format: string): Promise<Scene> {
  const res = await api.post<{ scene: Scene }>('/api/studio/scenes', {
    occasionType: type,
    occasionId: id,
    styleSlug,
    format,
  });
  return res.scene;
}

export const OCCASION_PATH = (type: string, id: number | string) =>
  `/gallery/${type === 'service' ? 'service' : type}/${id}`;
