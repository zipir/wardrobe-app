import { QueryClient } from '@tanstack/react-query';

// Sunucu verisinin (kategoriler, parçalar) önbelleği. Çıkış yapılınca temizlenir.
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60_000,
      retry: 2,
    },
  },
});
