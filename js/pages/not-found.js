'use strict';

import { connectShell, createPageRuntime } from './page-runtime.js';

const runtime = createPageRuntime();
connectShell(runtime);
Promise.resolve(runtime.loadGenres()).catch(() => {});
