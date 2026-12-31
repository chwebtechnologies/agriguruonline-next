import { userService } from '@/lib/api/user.service';
import { getValidAuthToken } from '@/lib/auth-token';
import { getSafeLanguage } from '@/lib/seo';

const headers = { 'Cache-Control': 'private, no-store' };

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const tab = searchParams.get('tab');
  const lang = getSafeLanguage(searchParams.get('lang') ?? undefined);

  const load = tab === 'notifications' ? userService.getUserNotifications
    : tab === 'alerts' ? userService.getUserAlerts
    : tab === 'ai_predicts' ? userService.getUserAiPredicts
    : null;

  if (!load) {
    return Response.json({ error: 'Invalid activity tab' }, { status: 400, headers });
  }

  try {
    const token = await getValidAuthToken();
    if (!token) {
      return Response.json({ error: 'Unauthorized' }, { status: 401, headers });
    }

    const items = await load(token, lang, true);
    return Response.json(items, { headers });
  } catch (error) {
    console.error('Failed to load user activity:', error);
    return Response.json({ error: 'Unable to load activity' }, { status: 502, headers });
  }
}
