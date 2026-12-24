// SPDX-License-Identifier: AGPL-3.0
/**
 * Copio Scanner Encapsulated Styles & Design Tokens (CPO-032 / CPO-038)
 * 
 * Provides constructable stylesheets and adoptedStyleSheets architecture for <copio-scanner>
 * with complete Shadow DOM style encapsulation, zero global leakage, and hostile host immunity.
 */

export const scannerCss = `
:host {
  all: initial;
  display: block;
  position: relative;
  width: 100%;
  height: 100%;
  min-height: 200px;
  container-type: size;
  container-name: copio-scanner;
  overflow: hidden;
  contain: layout;
  box-sizing: border-box;
  text-align: left;
  direction: ltr;
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
  --copio-font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
  --copio-font-mono: 'JetBrains Mono', 'SFMono-Regular', Consolas, 'Liberation Mono', monospace;
  --copio-color-bg: #0b0f17;
  --copio-color-surface: #131b26;
  --copio-color-surface-elevated: #1c2736;
  --copio-color-surface-overlay: rgba(15, 22, 32, 0.88);
  --copio-color-stage-bg: #070a0f;
  --copio-color-text: #f1f5f9;
  --copio-color-text-muted: #94a3b8;
  --copio-color-text-inverse: #090d14;
  --copio-color-primary: #38bdf8;
  --copio-color-primary-hover: #7dd3fc;
  --copio-color-primary-contrast: #06131f;
  --copio-color-success: #22c55e;
  --copio-color-warning: #f59e0b;
  --copio-color-danger: #ef4444;
  --copio-color-border: rgba(148, 163, 184, 0.18);
  --copio-color-border-strong: rgba(148, 163, 184, 0.34);
  --copio-focus-ring: 0 0 0 2px #0b0f17, 0 0 0 4px #38bdf8;
  --copio-radius-sm: 6px;
  --copio-radius-md: 10px;
  --copio-radius-lg: 14px;
  --copio-radius-pill: 9999px;
  --copio-spacing-xs: 4px;
  --copio-spacing-sm: 8px;
  --copio-spacing-md: 12px;
  --copio-spacing-lg: 16px;
  --copio-spacing-xl: 24px;
  --copio-touch-target-min: 44px;
  --copio-crop-handle-hit: 48px;
  --copio-crop-handle-visual: 16px;
  --copio-shadow-elevated: 0 12px 32px -4px rgba(0, 0, 0, 0.55);
  --copio-transition-fast: 150ms cubic-bezier(0.22, 1, 0.36, 1);
  --copio-transition-normal: 240ms cubic-bezier(0.22, 1, 0.36, 1);
  font-family: var(--copio-font-family);
  font-size: 14px;
  line-height: 1.5;
  color: var(--copio-color-text);
  background-color: var(--copio-color-bg);
  color-scheme: dark;
}

:host([data-fullscreen="true"]),
:host(:fullscreen) {
  max-width: none !important;
  max-height: none !important;
  border-radius: 0 !important;
}
:host([data-fullscreen="true"]) {
  position: fixed !important;
  inset: 0 !important;
  width: 100vw !important;
  height: 100dvh !important;
  z-index: 2147483647 !important;
}
:host(:fullscreen) {
  width: 100% !important;
  height: 100% !important;
}

:host([theme="dark"]),
:host(.copio-theme-dark),
:host-context([data-theme="dark"]),
:host-context(.sl-theme-dark),
:host-context(.theme-dark) {
  color-scheme: dark;
}

/* Light Theme Override */
:host([theme="light"]),
:host(.copio-theme-light),
:host-context([data-theme="light"]),
:host-context(.sl-theme-light),
:host-context(.theme-light) {
  --copio-color-bg: #f8fafc;
  --copio-color-surface: #ffffff;
  --copio-color-surface-elevated: #f1f5f9;
  --copio-color-surface-overlay: rgba(255, 255, 255, 0.92);
  --copio-color-stage-bg: #1e293b;
  --copio-color-text: #0f172a;
  --copio-color-text-muted: #475569;
  --copio-color-text-inverse: #ffffff;
  --copio-color-primary: #0284c7;
  --copio-color-primary-hover: #0369a1;
  --copio-color-primary-contrast: #ffffff;
  --copio-color-success: #16a34a;
  --copio-color-warning: #d97706;
  --copio-color-danger: #dc2626;
  --copio-color-border: rgba(15, 23, 42, 0.12);
  --copio-color-border-strong: rgba(15, 23, 42, 0.26);
  --copio-focus-ring: 0 0 0 2px #ffffff, 0 0 0 4px #0284c7;
  --copio-radius-sm: 6px;
  --copio-radius-md: 10px;
  --copio-radius-lg: 14px;
  --copio-shadow-elevated: 0 12px 28px -4px rgba(15, 23, 42, 0.18);
  color-scheme: light;
}

/* Brand Theme Override (Emerald) */
:host([theme="brand"]),
:host(.copio-theme-brand),
:host-context([data-theme="brand"]),
:host-context(.theme-brand) {
  --copio-color-bg: #0f111a;
  --copio-color-surface: #181b28;
  --copio-color-surface-elevated: #23273a;
  --copio-color-surface-overlay: rgba(24, 27, 40, 0.90);
  --copio-color-stage-bg: #090a10;
  --copio-color-text: #f8fafc;
  --copio-color-text-muted: #9ca3af;
  --copio-color-text-inverse: #ffffff;
  --copio-color-primary: #10b981;
  --copio-color-primary-hover: #34d399;
  --copio-color-primary-contrast: #042f2e;
  --copio-color-success: #10b981;
  --copio-color-warning: #f59e0b;
  --copio-color-danger: #ef4444;
  --copio-color-border: rgba(16, 185, 129, 0.22);
  --copio-color-border-strong: rgba(16, 185, 129, 0.42);
  --copio-focus-ring: 0 0 0 2px #0f111a, 0 0 0 4px #10b981;
  --copio-radius-sm: 4px;
  --copio-radius-md: 8px;
  --copio-radius-lg: 12px;
  --copio-shadow-elevated: 0 12px 32px -4px rgba(0, 0, 0, 0.65);
  color-scheme: dark;
}

/* Auto Theme: follows prefers-color-scheme when theme is auto */
@media (prefers-color-scheme: light) {
  :host([theme="auto"]),
  :host(.copio-theme-auto) {
    --copio-color-bg: #f8fafc;
    --copio-color-surface: #ffffff;
    --copio-color-surface-elevated: #f1f5f9;
    --copio-color-surface-overlay: rgba(255, 255, 255, 0.92);
    --copio-color-stage-bg: #1e293b;
    --copio-color-text: #0f172a;
    --copio-color-text-muted: #475569;
    --copio-color-text-inverse: #ffffff;
    --copio-color-primary: #0284c7;
    --copio-color-primary-hover: #0369a1;
    --copio-color-primary-contrast: #ffffff;
    --copio-color-success: #16a34a;
    --copio-color-warning: #d97706;
    --copio-color-danger: #dc2626;
    --copio-color-border: rgba(15, 23, 42, 0.12);
    --copio-color-border-strong: rgba(15, 23, 42, 0.26);
    --copio-focus-ring: 0 0 0 2px #ffffff, 0 0 0 4px #0284c7;
    --copio-radius-sm: 6px;
    --copio-radius-md: 10px;
    --copio-radius-lg: 14px;
    --copio-shadow-elevated: 0 12px 28px -4px rgba(15, 23, 42, 0.18);
    color-scheme: light;
  }
}

/* ==========================================================================
   2. INTERNAL ELEMENT RESET (Scoped to Shadow DOM)
   ========================================================================== */
*, *::before, *::after {
  box-sizing: border-box;
}

::slotted(*) {
  box-sizing: border-box;
}

/* ==========================================================================
   3. ROOT CONTAINER & COMPONENT SHELL
   ========================================================================== */
.copio-scanner-container {
  width: 100%;
  height: 100%;
  position: relative;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  box-sizing: border-box;
  container-type: size;
  container-name: copio-scanner;
  contain: layout;
  background: var(--copio-color-bg);
  color: var(--copio-color-text);
  font-family: var(--copio-font-family);
  font-size: 14px;
  line-height: 1.5;
  text-align: left;
  direction: ltr;
  user-select: none;
}

/* Header (Shadow Part: header) */
.copio-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--copio-spacing-sm);
  padding: var(--copio-spacing-sm) var(--copio-spacing-md);
  background: var(--copio-color-surface);
  border-bottom: 1px solid var(--copio-color-border);
  min-height: 52px;
  flex-shrink: 0;
  z-index: 5;
  box-sizing: border-box;
}

.copio-header-left {
  display: flex;
  align-items: center;
  gap: var(--copio-spacing-sm);
  min-width: 0;
}

.copio-mode-badge {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 11px;
  font-weight: 600;
  padding: 4px 8px;
  border-radius: var(--copio-radius-pill);
  background: var(--copio-color-surface-elevated);
  color: var(--copio-color-primary);
  border: 1px solid var(--copio-color-border);
  white-space: nowrap;
}

.copio-title-group {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.copio-title {
  font-size: 13px;
  font-weight: 600;
  color: var(--copio-color-text);
  margin: 0;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.copio-subtitle {
  font-size: 11px;
  color: var(--copio-color-text-muted);
  margin: 0;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.copio-header-actions {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
}

/* Interactive Stage Switcher Pill (Viewfinder vs Workbench) */
.copio-stage-tabs {
  display: inline-flex;
  background: var(--copio-color-bg);
  padding: 2px;
  border-radius: var(--copio-radius-md);
  border: 1px solid var(--copio-color-border);
}

.copio-stage-tab {
  appearance: none;
  border: none;
  background: transparent;
  color: var(--copio-color-text-muted);
  font-family: inherit;
  font-size: 11px;
  font-weight: 600;
  padding: 6px 10px;
  min-height: var(--copio-touch-target-min);
  min-width: var(--copio-touch-target-min);
  border-radius: var(--copio-radius-sm);
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  transition: background var(--copio-transition-fast), color var(--copio-transition-fast);
}

.copio-stage-tab[aria-selected="true"] {
  background: var(--copio-color-surface-elevated);
  color: var(--copio-color-text);
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.25);
}

.copio-stage-tab:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

.copio-fullscreen-btn {
  appearance: none;
  border: 1px solid var(--copio-color-border);
  background: var(--copio-color-bg);
  color: var(--copio-color-text-muted);
  min-width: var(--copio-touch-target-min);
  min-height: var(--copio-touch-target-min);
  padding: 0;
  border-radius: var(--copio-radius-md);
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  transition: all var(--copio-transition-fast);
}
.copio-fullscreen-btn:hover {
  background: var(--copio-color-surface-elevated);
  color: var(--copio-color-text);
}
.copio-fullscreen-btn[aria-pressed="true"] {
  background: rgba(56, 189, 248, 0.16);
  color: var(--copio-color-primary);
  border-color: var(--copio-color-primary);
}

/* Touch-Safe Interactive Buttons (>=44px touch invariant) */
.copio-btn {
  appearance: none;
  border: 1px solid var(--copio-color-border);
  background: var(--copio-color-surface-elevated);
  color: var(--copio-color-text);
  font-family: inherit;
  font-size: 13px;
  font-weight: 600;
  min-height: var(--copio-touch-target-min);
  min-width: var(--copio-touch-target-min);
  padding: 0 12px;
  border-radius: var(--copio-radius-md);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  cursor: pointer;
  transition: all var(--copio-transition-fast);
  white-space: nowrap;
  text-decoration: none;
  box-sizing: border-box;
}

.copio-btn:hover {
  background: var(--copio-color-primary-hover);
  color: var(--copio-color-primary-contrast);
  border-color: var(--copio-color-primary);
}

.copio-btn-primary {
  background: var(--copio-color-primary);
  color: var(--copio-color-primary-contrast);
  border-color: var(--copio-color-primary);
}

.copio-btn-danger {
  background: rgba(239, 68, 68, 0.15);
  color: var(--copio-color-danger);
  border-color: rgba(239, 68, 68, 0.35);
}

.copio-btn-danger:hover {
  background: var(--copio-color-danger);
  color: #fff;
}

/* Viewfinder (Shadow Part: viewfinder) */
.copio-viewfinder,
.copio-viewfinder-stage {
  position: relative;
  flex: 1 1 auto;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  background: var(--copio-color-stage-bg);
  overflow: hidden;
  min-height: 0;
  width: 100%;
}

.copio-viewfinder-feed,
.copio-camera-feed {
  position: relative;
  flex: 1 1 0;
  min-height: 0;
  width: 100%;
  overflow: hidden;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 52px 20px 16px 20px;
  background: radial-gradient(circle at 50% 45%, #1e293b 0%, #090d14 75%);
}

.copio-camera-feed.is-shutter-flash::after {
  content: '';
  position: absolute;
  inset: 0;
  background: #ffffff;
  opacity: 0.75;
  pointer-events: none;
  z-index: 5;
  animation: copio-shutter-flash 150ms ease-out forwards;
}

@keyframes copio-shutter-flash {
  0% { opacity: 0.75; }
  100% { opacity: 0; }
}

/* Framing Guide Overlay (receipt | card | a4 | auto) */
.copio-framing-guide {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  max-width: 100%;
  max-height: 100%;
  border: 1.5px dashed rgba(56, 189, 248, 0.55);
  border-radius: 12px;
  box-shadow: 0 0 0 9999px rgba(4, 7, 12, 0.52);
  transition: all var(--copio-transition-normal);
  overflow: hidden;
}

.copio-framing-guide[data-aspect="receipt"] {
  aspect-ratio: 1 / 2.1;
  height: 100%;
}

.copio-framing-guide[data-aspect="card"] {
  aspect-ratio: 1.586 / 1;
  width: 92%;
  max-height: 82%;
}

.copio-framing-guide[data-aspect="a4"] {
  aspect-ratio: 1 / 1.414;
  height: 96%;
}

.copio-framing-guide[data-aspect="auto"] {
  width: 94%;
  height: 94%;
}

/* Corner Targeting Brackets */
.copio-corner {
  position: absolute;
  width: 22px;
  height: 22px;
  border-color: var(--copio-color-primary);
  border-style: solid;
  border-width: 0;
  pointer-events: none;
  z-index: 2;
}
.copio-corner.tl { top: 6px; left: 6px; border-top-width: 3px; border-left-width: 3px; border-top-left-radius: 6px; }
.copio-corner.tr { top: 6px; right: 6px; border-top-width: 3px; border-right-width: 3px; border-top-right-radius: 6px; }
.copio-corner.bl { bottom: 6px; left: 6px; border-bottom-width: 3px; border-left-width: 3px; border-bottom-left-radius: 6px; }
.copio-corner.br { bottom: 6px; right: 6px; border-bottom-width: 3px; border-right-width: 3px; border-bottom-right-radius: 6px; }

.copio-edge-quad {
  position: absolute;
  inset: 12px;
  border: 1px solid rgba(56, 189, 248, 0.28);
  border-radius: 8px;
  background: rgba(56, 189, 248, 0.04);
  pointer-events: none;
  z-index: 1;
}

/* Live Viewfinder SVG Quad Overlay (CPO-076) */
.copio-live-quad-overlay {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
  z-index: 6;
  overflow: hidden;
}
.copio-live-quad-polygon {
  fill: rgba(56, 189, 248, 0.18);
  stroke: var(--copio-color-primary, #38bdf8);
  stroke-width: 3;
  vector-effect: non-scaling-stroke;
  stroke-linecap: round;
  stroke-linejoin: round;
  filter: drop-shadow(0 0 6px rgba(56, 189, 248, 0.45));
}
.copio-live-quad-corner {
  fill: #ffffff;
  stroke: var(--copio-color-primary, #38bdf8);
  stroke-width: 2.5;
  filter: drop-shadow(0 0 4px rgba(0, 0, 0, 0.4));
}
.copio-camera-feed.is-detected .copio-live-quad-polygon {
  fill: rgba(34, 197, 94, 0.22);
  stroke: #22c55e;
  filter: drop-shadow(0 0 8px rgba(34, 197, 94, 0.6));
}
.copio-camera-feed.is-detected .copio-live-quad-corner {
  stroke: #22c55e;
}
.copio-camera-feed.is-tracking .copio-framing-guide {
  opacity: 0;
  pointer-events: none;
  transition: opacity var(--copio-transition-fast);
}
.copio-camera-feed.is-tracking .copio-edge-quad {
  opacity: 0.1;
  transition: opacity var(--copio-transition-fast);
}

.copio-camera-placeholder {
  position: relative;
  z-index: 2;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 16px;
  text-align: center;
  color: var(--copio-color-text-muted);
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;
  user-select: none;
  transition: color var(--copio-transition-fast), transform var(--copio-transition-fast);
}
.copio-camera-placeholder:hover {
  color: var(--copio-color-text);
  transform: scale(1.02);
}

.copio-status-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--copio-color-primary);
  box-shadow: 0 0 8px var(--copio-color-primary);
  flex-shrink: 0;
}

/* Top Viewfinder HUD Overlay (Step Pill + Privacy Assurance Badge) */
.copio-viewfinder-hud-top {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  z-index: 12;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 10px 14px;
  background: linear-gradient(to bottom, rgba(7, 10, 15, 0.85), transparent);
  pointer-events: none;
}

.copio-viewfinder-hud-top button,
.copio-viewfinder-hud-top a {
  pointer-events: auto;
}

.copio-step-pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 5px 12px;
  border-radius: var(--copio-radius-pill);
  background: rgba(15, 23, 42, 0.88);
  border: 1px solid rgba(56, 189, 248, 0.45);
  color: #f8fafc;
  font-size: 12px;
  font-weight: 600;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.35);
}

.copio-privacy-pill {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 4px 9px;
  border-radius: var(--copio-radius-pill);
  background: rgba(22, 101, 52, 0.35);
  border: 1px solid rgba(34, 197, 94, 0.4);
  color: #86efac;
  font-size: 11px;
  font-weight: 500;
}

/* Shutter Dock (Shadow Part: shutter-dock) */
.copio-shutter-dock {
  position: relative;
  z-index: 12;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 16px calc(12px + env(safe-area-inset-bottom, 0px)) 16px;
  background: var(--copio-color-surface);
  border-top: 1px solid var(--copio-color-border);
  min-height: 84px;
  flex-shrink: 0;
}

.copio-shutter-side {
  flex: 1;
  display: flex;
  align-items: center;
}

.copio-shutter-side.right {
  justify-content: flex-end;
}

.copio-shutter-btn {
  appearance: none;
  width: 64px;
  height: 64px;
  border-radius: var(--copio-radius-pill);
  border: 4px solid var(--copio-color-primary);
  background: transparent;
  padding: 4px;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  transition: transform var(--copio-transition-fast), border-color 150ms ease;
  flex-shrink: 0;
}

.copio-shutter-btn:hover {
  transform: scale(1.04);
}

.copio-shutter-btn:active {
  transform: scale(0.94);
}

.copio-shutter-btn-inner,
.copio-shutter-inner {
  width: 100%;
  height: 100%;
  border-radius: var(--copio-radius-pill);
  background: var(--copio-color-primary);
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--copio-color-primary-contrast);
  transition: transform var(--copio-transition-fast);
}

.copio-shutter-btn:active .copio-shutter-btn-inner,
.copio-shutter-btn:active .copio-shutter-inner {
  transform: scale(0.88);
}

/* Stacking Thumbnail Counter Pill in Viewfinder */
.copio-stack-pill {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-height: var(--copio-touch-target-min);
  padding: 4px 12px 4px 6px;
  border-radius: var(--copio-radius-md);
  background: var(--copio-color-surface-elevated);
  border: 1px solid var(--copio-color-primary);
  color: var(--copio-color-text);
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
}

.copio-stack-thumb {
  width: 30px;
  height: 36px;
  border-radius: 4px;
  object-fit: cover;
  border: 1px solid rgba(255, 255, 255, 0.35);
  background: #000;
}

/* Workbench & Filmstrip (Shadow Part: workbench) */
.copio-workbench,
.copio-workbench-stage {
  position: relative;
  flex: 1 1 auto;
  display: flex;
  flex-direction: column;
  background: var(--copio-color-bg);
  overflow: hidden;
  min-height: 0;
  width: 100%;
}

.copio-workbench-main {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-height: 0;
  width: 100%;
  overflow: hidden;
}

.copio-stage-canvas,
.copio-canvas-viewport {
  position: relative;
  flex: 1 1 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  padding: 16px 20px 44px 20px;
  background: var(--copio-color-stage-bg);
  min-height: 0;
  min-width: 0;
}

.copio-canvas-viewport.is-cropping {
  padding: calc(var(--copio-crop-handle-hit, 48px) / 2);
}

.copio-canvas-viewport.has-card-switcher {
  padding-top: 66px;
}

.copio-canvas-viewport.is-cropping.has-card-switcher {
  padding-top: calc(64px + var(--copio-crop-handle-hit, 48px) / 2);
}

/* Card Side Switcher */
.copio-card-side-switcher {
  position: absolute;
  top: 8px;
  left: 50%;
  transform: translateX(-50%);
  z-index: 6;
  display: inline-flex;
  gap: 4px;
  padding: 3px;
  background: var(--copio-color-surface-overlay, rgba(15, 22, 32, 0.88));
  border: 1px solid var(--copio-color-border-strong);
  border-radius: var(--copio-radius-pill);
  backdrop-filter: blur(8px);
}

.copio-side-pill {
  appearance: none;
  border: none;
  background: transparent;
  color: var(--copio-color-text-muted);
  font-family: inherit;
  font-size: 11px;
  font-weight: 600;
  padding: 6px 12px;
  min-height: var(--copio-touch-target-min);
  min-width: var(--copio-touch-target-min);
  border-radius: var(--copio-radius-pill);
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.copio-side-pill[aria-selected="true"] {
  background: var(--copio-color-primary);
  color: var(--copio-color-primary-contrast);
}

.copio-stage-figure,
.copio-canvas-wrapper {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  max-width: 100%;
  max-height: 100%;
  min-width: 0;
  min-height: 0;
}

.copio-stage-canvas img,
.copio-stage-img,
.copio-stage-image {
  display: block;
  max-width: 100%;
  max-height: 100%;
  width: auto;
  height: auto;
  object-fit: contain;
  box-shadow: var(--copio-shadow-elevated);
  border-radius: var(--copio-radius-sm);
  user-select: none;
}

.copio-crop-layer {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  overflow: visible;
  z-index: 8;
  touch-action: none;
}

.copio-crop-box {
  position: absolute;
  border: 2px solid var(--copio-color-primary);
  box-shadow: 0 0 0 9999px rgba(5, 8, 14, 0.68);
  cursor: move;
  touch-action: none;
  box-sizing: border-box;
}

/* Rule-of-thirds crop grid */
.copio-crop-grid {
  position: absolute;
  inset: 0;
  pointer-events: none;
  background-image:
    linear-gradient(to right, rgba(56, 189, 248, 0.28) 1px, transparent 1px),
    linear-gradient(to bottom, rgba(56, 189, 248, 0.28) 1px, transparent 1px);
  background-size: 33.333% 33.333%;
}

/* 48px x 48px Touch Target Handles (exceeds 44px requirement) */
.copio-crop-handle {
  position: absolute;
  width: var(--copio-crop-handle-hit);
  height: var(--copio-crop-handle-hit);
  min-width: 44px;
  min-height: 44px;
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 10;
  touch-action: none;
  box-sizing: border-box;
}

.copio-crop-handle::after {
  content: '';
  width: var(--copio-crop-handle-visual);
  height: var(--copio-crop-handle-visual);
  border-radius: 50%;
  background: var(--copio-color-primary);
  border: 2.5px solid #ffffff;
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.5);
  transition: transform 120ms ease;
  box-sizing: border-box;
}

.copio-crop-handle:hover::after,
.copio-crop-handle:active::after {
  transform: scale(1.25);
  background: var(--copio-color-success, #22c55e);
}

.copio-crop-handle.nw { top: -24px; left: -24px; cursor: nwse-resize; }
.copio-crop-handle.ne { top: -24px; right: -24px; cursor: nesw-resize; }
.copio-crop-handle.sw { bottom: -24px; left: -24px; cursor: nesw-resize; }
.copio-crop-handle.se { bottom: -24px; right: -24px; cursor: nwse-resize; }
.copio-crop-handle.n, .copio-crop-handle.edge-n { top: -24px; left: calc(50% - 24px); cursor: ns-resize; }
.copio-crop-handle.s, .copio-crop-handle.edge-s { bottom: -24px; left: calc(50% - 24px); cursor: ns-resize; }
.copio-crop-handle.w, .copio-crop-handle.edge-w { left: -24px; top: calc(50% - 24px); cursor: ew-resize; }
.copio-crop-handle.e, .copio-crop-handle.edge-e { right: -24px; top: calc(50% - 24px); cursor: ew-resize; }

/* 4-Corner Perspective Quad Crop (CPO-075) */
.copio-crop-quad-svg {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
  overflow: visible;
}

.copio-crop-mask {
  fill: rgba(5, 8, 14, 0.68);
}

.copio-crop-quad-outline {
  fill: rgba(56, 189, 248, 0.06);
  stroke: var(--copio-color-primary);
  stroke-width: 2;
  vector-effect: non-scaling-stroke;
  pointer-events: auto;
  cursor: move;
}

.copio-crop-quad-grid {
  stroke: rgba(56, 189, 248, 0.35);
  stroke-width: 1;
  vector-effect: non-scaling-stroke;
  pointer-events: none;
}

.copio-quad-handle {
  transform: translate(-50%, -50%);
  cursor: grab;
}

.copio-quad-handle:active {
  cursor: grabbing;
}

.copio-crop-magnifier {
  position: absolute;
  width: 96px;
  height: 96px;
  border-radius: 50%;
  border: 2.5px solid var(--copio-color-primary);
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.55);
  pointer-events: none;
  z-index: 20;
  display: none;
  background: #0b0f17;
  transform: translate(-50%, -125%);
}

/* Filmstrip & Reorder Tray */
.copio-filmstrip,
.copio-filmstrip-bar {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 12px;
  background: var(--copio-color-surface);
  border-top: 1px solid var(--copio-color-border);
  overflow-x: auto;
  min-height: 80px;
  flex-shrink: 0;
  scrollbar-width: thin;
}

.copio-filmstrip-scroll {
  display: flex;
  align-items: center;
  gap: 8px;
}

.copio-filmstrip-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  flex-shrink: 0;
}

.copio-thumb-container {
  position: relative;
  width: 56px;
  height: 70px;
  border-radius: var(--copio-radius-sm);
  overflow: hidden;
  background: var(--copio-color-surface-elevated, #1c2736);
  border: 2px solid var(--copio-color-border);
  cursor: pointer;
  transition: all var(--copio-transition-fast);
  display: flex;
  align-items: center;
  justify-content: center;
}

.copio-filmstrip-item.is-active .copio-thumb-container {
  border-color: var(--copio-color-primary);
  box-shadow: 0 0 0 2px rgba(56, 189, 248, 0.25);
}

.copio-thumb-num {
  position: absolute;
  bottom: 3px;
  right: 3px;
  min-width: 16px;
  height: 16px;
  padding: 0 4px;
  border-radius: 999px;
  background: rgba(15, 23, 42, 0.85);
  color: #f8fafc;
  font-size: 10px;
  font-weight: 700;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.copio-thumb-reorder {
  display: flex;
  align-items: center;
  gap: 4px;
}

.copio-reorder-btn {
  appearance: none;
  border: 1px solid var(--copio-color-border);
  background: var(--copio-color-surface-elevated);
  color: var(--copio-color-text-muted);
  border-radius: 4px;
  font-size: 9px;
  padding: 2px 5px;
  cursor: pointer;
}

.copio-reorder-btn:disabled {
  opacity: 0.35;
  cursor: not-allowed;
}

.copio-thumb-img {
  max-width: 100%;
  max-height: 100%;
  width: auto;
  height: auto;
  object-fit: contain;
}

/* Edit Action Toolbar & Primary Completion Dock */
.copio-toolbar,
.copio-controls-dock {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 10px 12px calc(10px + env(safe-area-inset-bottom, 0px)) 12px;
  background: var(--copio-color-surface);
  border-top: 1px solid var(--copio-color-border);
  min-height: 56px;
  flex-shrink: 0;
  z-index: 6;
}

.copio-filter-bar {
  display: flex;
  gap: 4px;
  width: 100%;
}

.copio-filter-pill {
  position: relative;
  flex: 1 1 0;
  appearance: none;
  border: 1px solid var(--copio-color-border);
  background: var(--copio-color-surface-elevated);
  color: var(--copio-color-text-muted);
  font-family: inherit;
  font-size: 11px;
  font-weight: 600;
  padding: 5px 6px;
  border-radius: var(--copio-radius-sm, 6px);
  cursor: pointer;
}

.copio-filter-pill[aria-pressed="true"],
.copio-tool-btn[aria-pressed="true"] {
  background: rgba(56, 189, 248, 0.16);
  color: var(--copio-color-primary);
  border-color: var(--copio-color-primary);
}

.copio-edit-toolbar,
.copio-toolbar-tools {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px;
  width: 100%;
}

.copio-toolbar-tools .copio-tool-btn {
  flex: 1 1 0;
  min-width: 0;
}

.copio-toolbar-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  flex-shrink: 0;
}

.copio-toolbar-actions .copio-btn-primary {
  width: 100%;
}

.copio-tool-btn {
  position: relative;
  appearance: none;
  border: 1px solid var(--copio-color-border);
  background: var(--copio-color-surface-elevated);
  color: var(--copio-color-text);
  font-family: inherit;
  font-size: 11px;
  font-weight: 600;
  min-height: var(--copio-touch-target-min);
  min-width: var(--copio-touch-target-min);
  padding: 4px 6px;
  border-radius: var(--copio-radius-md);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 3px;
  cursor: pointer;
  transition: all var(--copio-transition-fast);
}

.copio-tool-btn:hover:not(:disabled) {
  border-color: var(--copio-color-border-strong);
  background: rgba(255, 255, 255, 0.06);
}

.copio-tool-btn.danger {
  color: #fca5a5;
}

.copio-tool-btn.danger:hover:not(:disabled) {
  background: rgba(239, 68, 68, 0.16);
  border-color: rgba(239, 68, 68, 0.45);
}

.copio-tool-btn--locked {
  opacity: 0.82;
  border-style: dashed;
}

.copio-tool-btn--locked:hover:not(:disabled) {
  opacity: 1;
  border-color: var(--copio-color-primary);
}

.copio-commercial-badge {
  position: absolute;
  top: 2px;
  right: 2px;
  z-index: 1;
  font-size: 8px;
  font-weight: 800;
  letter-spacing: 0.04em;
  line-height: 1;
  padding: 2px 4px;
  border-radius: 4px;
  background: var(--copio-color-primary);
  color: var(--copio-color-primary-contrast);
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.35);
  pointer-events: none;
}

.copio-toast-commercial {
  border: 1px solid rgba(56, 189, 248, 0.35);
}

.copio-toast-commercial-text {
  font-size: 12px;
  line-height: 1.35;
}

.copio-toast-commercial-actions {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}

.copio-btn-toast-upgrade {
  color: var(--copio-color-primary, #38bdf8);
  font-size: 12px;
  font-weight: 600;
  text-decoration: none;
  white-space: nowrap;
}

.copio-btn-toast-upgrade:hover {
  text-decoration: underline;
}

.copio-btn-toast-dismiss {
  appearance: none;
  border: none;
  background: transparent;
  color: #94a3b8;
  font-size: 14px;
  line-height: 1;
  cursor: pointer;
  padding: 2px 4px;
}

.copio-btn-toast-dismiss:hover {
  color: #f8fafc;
}

.copio-toast-region {
  position: absolute;
  bottom: 124px;
  left: 12px;
  right: 12px;
  z-index: 30;
  display: flex;
  flex-direction: column;
  gap: 8px;
  pointer-events: none;
}

.copio-toast {
  pointer-events: auto;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 8px 12px;
  border-radius: var(--copio-radius-md);
  background: #0f172a;
  color: #f8fafc;
  border: 1px solid var(--copio-color-primary);
  box-shadow: var(--copio-shadow-elevated);
  font-size: 12px;
  font-weight: 500;
  position: relative;
  overflow: hidden;
  transition: opacity 200ms ease-out;
}

.copio-toast-warning {
  border-color: #f59e0b;
  background: #1c1917;
  color: #fef3c7;
}

.copio-toast-info {
  border-color: var(--copio-color-primary);
  background: #0f172a;
  color: #f8fafc;
}

.copio-toast-fade-out {
  opacity: 0;
}

.copio-toast-progress {
  position: absolute;
  bottom: 0;
  left: 0;
  height: 3px;
  background: var(--copio-color-primary);
  transition: width 100ms linear;
}

.copio-toast-undo-btn,
.copio-btn-toast-undo {
  appearance: none;
  border: 1px solid rgba(56, 189, 248, 0.45);
  background: rgba(56, 189, 248, 0.16);
  color: #38bdf8;
  font-family: inherit;
  font-size: 12px;
  font-weight: 700;
  min-height: var(--copio-touch-target-min);
  min-width: var(--copio-touch-target-min);
  padding: 0 12px;
  border-radius: var(--copio-radius-sm);
  cursor: pointer;
  flex-shrink: 0;
}

.copio-ocr-content {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.copio-ocr-text {
  margin: 0;
  padding: 10px;
  max-height: 180px;
  overflow: auto;
  background: var(--copio-color-bg);
  color: var(--copio-color-text);
  border: 1px solid var(--copio-color-border);
  border-radius: var(--copio-radius-sm);
  font-family: var(--copio-font-mono);
  font-size: 11px;
  line-height: 1.5;
  white-space: pre-wrap;
}

.copio-ocr-meta {
  font-size: 11px;
  color: var(--copio-color-text-muted);
}

/* Slide-up OCR Extraction Sheet */
.copio-ocr-sheet {
  position: absolute;
  inset: auto 0 0 0;
  max-height: 78%;
  background: var(--copio-color-surface);
  border-top: 1px solid var(--copio-color-primary);
  border-radius: 16px 16px 0 0;
  box-shadow: 0 -16px 40px rgba(0, 0, 0, 0.65);
  z-index: 25;
  display: flex;
  flex-direction: column;
  padding: 14px;
  gap: 10px;
}

.copio-ocr-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.copio-ocr-textarea {
  width: 100%;
  min-height: 130px;
  flex: 1;
  resize: none;
  background: var(--copio-color-bg);
  color: var(--copio-color-text);
  border: 1px solid var(--copio-color-border);
  border-radius: var(--copio-radius-sm);
  padding: 10px;
  font-family: var(--copio-font-mono);
  font-size: 11px;
  line-height: 1.5;
}

/* Container-Scoped Toast Stack */
.sl-toast-stack,
.copio-toast-stack-scoped {
  position: absolute !important;
  top: auto !important;
  bottom: 0 !important;
  left: 0 !important;
  right: 0 !important;
  width: 100% !important;
  max-width: 100% !important;
  padding: var(--copio-spacing-md) !important;
  box-sizing: border-box !important;
  z-index: 1000 !important;
  pointer-events: none;
}

.sl-toast-stack sl-alert,
.copio-toast-stack-scoped sl-alert {
  pointer-events: auto;
  margin-top: var(--copio-spacing-sm);
}

/* ==========================================================================
   4. @container BREAKPOINTS (Strictly Container Queries)
   ========================================================================== */

@container copio-scanner (max-width: 400px) {
  .copio-header {
    padding: 6px 10px;
    min-height: 52px;
  }
  .copio-header-left {
    flex-direction: column;
    align-items: flex-start;
    gap: 2px;
  }
  .copio-mode-badge {
    font-size: 10px;
    padding: 2px 6px;
  }
  .copio-subtitle {
    display: none;
  }
  .copio-stage-canvas,
  .copio-canvas-viewport {
    min-height: 0;
    padding: 12px;
  }
  .copio-canvas-viewport.is-cropping {
    padding: calc(var(--copio-crop-handle-hit, 48px) / 2);
  }
  .copio-canvas-viewport.has-card-switcher {
    padding-top: 66px;
  }
  .copio-canvas-viewport.is-cropping.has-card-switcher {
    padding-top: calc(64px + var(--copio-crop-handle-hit, 48px) / 2);
  }
  .copio-filmstrip,
  .copio-filmstrip-bar {
    gap: 6px;
    padding: 6px 8px;
    min-height: 64px;
  }
  .copio-toolbar,
  .copio-controls-dock {
    gap: 6px;
    padding: 8px 10px calc(8px + env(safe-area-inset-bottom, 0px)) 10px;
  }
  .copio-tool-btn {
    font-size: 10px;
    padding: 3px 4px;
  }
  .copio-btn {
    padding: 0 8px;
    font-size: 12px;
  }
  .copio-watermark-link {
    font-size: 10px;
  }
}

@container copio-scanner (min-width: 401px) and (max-width: 767px) {
  .copio-header {
    padding: var(--copio-spacing-sm) var(--copio-spacing-md);
  }
  .copio-tool-btn {
    flex-direction: row;
    font-size: 12px;
    gap: 6px;
  }
}

@container copio-scanner (min-width: 768px) {
  .copio-header {
    padding: var(--copio-spacing-md) var(--copio-spacing-lg);
  }
  .copio-workbench-main {
    flex-direction: row;
  }
  .copio-filmstrip,
  .copio-filmstrip-bar {
    order: -1;
    flex-direction: column;
    width: 168px;
    height: 100%;
    border-top: none;
    border-right: 1px solid var(--copio-color-border);
    overflow-y: auto;
    overflow-x: hidden;
    padding: 12px;
  }
  .copio-filmstrip-scroll {
    flex-direction: column;
    width: 100%;
  }
  .copio-thumb-container {
    width: 112px;
    height: 140px;
  }
  .copio-toolbar,
  .copio-controls-dock {
    flex-direction: row;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
  }
  .copio-filter-bar {
    width: auto;
    flex: 0 0 auto;
  }
  .copio-filter-pill {
    flex: 0 0 auto;
    padding: 6px 10px;
    min-height: 36px;
  }
  .copio-toolbar-tools {
    width: auto;
    flex: 1 1 auto;
    flex-wrap: nowrap;
    gap: 6px;
    min-width: 0;
  }
  .copio-toolbar-tools .copio-tool-btn {
    flex: 1 1 56px;
    min-width: var(--copio-touch-target-min);
  }
  .copio-toolbar-actions {
    width: auto;
    flex: 0 0 auto;
    min-width: 160px;
  }
}

/* Mobile Handoff Sender Mode (CPO-094) */
.copio-handoff-pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px 10px;
  background: rgba(2, 132, 199, 0.16);
  border: 1px solid rgba(56, 189, 248, 0.35);
  border-radius: var(--copio-radius-pill);
  font-size: 11px;
  font-weight: 600;
  color: var(--copio-color-text);
  backdrop-filter: blur(8px);
}
.copio-handoff-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--copio-color-warning);
  display: inline-block;
  flex-shrink: 0;
}
.copio-handoff-dot.connected {
  background: var(--copio-color-success);
  box-shadow: 0 0 8px rgba(34, 197, 94, 0.6);
}
.copio-handoff-dot.connecting,
.copio-handoff-dot.reconnecting {
  background: var(--copio-color-warning);
  animation: copio-pulse 1.4s ease-in-out infinite;
}
.copio-handoff-dot.disconnected,
.copio-handoff-dot.error {
  background: var(--copio-color-danger);
}
.copio-handoff-retry-btn {
  appearance: none;
  border: none;
  background: var(--copio-color-surface-elevated);
  color: var(--copio-color-text);
  font-size: 10px;
  font-weight: 600;
  padding: 2px 6px;
  border-radius: var(--copio-radius-sm);
  cursor: pointer;
}
.copio-handoff-progress-view,
.copio-handoff-confirm {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: var(--copio-spacing-xl);
}
.copio-handoff-progress-view {
  z-index: 50;
  background: var(--copio-color-surface-overlay, rgba(15, 22, 32, 0.92));
  backdrop-filter: blur(12px);
}
.copio-handoff-confirm {
  z-index: 60;
  background: var(--copio-color-bg);
}
.copio-handoff-progress-card,
.copio-handoff-confirm-card {
  width: 100%;
  max-width: 340px;
  background: var(--copio-color-surface);
  border: 1px solid var(--copio-color-border-strong);
  border-radius: var(--copio-radius-lg);
  padding: var(--copio-spacing-xl);
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  gap: var(--copio-spacing-md);
  box-shadow: var(--copio-shadow-elevated);
}
.copio-handoff-spinner {
  width: 32px;
  height: 32px;
  border: 3px solid rgba(148, 163, 184, 0.2);
  border-top-color: var(--copio-color-primary);
  border-radius: 50%;
  animation: copio-spin 0.8s linear infinite;
}
.copio-handoff-progress-title,
.copio-handoff-confirm-title {
  font-size: 16px;
  font-weight: 700;
  color: var(--copio-color-text);
  margin: 0;
}
.copio-handoff-progress-track {
  width: 100%;
  height: 8px;
  background: var(--copio-color-surface-elevated);
  border-radius: var(--copio-radius-pill);
  overflow: hidden;
  border: 1px solid var(--copio-color-border);
}
.copio-handoff-progress-bar {
  height: 100%;
  background: linear-gradient(90deg, var(--copio-color-primary), #0284c7);
  border-radius: var(--copio-radius-pill);
  transition: width var(--copio-transition-fast);
}
.copio-handoff-progress-desc,
.copio-handoff-confirm-subtitle {
  font-size: 12px;
  color: var(--copio-color-text-muted);
  margin: 0;
}
.copio-handoff-confirm-icon {
  width: 56px;
  height: 56px;
  border-radius: 50%;
  background: rgba(34, 197, 94, 0.15);
  color: var(--copio-color-success);
  border: 1px solid rgba(34, 197, 94, 0.35);
  display: flex;
  align-items: center;
  justify-content: center;
}
.copio-handoff-confirm-badge {
  display: inline-flex;
  align-items: center;
  padding: 4px 12px;
  background: var(--copio-color-surface-elevated);
  border: 1px solid var(--copio-color-border);
  border-radius: var(--copio-radius-pill);
  font-size: 12px;
  font-weight: 600;
  color: var(--copio-color-primary);
}
.copio-handoff-confirm-actions {
  width: 100%;
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-top: 8px;
}

/* Powered by Copio Watermark (CPO-055) */
.copio-watermark {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  width: 100%;
  padding: 3px 8px calc(3px + env(safe-area-inset-bottom, 0px)) 8px;
  background: var(--copio-color-surface);
  border-top: 1px solid var(--copio-color-border);
  z-index: 4;
  box-sizing: border-box;
}

.copio-watermark-link {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  color: var(--copio-color-text-muted);
  font-size: 11px;
  font-weight: 500;
  line-height: 1.3;
  text-decoration: none;
  white-space: nowrap;
  padding: 1px 6px;
  border-radius: var(--copio-radius-sm);
  transition: color var(--copio-transition-fast), background var(--copio-transition-fast);
}

.copio-watermark-link strong {
  font-weight: 700;
  color: var(--copio-color-text);
}

.copio-watermark-link:hover,
.copio-watermark-link:focus-visible {
  color: var(--copio-color-primary);
  background: var(--copio-color-surface-elevated);
  outline: none;
}

.copio-watermark-link:hover strong,
.copio-watermark-link:focus-visible strong {
  color: var(--copio-color-primary);
}

.copio-watermark-link:focus-visible {
  box-shadow: var(--copio-focus-ring);
}

.copio-watermark-icon {
  flex-shrink: 0;
  color: var(--copio-color-primary);
}
`;

