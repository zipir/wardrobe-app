import { useQueryClient } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Alert, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/button';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { ItemForm } from '@/components/wardrobe/item-form';
import { Spacing } from '@/constants/theme';
import {
  clearDrafts,
  type Draft,
  removeDraft,
  retryDraft,
  updateDraft,
  updateDraftForm,
  useDrafts,
} from '@/features/add-items/drafts';
import { useTheme } from '@/hooks/use-theme';
import { track } from '@/lib/analytics';
import { type Category, createItem, queryKeys, useCategories } from '@/lib/wardrobe-api';
import { useAuth } from '@/providers/auth-provider';

// Seçilen fotoğrafların gözden geçirildiği ve tek seferde kaydedildiği ekran.
export default function AddItemsScreen() {
  const { t } = useTranslation();
  const drafts = useDrafts();
  const { data: categories = [] } = useCategories();
  const { session } = useAuth();
  const queryClient = useQueryClient();
  const theme = useTheme();
  const [saving, setSaving] = useState(false);

  const pending = drafts.filter((d) => d.status === 'waiting' || d.status === 'processing').length;
  const ready = drafts.filter((d) => d.status === 'ready');
  const incomplete = ready.filter((d) => !d.form.categoryId || !d.form.primaryColor).length;
  const canSave = !saving && pending === 0 && ready.length > 0 && incomplete === 0;

  // Ekrandan tek çıkış yolu: liste boşalınca (vazgeçme, kayıt veya son fotoğrafın
  // çıkarılması) ekran kapanır. Böylece kullanıcı boş bir ekranda kalamaz.
  useEffect(() => {
    if (drafts.length === 0 && !saving && router.canGoBack()) router.back();
  }, [drafts.length, saving]);

  const close = () => clearDrafts();

  const cancel = () => {
    if (drafts.length === 0) return close();
    Alert.alert(t('addItems.cancelTitle'), t('addItems.cancelBody'), [
      { text: t('common.continue'), style: 'cancel' },
      { text: t('addItems.cancelTitle'), style: 'destructive', onPress: close },
    ]);
  };

  const saveAll = async () => {
    const userId = session?.user.id;
    if (!userId) return;
    setSaving(true);
    let failed = 0;
    for (const draft of ready) {
      const { cutout, form } = draft;
      if (!cutout || !form.categoryId || !form.primaryColor) continue;
      updateDraft(draft.key, { status: 'saving' });
      try {
        await createItem(userId, {
          localUri: cutout.uri,
          width: cutout.width,
          height: cutout.height,
          category_id: form.categoryId,
          primary_color: form.primaryColor,
          secondary_color: form.secondaryColor,
          pattern: form.pattern,
          fit: form.fit,
          fabric: form.fabric,
          formality: form.formality,
          warmth: form.warmth,
        });
        updateDraft(draft.key, { status: 'saved' });
        track('item_added', {
          source: draft.source,
          tag_source: 'device',
          color_changed: form.primaryColor !== form.suggestedColor,
        });
      } catch {
        failed += 1;
        updateDraft(draft.key, { status: 'ready', error: 'saveFailed' });
      }
    }
    await queryClient.invalidateQueries({ queryKey: queryKeys.items });
    setSaving(false);
    if (failed === 0) close();
  };

  const saveLabel =
    pending > 0
      ? t('addItems.preparing', { count: pending })
      : incomplete > 0
        ? t('addItems.chooseCategories', { count: incomplete })
        : t('addItems.saveItems', { count: ready.length });

  return (
    <ThemedView style={styles.flex}>
      {/* Üst çubuk ekranın içinde çizilir; Vazgeç düğmesi her zaman görünür. */}
      <SafeAreaView edges={['top']} style={[styles.topBar, { borderBottomColor: theme.border }]}>
        <View style={styles.topBarSide}>
          <Button title={t('common.cancel')} variant="text" onPress={cancel} disabled={saving} />
        </View>
        <ThemedText type="smallBold" numberOfLines={1} style={styles.topBarTitle}>
          {t('addItems.reviewTitle')}
        </ThemedText>
        <View style={styles.topBarSide} />
      </SafeAreaView>
      <ScrollView contentContainerStyle={styles.list}>
        <ThemedText themeColor="textSecondary">{t('addItems.reviewIntro')}</ThemedText>
        {drafts.map((draft, index) => (
          <DraftCard key={draft.key} draft={draft} index={index} categories={categories} />
        ))}
      </ScrollView>
      <SafeAreaView edges={['bottom']} style={[styles.footer, { borderTopColor: theme.border }]}>
        <Button title={saveLabel} onPress={saveAll} disabled={!canSave} loading={saving} />
      </SafeAreaView>
    </ThemedView>
  );
}

