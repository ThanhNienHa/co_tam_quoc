export interface UiTextureAssetSpec {
    texturePath: string;
    sourcePath: string;
}

export const UI_TEXTURE_ASSETS: Readonly<Record<'backdrop' | 'generated-backdrop' | 'generated-tactical-grid' | 'versus-board' | 'phone-board', UiTextureAssetSpec>> = {
    backdrop: {
        texturePath: 'ui/recovered/BattleBackdrop/texture',
        sourcePath: '大乱斗_背景_atlas0',
    },
    'generated-backdrop': {
        texturePath: 'ui/generated/SongPheBattleBackdrop-v1/texture',
        sourcePath: 'cliproxy:gpt-image-2',
    },
    'generated-tactical-grid': {
        texturePath: 'ui/generated/SongPheTacticalGridBackdrop-v1/texture',
        sourcePath: 'cliproxy:gpt-image-2',
    },
    'versus-board': {
        texturePath: 'ui/recovered/BattleVersus/texture',
        sourcePath: '战斗VS_atlas1',
    },
    'phone-board': {
        texturePath: 'ui/BattleBoardPhone/texture',
        sourcePath: 'derived:BattleBackdrop+BattleVersus',
    },
};
