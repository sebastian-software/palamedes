import type { Locale } from "./locale";

declare global {
  namespace App {
    interface Locals {
      locale: Locale;
    }
  }
}

export {};
