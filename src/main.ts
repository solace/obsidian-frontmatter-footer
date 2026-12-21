import { Component, MarkdownRenderer, MarkdownView, Plugin, TFile } from 'obsidian';
import { FooterItem, getFooterItems, parsePropertyList } from './format';
import {
	DEFAULT_SETTINGS,
	FrontmatterFooterSettings,
	FrontmatterFooterSettingTab,
} from './settings';

// Direct children only, so embedded notes inside a view are never matched.
const SIZER_SELECTORS = [
	// Live Preview / Source Mode
	':scope > .markdown-source-view.mod-cm6 > .cm-editor > .cm-scroller > .cm-sizer',
	// Reading View
	':scope > .markdown-reading-view > .markdown-preview-view > .markdown-preview-sizer',
];

const FOOTER_SELECTOR = ':scope > .fm-footer';

export default class FrontmatterFooterPlugin extends Plugin {
	settings: FrontmatterFooterSettings = DEFAULT_SETTINGS;

	private refreshTimer: number | null = null;
	private renderTokens = new WeakMap<HTMLElement, number>();
	private renderComponents = new Map<HTMLElement, Component>();
	private containerObservers = new Map<HTMLElement, MutationObserver>();
	private isUnloaded = false;

	async onload() {
		await this.loadSettings();

		// Trigger a refresh when Reading View finishes rendering sections,
		// without injecting directly into arbitrary post-processor elements/embeds.
		this.registerMarkdownPostProcessor((el) => {
			if (el.closest('.fm-footer') || el.closest('.internal-embed')) return;
			this.scheduleRefresh();
		});

		const refresh = () => this.scheduleRefresh();
		this.registerEvent(this.app.metadataCache.on('changed', refresh));
		this.registerEvent(this.app.workspace.on('file-open', refresh));
		this.registerEvent(this.app.workspace.on('active-leaf-change', refresh));
		this.registerEvent(this.app.workspace.on('layout-change', refresh));

		this.addSettingTab(new FrontmatterFooterSettingTab(this.app, this));

		this.app.workspace.onLayoutReady(refresh);
	}

	onunload() {
		this.isUnloaded = true;

		if (this.refreshTimer !== null) {
			window.clearTimeout(this.refreshTimer);
			this.refreshTimer = null;
		}

		// Every footer lives in an observed container, so this reaches pop-out windows too.
		for (const [container, observer] of this.containerObservers) {
			observer.disconnect();
			container.querySelectorAll(FOOTER_SELECTOR).forEach((el) => el.remove());
		}
		this.containerObservers.clear();

		for (const comp of this.renderComponents.values()) {
			comp.unload();
		}
		this.renderComponents.clear();
	}

	scheduleRefresh() {
		if (this.refreshTimer !== null) {
			window.clearTimeout(this.refreshTimer);
		}
		this.refreshTimer = window.setTimeout(() => {
			this.refreshTimer = null;
			this.refreshAllViews();
		}, 50);
	}

	private pruneDisconnectedContainers() {
		for (const [container, observer] of this.containerObservers) {
			if (!container.isConnected) {
				observer.disconnect();
				this.containerObservers.delete(container);
			}
		}
		for (const [container, comp] of this.renderComponents) {
			if (!container.isConnected) {
				comp.unload();
				this.renderComponents.delete(container);
			}
		}
	}

	private ensureObserver(container: HTMLElement) {
		if (this.containerObservers.has(container)) return;

		// Watch only direct children of .cm-sizer / .markdown-preview-sizer so
		// normal typing inside .cm-content does not trigger this observer.
		const observer = new MutationObserver(() => this.scheduleRefresh());
		observer.observe(container, { childList: true, subtree: false });
		this.containerObservers.set(container, observer);
	}

	private withObserverSuppressed(container: HTMLElement, fn: () => void) {
		fn();
		// Observer callbacks run after the current task, so a flag set around fn() would
		// already be cleared by then. Discard the queued records of our own changes instead.
		this.containerObservers.get(container)?.takeRecords();
	}

