import { useQueryClient } from '@tanstack/react-query';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/button';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { ItemForm, type ItemFormValues } from '@/components/wardrobe/item-form';
import { ItemImage } from '@/components/wardrobe/item-image';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { track } from '@/lib/analytics';
import {
  archiveItem,
  type Item,
  queryKeys,
  updateItem,
  useCategories,
  useImageUrls,
  useItems,
} from '@/lib/wardrobe-api';

// Parça ayrıntısı: etiketleri düzenleme ve gardıroptan kaldırma (arşiv).
export default function ItemScreen() {
  const { t } = useTranslation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: items } = useItems();
  const item = items?.find((i) => i.id === id);
  const theme = useTheme();

  return (
    <ThemedView style={styles.flex}>
      <Stack.Screen
        options={{
          headerShown: true,
          title: t('item.title'),
          headerBackTitle: t('tabs.wardrobe'),
          headerTintColor: theme.tint,
          headerStyle: { backgroundColor: theme.background },
          headerTitleStyle: { color: theme.text },
        }}
      />
      {item ? (
        // Sunucudaki değerler değişince (örneğin kayıttan sonra) form yeniden kurulur;
        // aynı değerlerle gelen arka plan yenilemeleri düzenlenmekte olan formu bozmaz.
        <ItemEditor key={JSON.stringify(toValues(item))} item={item} />
      ) : (
        <View style={styles.center}>
          <ThemedText themeColor="textSecondary">{t('item.notFound')}</ThemedText>
        </View>
      )}
    </ThemedView>
  );
}

function toValues(item: Item): ItemFormValues {
  return {
    categoryId: item.category_id,
    primaryColor: item.primary_color,
    secondaryColor: item.secondary_color,
    pattern: item.pattern,
    fit: item.fit,
    fabric: item.fabric,
    formality: item.formality,
    warmth: item.warmth,
  };
}

function ItemEditor({ item }: { item: Item }) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const { data: categories = [] } = useCategories();
  const urls = useImageUrls([item.image_path]);
  const [values, setValues] = useState<ItemFormValues>(() => toValues(item));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const original = toValues(item);
  const changedFields = (Object.keys(values) as (keyof ItemFormValues)[]).filter(
    (key) => values[key] !== original[key],
  );
  const changed = changedFields.length > 0;

  const save = async () => {
    if (!values.categoryId || !values.primaryColor) return;
    setSaving(true);
    setError(null);
    try {
      await updateItem(item.id, {
        category_id: values.categoryId,
        primary_color: values.primaryColor,
        secondary_color: values.secondaryColor,
        pattern: values.pattern,
        fit: values.fit,
        fabric: values.fabric,
        formality: values.formality,
        warmth: values.warmth,
      });
      track('item_tags_edited', { fields: changedFields });
      await queryClient.invalidateQueries({ queryKey: queryKeys.items });
    } catch {
      setError(t('common.saveFailed'));
    } finally {
      setSaving(false);
    }
  };

  const archive = () => {
    Alert.alert(t('item.archive'), t('item.archiveConfirm'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('item.archiveAction'),
        style: 'destructive',
        onPress: async () => {
          try {
            await archiveItem(item.id);
            track('item_archived');
            await queryClient.invalidateQueries({ queryKey: queryKeys.items });
            router.back();
          } catch {
            setError(t('item.archiveFailed'));
          }
        },
      },
    ]);
  };

  return (
    <>
      <ScrollView contentContainerStyle={styles.content}>
        <ItemImage path={item.image_path} url={urls.data?.[item.image_path]} style={styles.image} />
        {error ? <ThemedText themeColor="danger">{error}</ThemedText> : null}
        <ItemForm
          values={values}
          categories={categories}
          showDetails
          onChange={(change) => setValues((v) => ({ ...v, ...change }))}
        />
        <Button title={t('item.archive')} variant="text" onPress={archive} />
      </ScrollView>
      {changed ? (
        <SafeAreaView edges={['bottom']} style={styles.footer}>
          <Button title={t('item.saveChanges')} onPress={save} loading={saving} />
        </SafeAreaView>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    padding: Spacing.four,
    gap: Spacing.four,
    paddingBottom: Spacing.six,
  },
  image: {
    width: '100%',
    aspectRatio: 1,
  },
  footer: {
    paddingHorizontal: Spacing.four,
    paddingTop: Spacing.three,
  },
});
