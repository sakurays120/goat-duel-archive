/// <reference types="react-scripts" />
/// <reference types="vite/client" />
/// <reference types="eventemitter3" />

interface ImportMetaEnv {
  readonly VITE_IS_AI_MODE: boolean;
  readonly VITE_IS_AI_FIRST: boolean;
  readonly VITE_AI_MODE_DEFAULT_DECK: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

/* eslint @typescript-eslint/no-unused-vars: 0 */
import { EventEmitter } from "eventemitter3";

/* eslint no-var: 0 */
declare global {
  interface Console {
    color: (
      color: string,
      backgroundColor?: string,
    ) => (...args: Parameters<console.log>) => void;
  }

  interface Window {
    /** Set by the inline GOAT landing shell; consumed by bootstrap and Layout. */
    __goatStart?: (route?: string) => void;
    __goatRequests?: string[];
    __goatOpenSettings?: boolean;
  }
}

declare module "react-router-dom" {
  export declare function useLoaderData<T>(): T;
}
