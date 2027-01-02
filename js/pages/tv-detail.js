'use strict';

import { renderTitleDetail } from './title-detail.js';
import { connectShell, createPageRuntime } from './page-runtime.js';

const runtime = createPageRuntime();
connectShell(runtime);
renderTitleDetail(runtime);
