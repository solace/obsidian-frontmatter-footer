# Frontmatter Footer

This is an Obsidian plugin that renders selected YAML frontmatter properties at the bottom of your notes (below footnotes) in both **Live Preview** and **Reading View**.

## Features

- Configure a comma-separated list of frontmatter keys (eg. `up, related`) to display at the bottom of notes in the exact order specified.
- Values are rendered through Obsidian's `MarkdownRenderer`, so `[[wikilinks]]`, tags, and inline formatting work natively with hover previews and click navigation.
- Can be styled through CSS snippets.

## Use Case

This was created out of a personal need for specific frontmatter properties to be display at the bottom of a note, and was previously achieved using Dataview inline properties. Allowing specific properties to be displayed visually in the footer makes these properties readable inline while keeping the underlying Markdown standard YAML-compliant.

## Installation

This plugin is not available through the official Obsidian plugin repository, but it can be installed manually. It requires Obsidian 1.15.0 or later.

## Settings

Open **Settings → Frontmatter Footer**, or search for "Footer properties" in the settings search.

- **Footer properties**: a comma-separated list of frontmatter property names to render at the bottom of notes, in the order given. Defaults to `up, related`.
  - Property names match case-insensitively; the footer label uses the casing you type here.
  - Properties that are missing or empty in a note are skipped.
  - List values are joined with commas. Nested values are shown as JSON.

Open notes update as soon as the setting changes.

## Styling with CSS Snippets

Customise the appearance of the footer in `.obsidian/snippets/` using the following selectors:

```css
/* Outer footer container */
.fm-footer {
	width: 100%;
	max-width: var(--file-line-width, 700px);
	margin: 1.5rem auto 2rem auto;
	padding-top: 0.75rem;
	border-top: 1px solid var(--background-modifier-border);
	font-size: 0.9em;
}

/* Individual property row */
.fm-footer-item {
	margin-bottom: 0.25rem;
	line-height: 1.5;
}

/* Property key label */
.fm-footer-label {
	font-weight: 600;
	color: var(--text-normal);
}

/* Property value container */
.fm-footer-value {
	color: var(--text-muted);
}
```

### Optional helper for Minimal theme

In themes like **Minimal** (or when Obsidian's **Editor > Scroll beyond the end of the file** setting is enabled), Obsidian adds a large `padding-bottom` buffer to the end of the note container. Because the footer renders after the main editor container in Live Preview, that buffer can create a large empty gap above the footer.

To pull the footer right up beneath the note content and move the scroll buffer below the footer instead, add this optional CSS snippet:

```css
.markdown-preview-view.is-readable-line-width .markdown-preview-sizer > .fm-footer,
.markdown-source-view.mod-cm6.is-readable-line-width .cm-sizer > .fm-footer {
        width: var(--line-width);
        max-width: var(--max-width);
        margin-inline: var(--content-margin) !important;
}

.markdown-source-view.mod-cm6.is-readable-line-width:not(:has(table)) .cm-sizer > .fm-footer {
        max-width: none;
        width: auto;
}
```
