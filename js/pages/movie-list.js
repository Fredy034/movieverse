'use strict';

import { renderCatalogue } from './catalogue.js';
import { connectShell, createPageRuntime } from './page-runtime.js';

const runtime = createPageRuntime();
connectShell(runtime);
renderCatalogue(runtime);
