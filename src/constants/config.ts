// Herkese açık yapılandırma değerleri.
// Bu değerler uygulamanın içine gömülmek üzere tasarlanmıştır; veriyi koruyan şey
// veritabanındaki satır bazlı güvenlik (RLS) kurallarıdır.
// GİZLİ anahtarlar (Supabase secret key, yapay zeka API anahtarları) asla buraya yazılmaz.

export const SUPABASE_URL = 'https://kbbbqpuafkntncciuzgi.supabase.co';
export const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_71LBW7_69njpJ8vPywlErA_DzQPB9qb';

// Sentry DSN: hataların hangi projeye raporlanacağını söyler; gizli değildir.
export const SENTRY_DSN =
  'https://2185b4d5595dd5a33caf22f3c9e31f91@o4512584634990592.ingest.de.sentry.io/4512584652750928';

export const MIN_PASSWORD_LENGTH = 8;
