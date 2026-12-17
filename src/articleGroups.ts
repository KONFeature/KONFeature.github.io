export interface ArticleGroup {
	id: string;
	name: string;
	description: string;
	icon: string;
	iconColor: string;
	order: number;
}

export const ARTICLE_GROUPS: Record<string, ArticleGroup> = {
	frak: {
		id: 'frak',
		name: 'Frak Labs',
		description: 'Building content monetization with Web3: pioneering account abstraction, WebAuthn wallets, extreme frontend optimization, cost-effective infrastructure.',
		icon: 'rocket',
		iconColor: 'text-purple-400',
		order: 1,
	},
	'cooking-bot': {
		id: 'cooking-bot',
		name: 'Cooking Bot',
		description: 'An AI cooking assistant where safety is paramount. Exploring deterministic safety layers, vector search, and when NOT to use LLMs.',
		icon: 'shield-check',
		iconColor: 'text-emerald-400',
		order: 2,
	},
	web3: {
		id: 'web3',
		name: 'Web3 & Solidity',
		description: 'Deep dives into EVM optimization, account abstraction, cryptography, and the bleeding edge of smart contract development.',
		icon: 'blocks',
		iconColor: 'text-blue-400',
		order: 3,
	},
	'side-projects': {
		id: 'side-projects',
		name: 'Side Projects',
		description: 'Personal projects born from real problems: AI-powered WordPress management, home electrical optimization, and open-sourcing what might help others.',
		icon: 'wrench',
		iconColor: 'text-cyan-400',
		order: 4,
	},
	atelier: {
		id: 'atelier',
		name: "L'Atelier",
		description: 'A self-hosted cloud sandbox for AI coding agents on Kata Containers: Kubernetes-native orchestrator, supporting infrastructure, Slack bot and MCP server.',
		icon: 'layers',
		iconColor: 'text-orange-400',
		order: 5,
	},
	kiln: {
		id: 'kiln',
		name: 'Pico Kiln',
		description: 'Hardware and firmware for a smart pottery kiln controller: 380V rewiring, physics-based PID tuning, and bare-metal Rust firmware.',
		icon: 'flame',
		iconColor: 'text-red-400',
		order: 6,
	},
	circles: {
		id: 'circles',
		name: 'Circles',
		description: 'Kratos, the agent platform I built for Circles: agents as files on a runtime built on pi, a nightly judge, retros that open pull requests, and production access approved with passkeys.',
		icon: 'network',
		iconColor: 'text-ink-3',
		order: 8,
	},
	'scenario-parser': {
		id: 'scenario-parser',
		name: 'Scenario Parser',
		description: 'An internal NLP pipeline that turns screenplay PDFs into structured data: extraction, character psychology modeling, and a resilient orchestration engine.',
		icon: 'blocks',
		iconColor: 'text-indigo-400',
		order: 7,
	},
};