function DraftCard({ draft, index, categories }: { draft: Draft; index: number; categories: Category[] }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const [showDetails, setShowDetails] = useState(false);
  const busy = draft.status === 'waiting' || draft.status === 'processing';

  const onCategoryChange = (category: Category) => {
    // Kategori varsayılanları, kullanıcı o alanı elle değiştirmediyse uygulanır.
    updateDraftForm(draft.key, {
      ...(draft.form.formalityTouched ? {} : { formality: category.default_formality }),
      ...(draft.form.warmthTouched ? {} : { warmth: category.default_warmth }),
    });
  };

  return (
    <ThemedView type="backgroundElement" style={styles.card}>
      <View style={styles.cardHeader}>
        <View style={[styles.preview, { backgroundColor: theme.background }]}>
          {draft.cutout ? (
            <Image source={{ uri: draft.cutout.uri }} style={styles.image} contentFit="contain" />
          ) : busy ? (
            <ActivityIndicator />
          ) : (
            <Image source={{ uri: draft.sourceUri }} style={[styles.image, styles.faded]} contentFit="cover" />
          )}
        </View>
        <View style={styles.cardInfo}>
          <ThemedText type="smallBold">{t('addItems.itemNumber', { number: index + 1 })}</ThemedText>
          {busy ? (
            <ThemedText type="small" themeColor="textSecondary">
              {draft.status === 'processing' ? t('addItems.processing') : t('addItems.waiting')}
            </ThemedText>
          ) : null}
          {draft.status === 'saving' ? (
            <ThemedText type="small" themeColor="textSecondary">
              {t('addItems.saving')}
            </ThemedText>
          ) : null}
          {draft.status === 'saved' ? (
            <ThemedText type="small" themeColor="textSecondary">
              {t('addItems.saved')}
            </ThemedText>
          ) : null}
          {draft.error ? (
            <ThemedText type="small" themeColor="danger">
              {draft.error === 'saveFailed' ? t('common.saveFailed') : t(`addItems.errors.${draft.error}`)}
            </ThemedText>
          ) : null}
          <View style={styles.cardActions}>
            {draft.status === 'failed' ? (
              <Button title={t('common.retry')} variant="text" onPress={() => retryDraft(draft.key)} />
            ) : null}
            {draft.status !== 'saving' && draft.status !== 'saved' ? (
              <Button title={t('addItems.removePhoto')} variant="text" onPress={() => removeDraft(draft.key)} />
            ) : null}
          </View>
        </View>
      </View>

      {draft.status === 'ready' ? (
        <>
          <ItemForm
            values={draft.form}
            categories={categories}
            showDetails={showDetails}
            onCategoryChange={onCategoryChange}
            onChange={(change) =>
              updateDraftForm(draft.key, {
                ...change,
                ...('formality' in change ? { formalityTouched: true } : {}),
                ...('warmth' in change ? { warmthTouched: true } : {}),
              })
            }
          />
          <Button
            title={showDetails ? t('addItems.hideDetails') : t('addItems.showDetails')}
            variant="text"
            onPress={() => setShowDetails((v) => !v)}
          />
        </>
      ) : null}
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  list: {
    padding: Spacing.four,
    gap: Spacing.three,
    paddingBottom: Spacing.six,
  },
  card: {
    borderRadius: 16,
    padding: Spacing.three,
    gap: Spacing.three,
  },
  cardHeader: {
    flexDirection: 'row',
    gap: Spacing.three,
  },
  preview: {
    width: 112,
    height: 112,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  image: {
    width: '100%',
    height: '100%',
  },
  faded: {
    opacity: 0.4,
  },
  cardInfo: {
    flex: 1,
    gap: Spacing.one,
  },
  cardActions: {
    flexDirection: 'row',
    gap: Spacing.two,
    marginTop: 'auto',
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: Spacing.one,
  },
  topBarSide: {
    flex: 1,
    alignItems: 'flex-start',
  },
  topBarTitle: {
    flex: 2,
    textAlign: 'center',
  },
  footer: {
    paddingHorizontal: Spacing.four,
    paddingTop: Spacing.three,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
});
