import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/button';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Chip } from '@/components/wardrobe/chip';
import { ItemImage } from '@/components/wardrobe/item-image';
import { BottomTabInset, Spacing } from '@/constants/theme';
import { BASE_TYPE_LABELS, BASE_TYPE_ORDER, type BaseType } from '@/constants/wardrobe';
import { startAddItems } from '@/features/add-items/pick-photos';
import { useCategories, useImageUrls, useItems } from '@/lib/wardrobe-api';

const COLUMNS = 3;

// Gardırop: parçaların ızgara görünümü, temel tipe göre filtre ve ekleme.
export default function WardrobeScreen() {
  const items = useItems();
  const { data: categories = [] } = useCategories();
  const [filter, setFilter] = useState<BaseType | 'all'>('all');

  const baseTypeOf = useMemo(() => {
    const map = new Map(categories.map((c) => [c.id, c.base_type]));
    return (categoryId: string) => map.get(categoryId);
  }, [categories]);

  const all = items.data ?? [];
  const visible = filter === 'all' ? all : all.filter((item) => baseTypeOf(item.category_id) === filter);
  const counts = BASE_TYPE_ORDER.map((type) => ({
    type,
    count: all.filter((item) => baseTypeOf(item.category_id) === type).length,
  })).filter((entry) => entry.count > 0);

  const urls = useImageUrls(all.map((item) => item.image_path).sort());

  return (
    <ThemedView style={styles.flex}>
      <SafeAreaView style={styles.flex} edges={['top']}>
        <View style={styles.header}>
          <View>
            <ThemedText type="subtitle">Gardırobum</ThemedText>
            {all.length > 0 ? (
              <ThemedText type="small" themeColor="textSecondary">
                {all.length} parça
              </ThemedText>
            ) : null}
          </View>
          {all.length > 0 ? <Button title="Ekle" onPress={startAddItems} /> : null}
        </View>

        {counts.length > 1 ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filters}>
            <Chip label={`Tümü (${all.length})`} selected={filter === 'all'} onPress={() => setFilter('all')} />
            {counts.map(({ type, count }) => (
              <Chip
                key={type}
                label={`${BASE_TYPE_LABELS[type]} (${count})`}
                selected={filter === type}
                onPress={() => setFilter(type)}
              />
            ))}
          </ScrollView>
        ) : null}

        {items.isLoading ? (
          <View style={styles.center}>
            <ActivityIndicator />
          </View>
        ) : items.isError ? (
          <View style={styles.center}>
            <ThemedText themeColor="textSecondary" style={styles.centered}>
              Gardırobun yüklenemedi. İnternet bağlantını kontrol et.
            </ThemedText>
            <Button title="Tekrar dene" variant="secondary" onPress={() => void items.refetch()} />
          </View>
        ) : all.length === 0 ? (
          <EmptyState />
        ) : (
          <FlatList
            data={visible}
            keyExtractor={(item) => item.id}
            numColumns={COLUMNS}
            contentContainerStyle={styles.grid}
            columnWrapperStyle={styles.row}
            refreshControl={<RefreshControl refreshing={items.isRefetching} onRefresh={() => void items.refetch()} />}
            renderItem={({ item }) => (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Parçayı aç"
                style={styles.tile}
                onPress={() => router.push({ pathname: '/item/[id]', params: { id: item.id } })}>
                <ItemImage path={item.image_path} url={urls.data?.[item.image_path]} style={styles.tileImage} />
              </Pressable>
            )}
          />
        )}
      </SafeAreaView>
    </ThemedView>
  );
}

function EmptyState() {
  return (
    <View style={styles.center}>
      <ThemedText type="subtitle" style={styles.centered}>
        Gardırobunu oluştur
      </ThemedText>
      <ThemedText themeColor="textSecondary" style={styles.centered}>
        Kıyafetlerini tek tek fotoğrafla ya da galerinden toplu seç. Arka plan telefonunda temizlenir, orijinal
        fotoğrafların telefonundan çıkmaz.
      </ThemedText>
      <ThemedText type="small" themeColor="textSecondary" style={styles.centered}>
        İpucu: Kıyafeti yatağa ya da sade bir zemine ser, tamamı görünecek şekilde yukarıdan çek.
      </ThemedText>
      <Button title="İlk kıyafetini ekle" onPress={startAddItems} />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: Spacing.four,
    paddingTop: Spacing.three,
    paddingBottom: Spacing.two,
  },
  filters: {
    gap: Spacing.two,
    paddingHorizontal: Spacing.four,
    paddingBottom: Spacing.three,
  },
  grid: {
    paddingHorizontal: Spacing.four,
    paddingBottom: BottomTabInset + Spacing.four,
    gap: Spacing.two,
  },
  row: {
    gap: Spacing.two,
  },
  tile: {
    flex: 1 / COLUMNS,
    aspectRatio: 1,
  },
  tileImage: {
    flex: 1,
  },
  center: {
    flex: 1,
    alignItems: 'stretch',
    justifyContent: 'center',
    gap: Spacing.three,
    paddingHorizontal: Spacing.four,
    paddingBottom: BottomTabInset,
  },
  centered: {
    textAlign: 'center',
  },
});
