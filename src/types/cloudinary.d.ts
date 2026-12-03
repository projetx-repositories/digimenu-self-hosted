
import type { CloudinaryGlobal } from "./upload";

declare global {
  interface Window {
    cloudinary?: CloudinaryGlobal;
  }
}

export {};
