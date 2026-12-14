import { GET as handleLegacyVideo } from '@/app/video/[slug]/route';

export async function GET(request, context) {
  return handleLegacyVideo(request, context);
}
