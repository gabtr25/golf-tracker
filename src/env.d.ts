/// <reference types="vite/client" />
/// <reference types="vite-plugin-pwa/react" />
/// <reference types="vite-plugin-pwa/info" />

/** Version de package.json, injectée au build. */
declare const __APP_VERSION__: string
/** Date du build (AAAA-MM-JJ, heure locale), injectée au build. */
declare const __BUILD_DATE__: string
