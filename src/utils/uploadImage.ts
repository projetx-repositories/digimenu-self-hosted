import { uploadRestaurantMedia } from "@/services/mediaStorageService";

export async function uploadImage(image: File): Promise<string> {
  return uploadRestaurantMedia({ file: image });
}
