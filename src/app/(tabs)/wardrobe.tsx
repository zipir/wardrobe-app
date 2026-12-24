import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, FlatList, Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/button';
import { FLOATING_BUTTON_SPACE, FloatingAddButton } from '@/components/floating-add-button';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Chip } from '@/components/wardrobe/chip';
import { ItemImage } from '@/components/wardrobe/item-image';
import { BottomTabInset, Spacing } from '@/constants/theme';
import { BASE_TYPE_ORDER, type BaseType } from '@/constants/wardrobe';
import { startAddItems } from '@/features/add-items/pick-photos';
import { useCategories, useImageUrls, useItems } from '@/lib/wardrobe-api';

const COLUMNS = 3;

// Gardırop: parçaların ızgara görünümü, temel tipe göre filtre ve ekleme.
export default function WardrobeScreen() {
  const { t } = useTranslation();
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
            <ThemedText type="subtitle">{t('wardrobe.title')}</ThemedText>
            {all.length > 0 ? (
              <ThemedText type="small" themeColor="textSecondary">
                {t('wardrobe.itemCount', { count: all.length })}
              </ThemedText>
            ) : null}
          </View>
        </View>

        {counts.length > 1 ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.filterBar}
            contentContainerStyle={styles.filters}>
            <Chip label={t('wardrobe.all', { count: all.length })} selected={filter === 'all'} onPress={() => setFilter('all')} />
            {counts.map(({ type, count }) => (
              <Chip
                key={type}
                label={`${t(`baseTypes.${type}`)} (${count})`}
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
              {t('wardrobe.loadFailed')}
            </ThemedText>
            <Button title={t('common.retry')} variant="secondary" onPress={() => void items.refetch()} />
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
                accessibilityLabel={t('wardrobe.openItem')}
                style={styles.tile}
                onPress={() => router.push({ pathname: '/item/[id]', params: { id: item.id } })}>
                <ItemImage path={item.image_path} url={urls.data?.[item.image_path]} style={styles.tileImage} />
              </Pressable>
            )}
          />
        )}
      </SafeAreaView>
      {/* Gardırop boşken ekranın ortasındaki büyük düğme yeterli; doluyken yüzen düğme. */}
      {all.length > 0 ? <FloatingAddButton label={t('wardrobe.add')} onPress={startAddItems} /> : null}
    </ThemedView>
  );
}

function EmptyState() {
  const { t } = useTranslation();
  return (
    <View style={styles.center}>
      <ThemedText type="subtitle" style={styles.centered}>
        {t('wardrobe.empty.title')}
      </ThemedText>
      <ThemedText themeColor="textSecondary" style={styles.centered}>
        {t('wardrobe.empty.body')}
      </ThemedText>
      <ThemedText type="small" themeColor="textSecondary" style={styles.centered}>
        {t('wardrobe.empty.tip')}
      </ThemedText>
      <Button title={t('wardrobe.empty.cta')} onPress={startAddItems} />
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
  // Şerit içeriği kadar yer kaplasın: listenin boyuna göre büyüyüp küçülmesin.
  filterBar: {
    flexGrow: 0,
    flexShrink: 0,
  },
  filters: {
    alignItems: 'center',
    gap: Spacing.two,
    paddingHorizontal: Spacing.four,
    paddingBottom: Spacing.three,
  },
  grid: {
    paddingHorizontal: Spacing.four,
    // Son satır yüzen düğmenin altında kalmasın.
    paddingBottom: BottomTabInset + FLOATING_BUTTON_SPACE,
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
