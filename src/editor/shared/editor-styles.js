// Standalone editor stylesheet, extracted verbatim. Hosts choose composition.
export const editorStyles = `
        .paint-editor { container-type: inline-size; min-width: 0; border: 1px solid var(--divider-color, #888); border-radius: 10px; }
        .paint-editor-summary { display: grid; grid-template-columns: 12px 60px minmax(0, 1fr); gap: 2px 8px;
          align-items: center; color: var(--primary-text-color, #111); padding: 10px; cursor: pointer; list-style: none; }
        .paint-editor-summary::-webkit-details-marker { display: none; }
        .paint-editor-summary::before { content: '▸'; grid-row: 1 / 3; }
        .paint-editor[open] > .paint-editor-summary::before { content: '▾'; }
        .paint-editor-summary:focus-visible { outline: 2px solid var(--primary-color, #03a9f4); outline-offset: 2px; border-radius: 8px; }
        .paint-editor-swatch { grid-row: 1 / 3; width: 58px; height: 30px; border: 1px solid var(--divider-color, #888); border-radius: 6px; }
        .paint-editor-heading { font-weight: 600; }
        .paint-editor-description { grid-column: 3; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
          color: var(--secondary-text-color, #666); font-size: 0.82rem; }
        .paint-editor-body { display: grid; gap: 12px; padding: 0 10px 10px; min-width: 0; }
        .paint-editor-properties { display: grid; gap: 12px; min-width: 0; }
        .needle-extent[hidden], .paint-editor-properties[hidden] { display: none; }
        .paint-preset-row { display: grid; grid-template-columns: minmax(92px, 0.7fr) minmax(0, 1.3fr); gap: 8px; align-items: center; min-width: 0; }
        .paint-preset-row[hidden] { display: none; }
        .paint-preset-control { display: flex; flex-wrap: wrap; gap: 6px; align-items: flex-start; align-self: start; min-width: 0; }
        .paint-preset-control select { flex: 1 1 150px; min-width: 0; }
        .paint-preset-control > button[hidden] { position: absolute; visibility: hidden; }
        .paint-editor-actions { display: flex; justify-content: flex-end; }
        .paint-property-row, .paint-palette-field { display: grid; gap: 6px; min-width: 0; }
        .paint-property-heading { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 4px 8px; min-width: 0; }
        .paint-property-meta { color: var(--secondary-text-color, #666); font-size: 0.75rem; }
        .paint-property-meta.is-overridden { color: var(--accent-color, var(--primary-color, #03a9f4)); }
        .paint-clear-override { min-height: 28px; padding: 3px 8px; font-size: 0.78rem; }
        .paint-preset-feedback, .paint-registry-status { color: var(--secondary-text-color, #666); font-size: 0.82rem; overflow-wrap: anywhere; }
        .paint-preset-feedback { color: var(--warning-color, #9a6700); }
        .preset-master-section { gap: 10px; }
        .preset-master-title { font-weight: 700; color: var(--primary-text-color, #111); }
        .decorative-effects-section { gap: 10px; }
        .decorative-effects-section .section-note[data-tone="warning"] { color: var(--warning-color, #9a6700); }
        .decorative-effects-context { font-weight: 600; }
        .decorative-effects-dashboard-actions { display: flex; justify-content: flex-end; }
        .decorative-effects-dashboard-actions button { min-height: 32px; padding: 4px 10px; font-size: 0.82rem; }
        .paint-presets-disclosure { display: grid; gap: 10px; }
        .paint-presets-disclosure > summary { cursor: pointer; font-weight: 600; }
        .paint-preset-manager { display: grid; gap: 10px; min-width: 0; }
        .paint-preset-create { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 8px; align-items: center; }
        .paint-preset-list { display: grid; gap: 4px; max-height: 220px; overflow: auto; min-width: 0; }
        .paint-preset-choice { display: grid; grid-template-columns: 44px minmax(0, 1fr); gap: 8px; align-items: center;
          width: 100%; padding: 6px 8px; text-align: left; border: 1px solid transparent; border-radius: 8px;
          color: var(--primary-text-color, #111); background: transparent; cursor: pointer; }
        .paint-preset-choice.is-selected { border-color: var(--primary-color, #03a9f4); background: color-mix(in srgb, var(--primary-color, #03a9f4) 8%, transparent); }
        .paint-preset-swatch { width: 42px; height: 24px; border: 1px solid var(--divider-color, #888); border-radius: 5px; }
        .paint-preset-choice-copy { display: grid; gap: 2px; min-width: 0; }
        .paint-preset-choice-name { font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
        .paint-preset-choice-description { color: var(--secondary-text-color, #666); font-size: 0.78rem; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
        .paint-preset-actions { display: flex; justify-content: flex-end; gap: 8px; }
        .paint-preset-editor-heading { font-size: 0.88rem; color: var(--secondary-text-color, #666); }
        .paint-preset-library-message { color: var(--warning-color, #9a6700); font-size: 0.82rem; }
        .visually-hidden { position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px; overflow: hidden; clip: rect(0, 0, 0, 0); white-space: nowrap; border: 0; }
        .paint-editor-grid { display: grid; gap: 12px; align-items: end;
          grid-template-columns: repeat(auto-fit, minmax(min(160px, 100%), 1fr)); min-width: 0; }
        .target-directional-controls .section-note { overflow-wrap: anywhere; }
        .paint-editor .field-grid { grid-template-columns: minmax(0, 1fr); }
        .paint-color-opacity { grid-column: 1 / -1; display: flex; flex-wrap: wrap; align-items: end; gap: 12px; min-width: 0; }
        .paint-color-opacity > :first-child { flex: 3 1 170px; }
        .paint-color-opacity > :last-child { flex: 1 1 100px; }
        .paint-opacity-control { display: flex; align-items: center; gap: 4px; min-width: 0; }
        .paint-opacity-control input { flex: 1 1 0; min-width: 0; }
        .paint-editor .segment-draft { min-width: 0; }
        .paint-editor .list { grid-template-columns: minmax(0, 1fr); }
        .list-row:is(.segment-row, .gradient-stop-row), .palette-row-actions, .color-controls {
          display: flex; flex-wrap: wrap; gap: 6px; align-items: center; min-width: 0;
        }
        .list-row:is(.segment-row, .gradient-stop-row) > input {
          flex: 1 1 76px; min-width: min(100%, 60px); max-width: 80px;
        }
        .list-row.segment-row > input { flex-basis: 60px; }
        .palette-row-actions { flex: 1 1 150px; max-width: 280px; }
        .palette-color-controls { flex: 1 1 98px; }
        .color-controls input[type="color"] {
          flex: 1 1 0; min-width: min(100%, 32px);
          color: var(--palette-color, var(--primary-text-color, #111));
        }
        .color-controls input[type="text"] {
          flex: 2 1 0; min-width: min(100%, 60px);
          padding-inline: 6px;
        }
        .palette-color-controls input[type="color"] { max-width: 90px; }
        .palette-color-controls input[type="text"] { flex-grow: 1; max-width: 144px; }
        .palette-row-actions > button { flex: 0 0 auto; min-width: 36px; padding-inline: 6px; }
        @container (max-width: 360px) {
          .paint-preset-row { grid-template-columns: minmax(0, 1fr); }
          .paint-property-heading { align-items: flex-start; }
          .paint-editor .segment-undefined-row { flex-wrap: wrap; }
          .paint-editor .segment-undefined-label { flex: 1 1 80px; }
        }
        @container (max-width: 150px) {
          .paint-editor-summary { grid-template-columns: 12px 38px minmax(0, 1fr); column-gap: 6px; }
          .paint-editor-swatch { width: 36px; }
          .paint-editor-heading { overflow-wrap: anywhere; }
          .segment-undefined-action { overflow-wrap: anywhere; }
        }
	        :host {
	          /* Changing form content must not become the browser's scroll anchor. */
	          overflow-anchor: none;
	          display: block;
	        }
	        .editor {
	          display: grid;
	          gap: 18px;
	          padding: 10px 0 14px;
	        }
	        .section {
	          display: grid;
	          gap: 14px;
	          padding: 14px;
	          background: color-mix(in srgb, var(--card-background-color, #fff) 88%, transparent);
	          border: 1px solid color-mix(in srgb, var(--divider-color, #888) 35%, transparent);
	          border-radius: 14px;
	          box-shadow: 0 1px 0 color-mix(in srgb, var(--divider-color, #888) 20%, transparent);
	        }
	        .section-head {
	          display: grid;
	          gap: 4px;
	        }
	        .section h3 {
	          margin: 0;
	          font-size: 1rem;
	          font-weight: 700;
	          letter-spacing: 0.01em;
	          color: var(--primary-text-color, #111);
	        }
	        .section-note {
	          font-size: 0.82rem;
	          color: var(--secondary-text-color, #666);
	        }
	        .field-grid {
	          display: grid;
	          gap: 12px;
	        }
	        .editor-grid,
	        .field-row {
	          display: grid;
	          gap: 8px;
	          min-width: 0;
	        }
	        .inline-row {
	          display: grid;
	          gap: 12px;
	          grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));
	          align-items: end;
	        }
	        label {
	          font-size: 0.9rem;
	          font-weight: 500;
	          color: var(--primary-text-color, #111);
	          min-width: 0;
	        }
	        input,
	        select,
	        button {
	          font: inherit;
        }
        input[type="text"],
        input[type="number"],
	        input[type="color"],
	        select {
	          width: 100%;
	          box-sizing: border-box;
	          min-height: 42px;
	          padding: 8px 10px;
	          color: var(--primary-text-color, #111);
	          background: color-mix(in srgb, var(--secondary-background-color, var(--card-background-color, #fff)) 82%, transparent);
	          border: 1px solid color-mix(in srgb, var(--divider-color, #888) 38%, transparent);
	          border-radius: 10px;
	        }
	        input[type="color"] {
	          padding: 4px;
	          cursor: pointer;
	        }
	        input[type="text"]:focus,
	        input[type="number"]:focus,
	        input[type="color"]:focus,
	        select:focus {
	          outline: 2px solid color-mix(in srgb, var(--accent-color, var(--primary-color, #03a9f4)) 55%, transparent);
	          outline-offset: 1px;
	        }
	        input[type="checkbox"] {
	          width: 18px;
	          height: 18px;
	        }
	        .toggle {
	          display: flex;
	          gap: 8px;
	          align-items: center;
	          flex-wrap: wrap;
	        }
	        .list {
	          display: grid;
	          gap: 10px;
	          min-width: 0;
	        }
	        .list-row {
	          display: grid;
	          gap: 10px;
	          grid-template-columns: minmax(0, 1fr) auto;
	          align-items: end;
	          min-width: 0;
	        }
        .generic-marker-list {
          gap: 8px;
        }
        .generic-marker-item {
          min-width: 0;
          overflow: hidden;
          border: 1px solid color-mix(in srgb, var(--divider-color, #888) 32%, transparent);
          border-radius: 10px;
          background: color-mix(in srgb, var(--card-background-color, #fff) 82%, transparent);
        }
        .generic-marker-item[data-expanded="true"] {
          border-color: color-mix(in srgb, var(--accent-color, var(--primary-color, #03a9f4)) 38%, var(--divider-color, #888));
        }
        .generic-marker-header {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: 8px;
          min-width: 0;
          padding: 6px 8px;
        }
        .generic-marker-toggle {
          display: grid;
          grid-template-columns: minmax(0, auto) minmax(0, 1fr);
          align-items: center;
          gap: 4px 10px;
          flex: 1 1 12rem;
          min-width: 0;
          min-height: 40px;
          padding: 4px 6px;
          border: 0;
          background: transparent;
          text-align: left;
        }
        .generic-marker-toggle:hover,
        .generic-marker-toggle:focus {
          background: color-mix(in srgb, var(--secondary-background-color, var(--card-background-color, #fff)) 72%, transparent);
        }
        .generic-marker-title {
          font-weight: 700;
          overflow-wrap: anywhere;
        }
        .generic-marker-summary {
          min-width: 0;
          overflow: hidden;
          color: var(--secondary-text-color, #666);
          text-overflow: ellipsis;
          white-space: nowrap;
        }
        .generic-marker-actions {
          display: flex;
          flex: 0 0 auto;
          flex-wrap: wrap;
          max-width: 100%;
          gap: 4px;
          align-items: center;
        }
        .generic-marker-actions button {
          min-width: 38px;
          min-height: 38px;
          padding: 6px;
        }
        .generic-marker-body {
          grid-template-columns: minmax(0, 1fr);
          gap: 12px;
          padding: 12px;
          border-top: 1px solid color-mix(in srgb, var(--divider-color, #888) 25%, transparent);
          background: color-mix(in srgb, var(--secondary-background-color, var(--card-background-color, #fff)) 78%, transparent);
        }
        .generic-marker-pair,
        .generic-marker-options {
          grid-template-columns: repeat(auto-fit, minmax(min(150px, 100%), 1fr));
          align-items: end;
        }
        .generic-marker-precision {
          max-width: 220px;
        }
	        .gradient-stop-list {
	          display: grid;
	          gap: 10px;
	          min-width: 0;
	        }
	        .gradient-stop-draft {
	          padding-top: 10px;
	          border-top: 1px dashed color-mix(in srgb, var(--divider-color, #888) 34%, transparent);
	        }
	        .segment-editor-row {
	          display: grid;
	          gap: 6px;
	          min-width: 0;
	        }
	        .segment-undefined-row {
	          display: flex;
	          align-items: center;
	          gap: 10px;
	          min-height: 42px;
	          padding: 6px 10px;
	          border: 1px dashed color-mix(in srgb, var(--divider-color, #888) 55%, transparent);
	          border-radius: 10px;
	          color: var(--secondary-text-color, #666);
	        }
	        .segment-undefined-swatch,
	        .segment-undefined-region {
	          background-color: var(--secondary-background-color, var(--card-background-color, #fff));
	          background-image: conic-gradient(color-mix(in srgb, var(--primary-text-color, #111) 20%, transparent) 25%, transparent 0 50%, color-mix(in srgb, var(--primary-text-color, #111) 20%, transparent) 0 75%, transparent 0);
	          background-size: 12px 12px;
	        }
	        .segment-undefined-swatch {
	          flex: 0 0 30px;
	          width: 30px;
	          height: 22px;
	          border: 1px solid color-mix(in srgb, var(--divider-color, #888) 45%, transparent);
	          border-radius: 5px;
	        }
	        .segment-undefined-label {
	          display: flex;
	          align-items: baseline;
	          flex-wrap: wrap;
	          gap: 4px 10px;
	          min-width: 0;
	          font-size: 0.85rem;
	        }
	        .segment-undefined-label small {
	          color: var(--secondary-text-color, #666);
	        }
	        .segment-undefined-action {
	          flex: 0 0 auto;
	          margin-left: auto;
	          max-width: 100%;
	          min-height: 32px;
	          padding: 4px 8px;
	          font-size: 0.82rem;
	        }
	        .segment-draft {
	          display: grid;
	          gap: 6px;
	          padding-top: 10px;
	          border-top: 1px dashed color-mix(in srgb, var(--divider-color, #888) 34%, transparent);
	        }
	        .segment-draft-heading {
	          color: var(--secondary-text-color, #666);
	          font-size: 0.8rem;
	          font-weight: 600;
	        }
	        .gradient-preview {
	          display: grid;
	          gap: 8px;
	          min-width: 0;
	        }
	        .gradient-preview-track {
	          position: relative;
	          width: 100%;
	          min-height: 28px;
	          min-width: 0;
	          border-radius: 999px;
	          border: 1px solid color-mix(in srgb, var(--divider-color, #888) 28%, transparent);
	          background: linear-gradient(to right, #4CAF50 0%, #FF9800 50%, #F44336 100%);
	          box-shadow: inset 0 1px 0 color-mix(in srgb, var(--card-background-color, #fff) 35%, transparent);
	          overflow: hidden;
	        }
	        .segment-preview-track {
	          background: var(--secondary-background-color, var(--card-background-color, #fff));
	        }
	        .segment-preview-interval {
	          position: absolute;
	          top: 0;
	          bottom: 0;
	          box-sizing: border-box;
	        }
	        .segment-invalid-region {
	          outline: 2px solid var(--error-color, #db4437);
	          outline-offset: -2px;
	        }
	        .gradient-preview-stop {
	          position: absolute;
	          top: 3px;
	          bottom: 3px;
	          width: 2px;
	          margin-left: -1px;
	          border-radius: 999px;
	          background: color-mix(in srgb, var(--primary-text-color, #111) 72%, transparent);
	          box-shadow: 0 0 0 1px color-mix(in srgb, var(--card-background-color, #fff) 52%, transparent);
	        }
	        .bar-row-list {
	          display: grid;
	          gap: 10px;
	          min-width: 0;
	        }
	        .bar-shell {
	          min-width: 0;
	        }
	        .bar-shell.is-reordering {
	          opacity: 0.72;
	        }
	        .drag-handle {
	          cursor: grab;
	          touch-action: none;
	          user-select: none;
	        }
	        .drag-handle:active {
	          cursor: grabbing;
	        }
	        .bar-drop-indicator {
	          height: 3px;
	          margin: -2px 0;
	          border-radius: 999px;
	          background: var(--primary-color, #03a9f4);
	        }
	        .bar-reorder-status:not(.is-warning) {
	          position: absolute;
	          width: 1px;
	          height: 1px;
	          padding: 0;
	          margin: -1px;
	          overflow: hidden;
	          clip: rect(0, 0, 0, 0);
	          white-space: nowrap;
	          border: 0;
	        }
	        .bar-reorder-status.is-warning {
	          position: fixed;
	          inset: auto 16px 16px;
	          z-index: 2;
	          max-width: 32rem;
	          margin-inline: auto;
	          padding: 8px 12px;
	          border: 1px solid var(--warning-color, #9a6700);
	          border-radius: 8px;
	          background: var(--card-background-color, var(--primary-background-color, #fff));
	          color: var(--primary-text-color, #212121);
	          box-shadow: 0 2px 6px #0004;
	          pointer-events: none;
	        }
	        .entity-shell {
	          display: grid;
	          gap: 10px;
	          padding: 12px;
	          min-width: 0;
	          background: color-mix(in srgb, var(--secondary-background-color, var(--card-background-color, #fff)) 68%, transparent);
	          border: 1px solid color-mix(in srgb, var(--divider-color, #888) 30%, transparent);
	          border-radius: 14px;
	        }
	        .stack-shell {
	          display: grid;
	          gap: 10px;
	          padding: 12px;
	          background: color-mix(in srgb, var(--secondary-background-color, var(--card-background-color, #fff)) 52%, transparent);
	          border: 1px dashed color-mix(in srgb, var(--divider-color, #888) 42%, transparent);
	          border-radius: 14px;
	        }
	        .entity-main {
	          display: grid;
	          gap: 10px;
	          padding: 10px 12px 12px;
	          min-width: 0;
	          border-radius: 12px;
	          background: color-mix(in srgb, var(--card-background-color, #fff) 90%, transparent);
	          border: 1px solid color-mix(in srgb, var(--divider-color, #888) 22%, transparent);
	        }
	        .entity-header {
	          display: grid;
	          gap: 12px;
	          grid-template-columns: minmax(0, 1fr) auto;
	          align-items: start;
	          padding-bottom: 4px;
	          border-bottom: 1px solid color-mix(in srgb, var(--divider-color, #888) 24%, transparent);
	        }
	        .entity-header-main {
	          display: grid;
	          gap: 4px;
	          min-width: 0;
	          flex: 1 1 auto;
	        }
	        .entity-title {
	          font-size: 0.95rem;
	          font-weight: 700;
	          color: var(--primary-text-color, #111);
	        }
	        .entity-subtitle {
	          font-size: 0.8rem;
	          color: var(--secondary-text-color, #666);
	          min-width: 0;
	          overflow: hidden;
	          text-overflow: ellipsis;
	          white-space: nowrap;
	        }
	        .entity-actions {
	          display: flex;
	          flex-wrap: wrap;
	          justify-content: flex-end;
	          align-items: center;
	          gap: 8px;
	          flex: 0 0 auto;
	          min-width: min(100%, 240px);
	        }
	        .entity-actions button {
	          min-height: 34px;
	          padding: 6px 10px;
	          flex: 0 1 auto;
	        }
	        .entity-fields {
	          display: grid;
	          gap: 10px;
	          min-width: 0;
	        }
	        .entity-icon-field {
	          display: grid;
	          gap: 6px;
	          min-width: 0;
	        }
	        .entity-icon-modes {
	          display: flex;
	          align-items: center;
	          flex-wrap: wrap;
	          gap: 10px 14px;
	        }
	        .entity-icon-mode-option {
	          display: inline-flex;
	          align-items: center;
	          gap: 5px;
	          cursor: pointer;
	          font-size: 0.85rem;
	        }
	        .entity-icon-mode-option input[type="radio"] {
	          width: 16px;
	          height: 16px;
	          margin: 0;
	          accent-color: var(--primary-color, #03a9f4);
	        }
	        .override-toggle {
	          display: inline-flex;
	          align-items: center;
	          gap: 8px;
	          justify-self: start;
	          padding: 8px 10px;
	          border-radius: 10px;
	          border: 1px solid color-mix(in srgb, var(--divider-color, #888) 28%, transparent);
	          background: color-mix(in srgb, var(--card-background-color, #fff) 84%, transparent);
	          color: var(--secondary-text-color, #666);
	          transition: background 120ms ease, border-color 120ms ease, color 120ms ease;
	        }
	        .override-toggle:hover,
	        .override-toggle:focus {
	          background: color-mix(in srgb, var(--secondary-background-color, var(--card-background-color, #fff)) 74%, transparent);
	          border-color: color-mix(in srgb, var(--accent-color, var(--primary-color, #03a9f4)) 28%, var(--divider-color, #888));
	          color: var(--primary-text-color, #111);
	        }
	        .override-toggle[aria-expanded="true"] {
	          color: var(--primary-text-color, #111);
	          border-color: color-mix(in srgb, var(--accent-color, var(--primary-color, #03a9f4)) 40%, transparent);
	          box-shadow: inset 3px 0 0 color-mix(in srgb, var(--accent-color, var(--primary-color, #03a9f4)) 70%, transparent);
	        }
	        /* Nested override padding shares the available width. Leave room
	           for focus outlines and retain the normal insets on wide forms. */
	        .override-panel .paint-editor-body { padding-inline: clamp(4px, 3%, 10px); }
	        .override-panel .override-group-body { padding-inline: clamp(4px, 3%, 12px); }
	        .override-panel {
	          display: grid;
	          gap: 12px;
	          padding: 12px clamp(4px, 3%, 14px);
	          min-width: 0;
	          border-radius: 12px;
	          border: 1px solid color-mix(in srgb, var(--divider-color, #888) 28%, transparent);
	          border-left: 4px solid color-mix(in srgb, var(--accent-color, var(--primary-color, #03a9f4)) 65%, transparent);
	          background: color-mix(in srgb, var(--secondary-background-color, var(--card-background-color, #ffffff)) 82%, transparent);
	        }
	        .override-panel::before {
	          content: "Overrides";
	          font-size: 0.78rem;
	          font-weight: 700;
	          letter-spacing: 0.04em;
	          text-transform: uppercase;
	          color: var(--secondary-text-color, #666);
	        }
	        .override-group {
	          display: grid;
	          gap: 10px;
	          min-width: 0;
	          --override-group-accent: var(--accent-color, var(--primary-color, #03a9f4));
	          border-radius: 12px;
	          border: 1px solid color-mix(in srgb, var(--divider-color, #888) 24%, transparent);
	          background: color-mix(in srgb, var(--card-background-color, #fff) 78%, transparent);
	          overflow: hidden;
	        }
	        .override-group[data-group="scale"] {
	          --override-group-accent: #4f8dff;
	        }
	        .override-group[data-group="target"] {
	          --override-group-accent: #ff9b3d;
	        }
	        .override-group[data-group="baseline"] {
	          --override-group-accent: #5bbd6d;
	        }
	        .override-group[data-group="bar"] {
	          --override-group-accent: #34c6d3;
	        }
	        .override-group[data-group="needle"] {
	          --override-group-accent: #9b6bff;
	        }
	        .override-group[data-group="formatting"] {
	          --override-group-accent: #d46be3;
	        }
	        .override-group[data-group="layout"] {
	          --override-group-accent: #6e90ff;
	        }
	        .override-group[data-group="peak"] {
	          --override-group-accent: #f08b3e;
	        }
	        .override-group[data-group="segments"] {
	          --override-group-accent: #d2a53a;
	        }
	        .override-group[data-group="gradient-stops"] {
	          --override-group-accent: #48b978;
	        }
	        .card-subgroup {
	          margin-top: 2px;
	        }
	        .override-group.is-inactive .override-group-summary,
	        .override-group.is-inactive .section-note {
	          color: var(--secondary-text-color, #666);
	        }
	        .override-group.is-inactive .override-group-body {
	          opacity: 0.92;
	        }
	        .override-group-toggle {
	          display: flex;
	          justify-content: space-between;
	          align-items: flex-start;
	          gap: 12px;
	          width: 100%;
	          text-align: left;
	          border: 0;
	          border-radius: 0;
	          background: transparent;
	          padding: 10px 12px;
	          min-width: 0;
	        }
	        .override-group-toggle:hover,
	        .override-group-toggle:focus {
	          background: color-mix(in srgb, var(--secondary-background-color, var(--card-background-color, #fff)) 72%, transparent);
	        }
	        .override-group[data-expanded="true"] {
	          border-color: color-mix(in srgb, var(--override-group-accent) 34%, transparent);
	          box-shadow: inset 3px 0 0 color-mix(in srgb, var(--override-group-accent) 70%, transparent);
	        }
	        .override-group-title {
	          font-weight: 700;
	          color: var(--primary-text-color, #111);
	          min-width: 0;
	          overflow-wrap: anywhere;
	        }
	        .override-group-summary {
	          font-size: 0.82rem;
	          color: var(--secondary-text-color, #666);
	          text-align: right;
	          min-width: 0;
	          max-width: 42%;
	          white-space: nowrap;
	          overflow: hidden;
	          text-overflow: ellipsis;
	        }
	        .override-group-body {
	          display: grid;
	          gap: 12px;
	          padding: 0 12px 12px;
	          min-width: 0;
	          background: color-mix(in srgb, var(--secondary-background-color, var(--card-background-color, #fff)) 78%, transparent);
	        }
	        button {
	          min-height: 40px;
	          padding: 8px 12px;
	          cursor: pointer;
	          color: var(--primary-text-color, #111);
	          background: color-mix(in srgb, var(--secondary-background-color, var(--card-background-color, #fff)) 78%, transparent);
	          border: 1px solid color-mix(in srgb, var(--divider-color, #888) 30%, transparent);
	          border-radius: 10px;
	        }
	        button:hover,
	        button:focus {
	          background: color-mix(in srgb, var(--secondary-background-color, var(--card-background-color, #fff)) 60%, transparent);
	        }
	        button:disabled {
	          cursor: not-allowed;
	          opacity: 0.58;
	          color: var(--secondary-text-color, #666);
	          background: color-mix(in srgb, var(--secondary-background-color, var(--card-background-color, #fff)) 86%, transparent);
	          border-color: color-mix(in srgb, var(--divider-color, #888) 22%, transparent);
	          box-shadow: none;
	        }
	        button:disabled:hover,
	        button:disabled:focus {
	          background: color-mix(in srgb, var(--secondary-background-color, var(--card-background-color, #fff)) 86%, transparent);
	        }
	        .field-row .field-grid {
	          gap: 8px;
	          grid-template-columns: repeat(auto-fit, minmax(120px, 1fr));
	          align-items: end;
	        }
	        .field-row .field-grid > * {
	          min-width: 0;
	        }
	        ha-entity-picker {
	          min-width: 0;
	          width: 100%;
	        }
	        ha-icon-picker {
	          display: block;
	          min-width: 0;
	          width: 100%;
	        }
	        .bar-disclosure-btn {
	          display: flex;
	          align-items: center;
	          gap: 8px;
	          min-height: 36px;
	          padding: 4px 8px;
	          text-align: left;
	          background: transparent;
	          border: 1px solid transparent;
	          border-radius: 8px;
	          min-width: 0;
	          flex: 1 1 auto;
	        }
	        .bar-disclosure-btn:hover,
	        .bar-disclosure-btn:focus {
	          background: color-mix(in srgb, var(--secondary-background-color, var(--card-background-color, #fff)) 72%, transparent);
	          border-color: color-mix(in srgb, var(--divider-color, #888) 28%, transparent);
	        }
	        .bar-disclosure-chevron {
	          flex: 0 0 auto;
	          font-size: 0.9rem;
	          color: var(--secondary-text-color, #666);
	        }
	        .bar-kind-badge,
	        .component-kind-badge {
	          flex: 0 0 auto;
	          font-size: 0.72rem;
	          font-weight: 700;
	          letter-spacing: 0.02em;
	          text-transform: uppercase;
	          padding: 2px 6px;
	          border-radius: 999px;
	          border: 1px solid color-mix(in srgb, var(--divider-color, #888) 32%, transparent);
	          color: var(--secondary-text-color, #555);
	          background: color-mix(in srgb, var(--secondary-background-color, var(--card-background-color, #fff)) 82%, transparent);
	        }
	        .bar-kind-badge.is-stack {
	          color: var(--primary-color, #03a9f4);
	          border-color: color-mix(in srgb, var(--primary-color, #03a9f4) 45%, transparent);
	          background: color-mix(in srgb, var(--primary-color, #03a9f4) 12%, transparent);
	        }
	        .component-kind-badge.is-available {
	          color: var(--accent-color, #ff9800);
	          border-color: color-mix(in srgb, var(--accent-color, #ff9800) 45%, transparent);
	          background: color-mix(in srgb, var(--accent-color, #ff9800) 12%, transparent);
	        }
	        .stack-shell {
	          border-left: 3px solid color-mix(in srgb, var(--primary-color, #03a9f4) 65%, transparent);
	        }
	        .bar-body {
	          display: grid;
	          gap: 12px;
	          min-width: 0;
	        }
	        .add-bar-menu-wrap {
	          position: relative;
	          display: inline-flex;
	          flex-direction: column;
	          align-items: flex-start;
	          gap: 6px;
	        }
	        .add-bar-menu {
	          display: grid;
	          gap: 4px;
	          min-width: 180px;
	          padding: 6px;
	          border-radius: 10px;
	          border: 1px solid color-mix(in srgb, var(--divider-color, #888) 35%, transparent);
	          background: var(--card-background-color, #fff);
	          box-shadow: 0 6px 20px rgba(0, 0, 0, 0.16);
	          z-index: 4;
	        }
	        .add-bar-menu[hidden] {
	          display: none;
	        }
	        .add-bar-menu button {
	          text-align: left;
	          width: 100%;
	          min-height: 36px;
	        }
	        .stack-editor-body {
	          display: grid;
	          gap: 14px;
	          min-width: 0;
	        }
	        .stack-subsection {
	          display: grid;
	          gap: 10px;
	          padding: 10px 12px;
	          border-radius: 10px;
	          border: 1px solid color-mix(in srgb, var(--divider-color, #888) 24%, transparent);
	          background: color-mix(in srgb, var(--secondary-background-color, var(--card-background-color, #fff)) 60%, transparent);
	          min-width: 0;
	        }
	        .stack-subsection-head {
	          display: flex;
	          align-items: center;
	          justify-content: space-between;
	          gap: 8px;
	          flex-wrap: wrap;
	        }
	        .stack-subsection-head h4 {
	          margin: 0;
	          font-size: 0.92rem;
	          font-weight: 700;
	        }
	        .stack-capacity-grid {
	          display: grid;
	          gap: 12px;
	          grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
	          min-width: 0;
	        }
	        .stack-capacity-side {
	          display: grid;
	          gap: 8px;
	          align-content: start;
	          min-width: 0;
	        }
            .stack-actual-only { display: contents; }
            .stack-presentation-fields { display: none; min-width: 0; border: 0; margin: 12px 0 0; padding: 0; }
            .editor:has(.bar-shell[data-bar-kind="stack"]) .stack-presentation-fields { display: block; }
            .stack-presentation-fields legend { padding: 0; margin-bottom: 6px; font-weight: 600; }
            [data-stack-inapplicable][hidden] { display: none; }
	        .stack-component-toolbar {
	          display: flex;
	          gap: 6px;
	          flex-wrap: wrap;
	        }
	        .stack-component-shell {
	          display: grid;
	          gap: 8px;
	          padding: 8px 10px;
	          border-radius: 10px;
	          border: 1px solid color-mix(in srgb, var(--divider-color, #888) 26%, transparent);
	          background: var(--card-background-color, #fff);
	          min-width: 0;
	        }
	        .stack-component-header {
	          display: flex;
	          align-items: center;
	          justify-content: space-between;
	          gap: 8px;
	          flex-wrap: wrap;
	          min-width: 0;
	        }
	        .stack-component-title {
	          font-weight: 600;
	          min-width: 0;
	          overflow: hidden;
	          text-overflow: ellipsis;
	          white-space: nowrap;
	        }
	        .stack-component-body {
	          display: grid;
	          gap: 10px;
	          padding-top: 6px;
	          border-top: 1px solid color-mix(in srgb, var(--divider-color, #888) 20%, transparent);
	          min-width: 0;
	        }
	        .stack-diagnostic {
	          padding: 6px 10px;
	          border-radius: 8px;
	          border-left: 3px solid var(--warning-color, #f59e0b);
	          background: color-mix(in srgb, var(--warning-color, #f59e0b) 10%, transparent);
	          color: var(--primary-text-color, #111);
	        }
	        .stack-diagnostic[data-severity="error"] {
	          border-left-color: var(--error-color, #ef4444);
	          background: color-mix(in srgb, var(--error-color, #ef4444) 10%, transparent);
	        }
	        .stack-applicability-note {
	          font-style: italic;
	        }
	        @media (max-width: 720px) {
	          .section {
	            gap: 12px;
	          }
	          .inline-row {
	            grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
	          }
	          .override-group-toggle {
	            flex-wrap: wrap;
	          }
	          .override-group-summary {
	            max-width: 100%;
	            flex: 1 1 100%;
	            text-align: left;
	          }
	          .entity-actions {
	            min-width: 0;
	            justify-content: flex-start;
	          }
	        }
	        @media (max-width: 480px) {
	          .section {
	            padding: 12px;
	          }
	          .inline-row {
	            grid-template-columns: minmax(0, 1fr);
	          }
	          .entity-shell,
	          .entity-main {
	            padding-left: 10px;
	            padding-right: 10px;
	          }
	          .override-panel { padding-inline: clamp(4px, 3%, 10px); }
	          .entity-header {
	            grid-template-columns: minmax(0, 1fr);
	          }
	          .entity-actions {
	            width: 100%;
	          }
	          .entity-actions button {
	            flex: 1 1 120px;
	          }
	          .list-row {
	            grid-template-columns: minmax(0, 1fr);
	          }
	          .generic-marker-header {
	            flex-wrap: wrap;
	          }
	          .generic-marker-toggle {
	            flex-basis: 100%;
	          }
	          .generic-marker-actions {
	            width: 100%;
	          }
	          .generic-marker-actions button {
	            flex: 1 1 auto;
	          }
	          .generic-marker-pair,
	          .generic-marker-options {
	            grid-template-columns: minmax(0, 1fr);
	          }
	          .list-row > button {
	            width: 100%;
	          }
	        }
	      `;
