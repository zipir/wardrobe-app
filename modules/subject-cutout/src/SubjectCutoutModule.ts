import { NativeModule, requireOptionalNativeModule } from 'expo';

import type { CutoutResult } from './SubjectCutout.types';

declare class SubjectCutoutModule extends NativeModule<Record<string, never>> {
  cutoutAsync(uri: string, maxSize: number): Promise<CutoutResult>;
}

// Modül Expo Go'da ve Android'de bulunmaz; bu durumda null döner ve uygulama çökmeden
// "bu özellik geliştirme sürümü gerektirir" mesajı gösterebilir.
export default requireOptionalNativeModule<SubjectCutoutModule>('SubjectCutout');