let cachedScannerSheet = null;

/**
 * Returns a cached constructable CSSStyleSheet instance for <copio-scanner>.
 * Returns null if constructable stylesheets are not supported.
 * @returns {CSSStyleSheet|null}
 */
export function getScannerStyleSheet() {
  if (cachedScannerSheet) {
    return cachedScannerSheet;
  }
  if (
    typeof CSSStyleSheet !== 'undefined' &&
    typeof Document !== 'undefined' &&
    'adoptedStyleSheets' in Document.prototype &&
    'replaceSync' in CSSStyleSheet.prototype
  ) {
    try {
      cachedScannerSheet = new CSSStyleSheet();
      cachedScannerSheet.replaceSync(scannerCss);
      return cachedScannerSheet;
    } catch {
      return null;
    }
  }
  return null;
}

/**
 * Adopts the encapsulated <copio-scanner> stylesheet into a ShadowRoot.
 * Uses adoptedStyleSheets when supported, falling back to a scoped <style> element.
 * 
 * @param {ShadowRoot} shadowRoot
 * @returns {void}
 */
export function adoptScannerStyles(shadowRoot) {
  if (!shadowRoot) return;

  const sheet = getScannerStyleSheet();
  if (sheet && 'adoptedStyleSheets' in shadowRoot) {
    const current = shadowRoot.adoptedStyleSheets || [];
    if (!current.includes(sheet)) {
      shadowRoot.adoptedStyleSheets = [...current, sheet];
    }
  } else {
    // Fallback: inject scoped <style> element if not already present
    if (!shadowRoot.querySelector('style[data-copio-encapsulated-styles]')) {
      const styleEl = document.createElement('style');
      styleEl.setAttribute('data-copio-encapsulated-styles', '');
      styleEl.textContent = scannerCss;
      shadowRoot.appendChild(styleEl);
    }
  }
}
