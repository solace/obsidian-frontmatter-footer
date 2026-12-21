import { App, PluginSettingTab, SettingDefinitionItem } from 'obsidian';
import type FrontmatterFooterPlugin from './main';

export interface FrontmatterFooterSettings {
	properties: string;
}

export const DEFAULT_SETTINGS: FrontmatterFooterSettings = {
	properties: 'up, related',
};

export class FrontmatterFooterSettingTab extends PluginSettingTab {
	plugin: FrontmatterFooterPlugin;

	constructor(app: App, plugin: FrontmatterFooterPlugin) {
		super(app, plugin);
		this.plugin = plugin;
	}

	getSettingDefinitions(): SettingDefinitionItem<keyof FrontmatterFooterSettings>[] {
		return [
			{
				name: 'Footer properties',
				desc: 'Comma-separated list of frontmatter property names to display at the bottom of notes (order is preserved).',
				control: {
					type: 'text',
					key: 'properties',
					defaultValue: DEFAULT_SETTINGS.properties,
					// Property names are data, not UI text, so show them as users would type them.
					placeholder: DEFAULT_SETTINGS.properties,
				},
			},
		];
	}

	// Route saves through the plugin so open notes refresh when the setting changes.
	async setControlValue(key: string, value: unknown) {
		if (key === 'properties' && typeof value === 'string') {
			this.plugin.settings.properties = value;
			await this.plugin.saveSettings();
		}
	}
}
