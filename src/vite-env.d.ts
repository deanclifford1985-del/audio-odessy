/// <reference types="vite/client" />
interface ImportMetaEnv {
  readonly VITE_API_MODE?: 'http' | 'local';
  readonly VITE_GENERATION_MODE?: 'stream' | 'background';
}
