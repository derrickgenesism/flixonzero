import { getTvRadioAnalytics } from '@/lib/tvRadioAnalytics';
import TvAnalyticsClient from './TvAnalyticsClient';

export const metadata = {
  title: 'Live TV & Radio Analytics — FlixOn Admin',
};

export const dynamic = 'force-dynamic';

export default async function TvAnalyticsPage() {
  const initialData = await getTvRadioAnalytics();
  return <TvAnalyticsClient initialData={initialData} />;
}
