import Image from 'next/image';
import { siClaude, siCursor, siGithubcopilot, siGooglegemini, siWindsurf } from 'simple-icons';
import { OpenaiIcon } from '@/assets/aiproxy-models';
import { OpenclawIcon } from '@/assets/app-icons';
import { Icon } from '@/libs/components/ui/icon';
import { SimpleIcon } from '@/libs/components/ui/simple-icon';
import type { SkillsAgentEntry, SkillsAgentIconKey } from '@/libs/skills/agents';
import {
	AntigravityIcon,
	CodebuddyIcon,
	KimiIcon,
	OpencodeIcon,
	QoderIcon,
	QwenIcon,
	TraeLogoImage,
	WorkbuddyIcon,
	ZcodeIcon,
} from '../assets';

const simpleIcons = {
	claude: siClaude,
	cursor: siCursor,
	windsurf: siWindsurf,
	gemini: siGooglegemini,
	copilot: siGithubcopilot,
} as const;

const svgIcons = {
	codex: OpenaiIcon,
	antigravity: AntigravityIcon,
	workbuddy: WorkbuddyIcon,
	codebuddy: CodebuddyIcon,
	zcode: ZcodeIcon,
	kimi: KimiIcon,
	opencode: OpencodeIcon,
	openclaw: OpenclawIcon,
	qwen: QwenIcon,
	qoder: QoderIcon,
} as const;

function isSimpleIconKey(key: SkillsAgentIconKey): key is keyof typeof simpleIcons {
	return key in simpleIcons;
}

export function AgentMark({ agent }: { agent: Pick<SkillsAgentEntry, 'iconKey' | 'color'> }) {
	const iconKey = agent.iconKey;
	if (iconKey === 'trae') {
		return (
			<span
				className='flex size-10 shrink-0 items-center justify-center rounded-lg border bg-zinc-50'
				aria-hidden='true'
			>
				<Image
					src={TraeLogoImage}
					alt=''
					className='size-5 rounded-sm object-contain'
				/>
			</span>
		);
	}
	if (isSimpleIconKey(iconKey)) {
		return (
			<span
				className='flex size-10 shrink-0 items-center justify-center rounded-lg border bg-zinc-50'
				style={{ color: agent.color }}
				aria-hidden='true'
			>
				<SimpleIcon d={simpleIcons[iconKey].path} />
			</span>
		);
	}

	return (
		<span
			className='flex size-10 shrink-0 items-center justify-center rounded-lg border bg-zinc-50'
			aria-hidden='true'
		>
			<Icon
				src={svgIcons[iconKey]}
				className='size-5'
				aria-hidden
			/>
		</span>
	);
}
