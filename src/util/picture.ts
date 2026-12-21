import type { CameraSource } from '@capacitor/camera';
import { Camera, CameraResultType } from '@capacitor/camera';

import { squarePicture } from './avatar';

// Takes or chooses a photo and crops it for the account picture, or gives null if the user backs out
export const getPicture = async (source: CameraSource.Camera | CameraSource.Photos): Promise<string | null> => {
  try {
    const photo = await Camera.getPhoto({
      source,
      resultType: CameraResultType.DataUrl,
      width: 600,
      quality: 85,
    });
    return photo.dataUrl ? await squarePicture(photo.dataUrl) : null;
  } catch {
    // Closing the camera or the picker without a photo
    return null;
  }
};
