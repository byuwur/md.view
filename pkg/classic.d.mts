import type { byMDviewer as initialize } from "./index.mjs";

declare global {
  var byMDviewer: typeof initialize;
}
