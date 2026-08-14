import { Vec3 } from 'cc';

export interface ActorAssetSpec {
    key: string;
    skeletonPath: string;
    texturePath: string;
    textureName: string;
    scale: number;
    offset: Vec3;
    /** Heavy recovered actors stay cold until an event actually spawns them. */
    onDemand?: boolean;
}

function actor(key: string, folder: string, file: string, scale: number, onDemand = false): ActorAssetSpec {
    return {
        key,
        skeletonPath: `spine/${folder}/${file}`,
        texturePath: `spine/${folder}/${file}/texture`,
        textureName: `${file}.png`,
        scale,
        offset: new Vec3(-8, -10, 0),
        onDemand,
    };
}

export const ACTOR_ASSETS: Readonly<Record<string, ActorAssetSpec>> = {
    'liu-bei': actor('liu-bei', 'liu-bei', 'LiuBei', 0.13),
    'guan-yu': actor('guan-yu', 'guan-yu', 'GuanYu', 0.12),
    'zhang-fei': actor('zhang-fei', 'zhang-fei', 'ZhangFei', 0.11),
    'cao-cao': actor('cao-cao', 'cao-cao', 'CaoCao', 0.10),
    'lu-bu': actor('lu-bu', 'lu-bu', 'LuBu', 0.08),
    'sun-shang-xiang': actor('sun-shang-xiang', 'sun-shang-xiang', 'SunShangXiang', 0.15),
    'zhao-yun': actor('zhao-yun', 'zhao-yun', 'ZhaoYun', 0.075),
    'zhuge-liang': actor('zhuge-liang', 'zhuge-liang', 'ZhugeLiang', 0.14),
    'hua-tuo': actor('hua-tuo', 'hua-tuo', 'HuaTuo', 0.11),
    'diao-chan': actor('diao-chan', 'diao-chan', 'DiaoChan', 0.14),
    'sun-ce': actor('sun-ce', 'sun-ce', 'SunCe', 0.11),
    'zhou-yu': actor('zhou-yu', 'zhou-yu', 'ZhouYu', 0.10),
    'neutral-boss': actor('neutral-boss', 'neutral-boss', 'AoGuang', 0.16, true),
    'giant-beast': actor('giant-beast', 'giant-beast', 'NianShou', 0.16, true),
    // Recovered boss variants remain cold until a neutral/dragon event selects one.
    'ao-shun': actor('ao-shun', 'ao-shun', 'AoShun', 0.16, true),
    'ghostfire-qilin': actor('ghostfire-qilin', 'ghostfire-qilin', 'GhostfireQilin', 0.15, true),
    'ao-qin': actor('ao-qin', 'ao-qin', 'AoQin', 0.10, true),
};
