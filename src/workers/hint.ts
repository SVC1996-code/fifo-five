import type { State } from "../core";
import { practiceHint } from "../ai/coach";

self.onmessage = (event: MessageEvent<State>) => {
  self.postMessage(practiceHint(event.data));
};
