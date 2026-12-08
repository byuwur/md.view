/*
 * File: pkg/classic.d.mts
 * Desc: Declares the classic script API for TypeScript consumers.
 * Deps: ./index.mjs.
 * Copyright (c) 2026 [Mateus] byUwUr
 */

import type { byMDviewer as initialize } from "./index.mjs";

declare global {
  var byMDviewer: typeof initialize;
}
