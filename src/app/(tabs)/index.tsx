import { useTranslation } from 'react-i18next';

import { PlaceholderScreen } from '@/components/placeholder-screen';

// Bugün: etkinlik seçimi ve 3 kombin önerisi (M3'te doldurulacak).
export default function TodayScreen() {
  const { t } = useTranslation();
  return <PlaceholderScreen title={t('today.title')} description={t('today.description')} milestone={t('today.milestone')} />;
}
