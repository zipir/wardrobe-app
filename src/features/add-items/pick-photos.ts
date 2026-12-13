import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { ActionSheetIOS, Alert, Linking } from 'react-native';

import { MAX_BATCH_SIZE } from '@/constants/wardrobe';
import { addDrafts, type DraftSource } from '@/features/add-items/drafts';
import { track } from '@/lib/analytics';
import { isCutoutAvailable } from '@modules/subject-cutout';

// "Ekle" düğmesi: kamera veya galeri seçimi, ardından gözden geçirme ekranı.
export function startAddItems() {
  if (!isCutoutAvailable) {
    Alert.alert(
      'Geliştirme sürümü gerekli',
      'Arka plan temizleme Expo Go içinde çalışmaz. Uygulamanın geliştirme sürümünde veya TestFlight sürümünde deneyebilirsin.',
    );
    return;
  }

  ActionSheetIOS.showActionSheetWithOptions(
    {
      title: 'Kıyafet ekle',
      message: 'En iyi sonuç için kıyafeti sade bir zeminde, tek başına ve tamamı görünecek şekilde çek.',
      options: ['Fotoğraf çek', `Galeriden seç (en fazla ${MAX_BATCH_SIZE})`, 'Vazgeç'],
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
      Alert.alert('Kamera izni gerekli', 'Kıyafet fotoğrafı çekebilmek için Ayarlar’dan kamera izni ver.', [
        { text: 'Vazgeç', style: 'cancel' },
        { text: 'Ayarları aç', onPress: () => Linking.openSettings() },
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
