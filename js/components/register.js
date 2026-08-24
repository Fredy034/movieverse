'use strict';

import { AppHeader } from './app-header.js';
import { AppShell } from './app-shell.js';
import { AppSidebar } from './app-sidebar.js';
import { MobileNav } from './mobile-nav.js';

if (!customElements.get('app-header')) customElements.define('app-header', AppHeader);
if (!customElements.get('app-sidebar')) customElements.define('app-sidebar', AppSidebar);
if (!customElements.get('mobile-nav')) customElements.define('mobile-nav', MobileNav);
if (!customElements.get('app-shell')) customElements.define('app-shell', AppShell);