	refreshAllViews() {
		this.pruneDisconnectedContainers();

		this.app.workspace.iterateAllLeaves((leaf) => {
			if (!(leaf.view instanceof MarkdownView)) return;
			const file = leaf.view.file;
			if (!file) return;

			for (const selector of SIZER_SELECTORS) {
				const sizer = leaf.view.contentEl.querySelector<HTMLElement>(selector);
				if (!sizer) continue;
				this.ensureObserver(sizer);
				void this.renderFooter(sizer, file);
			}
		});
	}

	private getItemsToRender(file: TFile): FooterItem[] {
		const frontmatter = this.app.metadataCache.getFileCache(file)?.frontmatter;
		if (!frontmatter) return [];
		return getFooterItems(frontmatter, parsePropertyList(this.settings.properties));
	}

	private getInsertAnchor(container: HTMLElement): Element | null {
		// Place right below note content and above Obsidian's built-in footer/backlinks
		return (
			container.querySelector(':scope > .embedded-backlinks') ??
			container.querySelector(':scope > .mod-footer')
		);
	}

	private placeFooter(container: HTMLElement, footerEl: HTMLElement) {
		const anchor = this.getInsertAnchor(container);
		this.withObserverSuppressed(container, () => {
			if (anchor) {
				container.insertBefore(footerEl, anchor);
			} else {
				container.appendChild(footerEl);
			}
		});
	}

	private clearFooter(container: HTMLElement) {
		this.renderComponents.get(container)?.unload();
		this.renderComponents.delete(container);
		this.withObserverSuppressed(container, () => {
			container.querySelectorAll(FOOTER_SELECTOR).forEach((el) => el.remove());
		});
	}

	async renderFooter(container: HTMLElement, file: TFile) {
		const token = (this.renderTokens.get(container) ?? 0) + 1;
		this.renderTokens.set(container, token);

		const items = this.getItemsToRender(file);
		if (items.length === 0) {
			this.clearFooter(container);
			return;
		}

		const signature = JSON.stringify({ path: file.path, items });
		const existing = container.querySelector<HTMLElement>(FOOTER_SELECTOR);
		if (existing?.dataset.fmSig === signature) {
			if (existing.nextElementSibling !== this.getInsertAnchor(container)) {
				this.placeFooter(container, existing);
			}
			return;
		}

		const renderComp = new Component();
		renderComp.load();

		const footerEl = createDiv({ cls: 'fm-footer' });
		footerEl.dataset.fmSig = signature;

		try {
			for (const item of items) {
				const itemEl = footerEl.createDiv({ cls: 'fm-footer-item' });
				itemEl.createSpan({ cls: 'fm-footer-label', text: `${item.label}: ` });
				const valueEl = itemEl.createSpan({ cls: 'fm-footer-value' });

				await MarkdownRenderer.render(this.app, item.value, valueEl, file.path, renderComp);

				// A newer render started, the view closed, or the plugin unloaded while we were awaiting.
				const isStale = this.renderTokens.get(container) !== token || !container.isConnected;
				if (isStale || this.isUnloaded) {
					renderComp.unload();
					return;
				}

				unwrapSingleParagraph(valueEl);
			}
		} catch (error) {
			// Don't leak the half-built footer's links and hover previews.
			renderComp.unload();
			throw error;
		}

		this.clearFooter(container);
		this.renderComponents.set(container, renderComp);
		this.placeFooter(container, footerEl);
	}

	async loadSettings() {
		// data.json can be edited by hand, so don't trust its shape.
		const saved = (await this.loadData()) as Partial<FrontmatterFooterSettings> | null;
		const properties =
			typeof saved?.properties === 'string' ? saved.properties : DEFAULT_SETTINGS.properties;
		this.settings = { ...DEFAULT_SETTINGS, properties };
	}

	async saveSettings() {
		await this.saveData(this.settings);
		this.scheduleRefresh();
	}
}

// MarkdownRenderer wraps a value in a <p>; unwrap it so the value sits inline with its label.
function unwrapSingleParagraph(el: HTMLElement) {
	const paragraph = el.querySelector(':scope > p');
	if (!paragraph || el.children.length !== 1) return;
	while (paragraph.firstChild) {
		el.appendChild(paragraph.firstChild);
	}
	paragraph.remove();
}
