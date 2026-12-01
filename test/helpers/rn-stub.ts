import { registerHooks } from "node:module";

export interface RnStubState {
  platformOS: "ios" | "android" | "web";
  openedUrls: string[];
  copiedTexts: string[];
  shouldFailCopy: boolean;
  toasts: Array<{ kind: "show" | "error"; message: string; options?: unknown }>;
}

const state: RnStubState = {
  platformOS: "web",
  openedUrls: [],
  copiedTexts: [],
  shouldFailCopy: false,
  toasts: [],
};

export function getRnStubState(): RnStubState {
  return state;
}

export function resetRnStubState(): void {
  state.platformOS = "web";
  state.openedUrls.length = 0;
  state.copiedTexts.length = 0;
  state.shouldFailCopy = false;
  state.toasts.length = 0;
}

let installed = false;

export function installRnHostStubs(): void {
  if (installed) return;
  installed = true;
  (globalThis as Record<string, unknown>).__PASEO_UI_TEST_STUB__ = state;

  registerHooks({
    resolve(specifier, context, nextResolve) {
      if (specifier === "react-native") {
        return { shortCircuit: true, url: "paseo-test:react-native" };
      }
      if (specifier === "@getpaseo/plugin/client/ui") {
        return { shortCircuit: true, url: "paseo-test:paseo-ui" };
      }
      return nextResolve(specifier, context);
    },
    load(url, context, nextLoad) {
      if (url === "paseo-test:react-native") {
        return {
          shortCircuit: true,
          format: "module",
          source: `
const state = globalThis.__PASEO_UI_TEST_STUB__;
export const Platform = {
  get OS() { return state.platformOS; },
  select(spec) { return spec[state.platformOS] ?? spec.default; },
};
export const Linking = {
  openURL(target) {
    state.openedUrls.push(target);
    return Promise.resolve();
  },
};
export const Text = "Text";
export const View = "View";
export const ScrollView = "ScrollView";
export const Pressable = "Pressable";
export const StyleSheet = { hairlineWidth: 0.5 };
`,
        };
      }
      if (url === "paseo-test:paseo-ui") {
        return {
          shortCircuit: true,
          format: "module",
          source: `
const state = globalThis.__PASEO_UI_TEST_STUB__;
export const Icon = "Icon";
export const ScrollView = "PaseoScrollView";
export function copyText(text) {
  if (state.shouldFailCopy) return Promise.reject(new Error("clipboard denied"));
  state.copiedTexts.push(text);
  return Promise.resolve();
}
export function useToast() {
  return {
    show(message, options) { state.toasts.push({ kind: "show", message, options }); },
    error(message) { state.toasts.push({ kind: "error", message }); },
  };
}
`,
        };
      }
      return nextLoad(url, context);
    },
  });
}
