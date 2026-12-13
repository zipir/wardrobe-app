import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { ActionSheetIOS, Alert, Linking } from 'react-native';

import { MAX_BATCH_SIZE } from '@/constants/wardrobe';
import i18n from '@/i18n';
import { addDrafts, type DraftSource } from '@/features/add-items/drafts';
import { track } from '@/lib/analytics';
import { isCutoutAvailable } from '@modules/subject-cutout';

// "Ekle" düğmesi: kamera veya galeri seçimi, ardından gözden geçirme ekranı.
export function startAddItems() {
  if (!isCutoutAvailable) {
    Alert.alert(i18n.t('addItems.devBuildTitle'), i18n.t('addItems.devBuildBody'));
    return;
  }

  ActionSheetIOS.showActionSheetWithOptions(
    {
      title: i18n.t('addItems.sheetTitle'),
      message: i18n.t('addItems.sheetMessage'),
      options: [
        i18n.t('addItems.takePhoto'),
        i18n.t('addItems.chooseFromLibrary', { max: MAX_BATCH_SIZE }),
        i18n.t('common.cancel'),
      ],
      cancelButtonIndex: 2,
    },
    (index) => {
      if (index === 0) void pick('camera');
      if (index === 1) void pick('gallery');
    },
  );
}

async function pick(source: DraftSource) {
  let result: ImagePicker.ImagePickerResult;

  if (source === 'camera') {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      Alert.alert(i18n.t('addItems.cameraPermissionTitle'), i18n.t('addItems.cameraPermissionBody'), [
        { text: i18n.t('common.cancel'), style: 'cancel' },
        { text: i18n.t('addItems.openSettings'), onPress: () => Linking.openSettings() },
      ]);
      return;
    }
    result = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 1 });
  } else {
    // iOS galeri seçicisi uygulamaya yalnızca seçilen fotoğrafları verir; tüm galeriye erişim izni gerekmez.
    result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsMultipleSelection: true,
      selectionLimit: MAX_BATCH_SIZE,
      quality: 1,
      preferredAssetRepresentationMode: ImagePicker.UIImagePickerPreferredAssetRepresentationMode.Compatible,
    });
  }

  if (result.canceled || result.assets.length === 0) return;

  const uris = result.assets.slice(0, MAX_BATCH_SIZE).map((asset) => asset.uri);
  addDrafts(uris, source);
  track('item_add_started', { source, count: uris.length });
  router.push('/add-items');
}
