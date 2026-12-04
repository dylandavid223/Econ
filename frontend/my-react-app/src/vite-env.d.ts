/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Base URL of the API, e.g. https://api.example.com/api */
  readonly VITE_API_BASE_URL?: string
  /** Legacy alias for VITE_API_BASE_URL. */
  readonly VITE_BACKEND_URL?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
