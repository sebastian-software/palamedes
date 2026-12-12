import { defineNuxtPlugin, useRequestEvent } from "#app";
import { setResponseHeaders } from "h3";

// Cookie and Accept-Language select the document, so shared caches must not store it.
export default defineNuxtPlugin(() => {
  const event = useRequestEvent();
  if (event) {
    setResponseHeaders(event, {
      "cache-control": "private, no-store",
      vary: "Cookie, Accept-Language",
    });
  }
});
