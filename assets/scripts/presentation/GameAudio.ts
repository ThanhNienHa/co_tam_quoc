import { AudioClip, AudioSource, Node, resources } from 'cc';
import { abilitySfx, type SkillSfx } from '../config/SkillAudioCatalog';
import type { AbilityKey, Role } from '../core/GameTypes';
import { AudioBurstLimiter } from './AudioBurstLimiter';

export type GameSfx = 'ability' | 'move' | 'reward' | SkillSfx;

const SFX_PATHS: Readonly<Record<GameSfx, string>> = {
    ability: 'audio/ability-impact',
    move: 'audio/unit-move',
    reward: 'audio/donate-reward',
    'skill-melee-heavy': 'audio/skill-melee-heavy',
    'skill-melee-slash': 'audio/skill-melee-slash',
    'skill-ranged': 'audio/skill-ranged',
    'skill-magic': 'audio/skill-magic',
    'skill-support': 'audio/skill-support',
    'skill-control': 'audio/skill-control',
    'skill-ultimate': 'audio/skill-ultimate',
};

export class GameAudio {
    private readonly bgmSource: AudioSource;
    private readonly sfxSource: AudioSource;
    private bgmClip: AudioClip | null = null;
    private readonly clips = new Map<GameSfx, AudioClip>();
    private readonly lastPlayedAt = new Map<GameSfx, number>();
    private lastSkillPlayedAt = 0;
    private readonly burstLimiter = new AudioBurstLimiter();

    constructor(parent: Node) {
        const bgmNode = new Node('BattleBgm');
        const sfxNode = new Node('BattleSfx');
        parent.addChild(bgmNode);
        parent.addChild(sfxNode);
        bgmNode.layer = parent.layer;
        sfxNode.layer = parent.layer;
        this.bgmSource = bgmNode.addComponent(AudioSource);
        this.bgmSource.loop = true;
        this.bgmSource.volume = 0.22;
        this.sfxSource = sfxNode.addComponent(AudioSource);
        this.sfxSource.volume = 0.55;
    }

    load(): void {
        resources.load('audio/battle-bgm', AudioClip, (error, clip) => {
            if (error || !clip) return;
            this.bgmClip = clip;
            this.bgmSource.clip = clip;
        });
        (Object.keys(SFX_PATHS) as GameSfx[]).forEach((key) => {
            resources.load(SFX_PATHS[key], AudioClip, (error, clip) => {
                if (!error && clip) this.clips.set(key, clip);
            });
        });
    }

    play(key: GameSfx, volumeScale = 1, force = false): void {
        if (this.bgmClip && !this.bgmSource.playing) this.bgmSource.play();
        const clip = this.clips.get(key);
        if (!clip) return;
        const now = Date.now();
        const skill = key.startsWith('skill-');
        if (!force && now - (this.lastPlayedAt.get(key) ?? 0) < 110) return;
        if (!force && skill && now - this.lastSkillPlayedAt < 70) return;
        if (!this.burstLimiter.allow(now, force)) return;
        this.lastPlayedAt.set(key, now);
        if (skill) this.lastSkillPlayedAt = now;
        this.sfxSource.playOneShot(clip, Math.max(0.1, Math.min(1, volumeScale)));
    }

    playAbility(actorKey: string, role: Role, ability: AbilityKey, prominent = false): void {
        this.play(abilitySfx(actorKey, role, ability), prominent ? 1 : 0.62, prominent);
    }
}
