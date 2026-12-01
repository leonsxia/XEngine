import Panel from './Panel';
import { GUI_CONFIG } from '../editorConfig.js';

const TEXTURE_ANISOTROPY = { '1x': 1, '2x': 2, '4x': 4, '8x': 8, '16x': 16 };

// $scope must be set to Editor instance when called
export default class ScenePanel extends Panel {

    constructor(scope) {

        super(scope);

    }

    init() {

        // initialize scene panel
        this.scope.panel_scene = this.guiMaker.addGui({
            title: GUI_CONFIG.PANEL_TITLES.SCENE_CONTROL,
            width: 310,
            styles: {
                right: '315px'
            }
        }).close();

        this.folders = this.guiMaker.folders[GUI_CONFIG.PANEL_TITLES.SCENE_CONTROL];
        this.controllers = this.guiMaker.controllers[GUI_CONFIG.PANEL_TITLES.SCENE_CONTROL];

        this.getLocalDomain();

        this.buildPanel();

    }

    buildPanel() {

        const { $scope, $scene, folders } = this.domain;

        // HDR
        if ($scope.setup.envHDR?.enabled) {

            folders.folder_scene_hdr = $scope.panel_scene.addFolder(GUI_CONFIG.SCENE_HDR).close();
            folders.folder_scene_hdr
                .add($scene.scene, 'backgroundRotationX', - 184, 180, .01)
                .listen()
                .name('HDR.rotX');
            folders.folder_scene_hdr
                .add($scene.scene, 'backgroundRotationY', - 180, 180, .01)
                .listen()
                .name('HDR.rotY');
            folders.folder_scene_hdr
                .add($scene.scene, 'backgroundRotationZ', - 180, 180, .01)
                .listen()
                .name('HDR.rotZ');
            folders.folder_scene_hdr
                .add($scene.scene, 'backgroundIntensity', 0, 5, .01)
                .listen()
                .name('HDR.intensity');

        }

        // textures
        folders.folder_scene_textures = $scope.panel_scene.addFolder(GUI_CONFIG.SCENE_TEXTURE).close();
        folders.folder_scene_textures
            .add({ level: $scene.textureAnisotropy ?? 1 }, 'level')
            .options(TEXTURE_ANISOTROPY)
            .name('Anisotropy')
            .listen()
            .onChange(value => $scene.changeTextureAnisotropy.call($scene, value, true));

        // materials
        for (const room of $scene.rooms) {

            if (room.effectMaterials.length) {

                if (!folders.folder_scene_effect_materials) {

                    folders.folder_scene_effect_materials = $scope.panel_scene.addFolder(GUI_CONFIG.SCENE_EFFECT_MATERIAL).close();

                }
                const folder = folders[`folder_scene_effect_materials_${room.name}`]
                    = folders.folder_scene_effect_materials.addFolder(`${room.name}`);

                folder.close();
                room.setEffectMaterialGui(folder);

            }

        }

    }

};