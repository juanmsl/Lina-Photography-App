/**
 * The name shown for a version: its named transformation without the `lina_` prefix ("lina_thumb" → "thumb").
 * Cloudinary and the site keep the prefixed names, which keep Lina's transformations apart from Áureo's in the shared
 * account; only the app's screens drop it.
 */
export const versionLabel = (name: string) => name.replace(/^lina_/, '');
