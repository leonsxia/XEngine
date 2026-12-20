import { GLOBALS } from '../../globals.js';
import { GUI_CONFIG, GUI_OPTIONS, GUI_MEASURES } from '../editorConfig.js';
import { PHYSICS_TYPES } from '../../../components/utils/constants.js';
import { isRapierObject, noPhysicsObject, objectFilter, objectFilter2, objectFilter3, objectFilter4, objectFilter5 } from '../../../components/utils/objectHelper.js';
import Panel from './Panel.js';

// $scope must be set to Editor instance when called
export default class ObjectsPanel extends Panel {

    folder = null;
    
    constructor(scope) {

        super(scope);

    }

    init() {

        // initialize objects panel
        this.scope.panel_objects = this.guiMaker.addGui({
            title: GUI_CONFIG.PANEL_TITLES.OBJECTS_CONTROL,
            width: 310,
            styles: {
                right: '0'
            }
        });

        this.folders = this.guiMaker.folders[GUI_CONFIG.PANEL_TITLES.OBJECTS_CONTROL];
        this.controllers = this.guiMaker.controllers[GUI_CONFIG.PANEL_TITLES.OBJECTS_CONTROL];

        this.getLocalDomain();

    }

    buildPanel(objects = []) {

        const { $scope, $scene } = this.domain;
        this.updatePickerFn = () => {

            $scene.picker.updateDummy({ reload: true });

        }

        for (let i = 0, il = objects.length; i < il; i++) {

            const object = objects[i];
            this.folder = $scope.panel_objects.addFolder(object.name);

            const postChangeFn = () => {

                if (object.isTofu) {

                    object.father.updateAccessories();

                } else if (object.isWeapon) {

                    // weapon post change

                } else if (object.isGroup) {

                    object.father.updateOBBs?.();
                    object.father.updateRay?.();

                    object.father.updateLightObjects?.();

                } else if (object.isMesh) {

                    object.father?.updateRay?.();
                    object.father?.updateOBB?.();

                }

            }

            const changeFn = () => {

                postChangeFn();
                this.updatePickerFn();

            }

            $scene.picker.on('positionChanged', postChangeFn);
            $scene.picker.on('rotationChanged', postChangeFn);

            // 1. basic position controls
            this.buildPositionControls(object, changeFn);

            // 2. rotation.y for simple physics objects
            this.buildSimplePhysicsRotationControls(object, changeFn);

            // 3. rotation for rapier physics objects
            this.buildRapierPhysicsRotationControls(object, changeFn);

            // 4. LWall controls
            this.buildLWallControls(object);

            // 5. scale controls
            this.buildScaleControls(object);

            // 6. plane controls
            this.buildPlaneControls(object);

            // 7. rotation controls for floor and ceiling in simple physics
            this.buildFloorCeilingRotationControls(object);

            // 8. rotation controls for area and water
            this.buildAreaWaterRotationControls(object);

            // 9. water and water cube controls
            this.buildWaterControls(object);

            // 10. area contorls
            this.buildAreaControls(object);

            // 11. standard material properties controls
            this.buildStandardMaterialControls(object);

            // 12. terrain controls
            this.buildTerrainControls(object);

            // 13. rotatable ladder controls
            this.buildRotatableLadderControls(object, changeFn);

            // 14. rotation controls for weapon and scene model
            this.buildWeaponOrSceneModelRotationControls(object, changeFn);

            // 15. tofu controls
            this.buildTofuControls(object);

            // 'lock' and 'apply' at the bottom
            this.buildBottomControls(object);

            // global controls
            this.buildGlobalControls();

        }

    }

    /**
     * 1. basic position controls
     */
    buildPositionControls(object, changeFn) {

        const steps = !object.isWeapon ? GUI_MEASURES.PICKED_NUMBER_STEPS : GUI_MEASURES.PICKED_WEAPON_NUMBER_STEPS;
        const min = - GUI_MEASURES.DEFALUT_GRID_WIDTH;
        const max = GUI_MEASURES.DEFALUT_GRID_WIDTH;

        this.folder.add(object.position, 'x', min, max, steps)
            .name('position.x')
            .listen()
            .changeFn = changeFn;

        this.folder.add(object.position, 'y', min, max, steps)
            .name('position.y')
            .listen()
            .changeFn = changeFn;

        this.folder.add(object.position, 'z', min, max, steps)
            .name('position.z')
            .listen()
            .changeFn = changeFn;

    }

    /**
     * 2. rotation.y for simple physics objects
     */
    buildSimplePhysicsRotationControls(object, changeFn) {

        if (!object.isTofu && !object.isWeapon && !object.isSceneModel &&
            !object.father.isFloor && !object.father.isCeiling &&
            !object.father.isArea &&
            !object.father.isWater && !object.father.isWaterCube &&
            !object.father.isRotatableLadder &&
            GLOBALS.CURRENT_PHYSICS === PHYSICS_TYPES.SIMPLE
        ) {

            const steps = GUI_MEASURES.PICKED_ANGLE_STEPS;
            const min = - GUI_MEASURES.MAX_ANGLE;
            const max = GUI_MEASURES.MAX_ANGLE;
            const { $scene } = this.domain;

            $scene.picker.rotationXEnabled = false;
            $scene.picker.rotationYEnabled = true;
            $scene.picker.rotationZEnabled = false;
            $scene.picker.rotationEEnabled = false;

            this.folder.add(object.father, 'rotationYDegree', min, max, steps)
                .name('rotation.y')
                .listen()
                .changeFn = changeFn;

        }

    }

    /**
     * 3. rotation for rapier physics objects
     */
    buildRapierPhysicsRotationControls(object, changeFn) {

        if (GLOBALS.CURRENT_PHYSICS === PHYSICS_TYPES.RAPIER && 
            (isRapierObject(object.father) || noPhysicsObject(object.father))
        ) {

            const steps = GUI_MEASURES.PICKED_ANGLE_STEPS;
            const min = - GUI_MEASURES.MAX_ANGLE;
            const max = GUI_MEASURES.MAX_ANGLE;
            const { $scene } = this.domain;

            $scene.picker.rotationXEnabled = true;
            $scene.picker.rotationYEnabled = true;
            $scene.picker.rotationZEnabled = true;
            $scene.picker.rotationEEnabled = true;

            this.folder.add(object.father, 'rotationXDegree', min, max, steps)
                .name('rotation.x')
                .listen()
                .changeFn = changeFn;

            this.folder.add(object.father, 'rotationYDegree', min, max, steps)
                .name('rotation.y')
                .listen()
                .changeFn = changeFn;

            this.folder.add(object.father, 'rotationZDegree', min, max, steps)
                .name('rotation.z')
                .listen()
                .changeFn = changeFn;

        }

    }

    /**
     * 4. LWall controls
     */
    buildLWallControls(object) {

        if (objectFilter3(object.father)) {

            this.folder.add(object.father, 'thickSPercentage', 0, 100, .1)
                .name('thickness_S %')
                .listen();

            this.folder.add(object.father, 'thickTPercentage', 0, 100, .1)
                .name('thickness_T %')
                .listen();

        }

    }

    /**
     * 5. scales controls
     */
    buildScaleControls(object) {

        const min = GUI_MEASURES.SCALE_MIN;
        const max = GUI_MEASURES.SCALE_MAX;
        const steps = GUI_MEASURES.PICKED_NUMBER_STEPS;
        const target = object.father || object.sceneObject;
        const { $scene } = this.domain;

        if (objectFilter(target)) {

            $scene.picker.originScale.set(...target.scale);
            $scene.picker.on('scaleChanged', () => {

                target.scaleX = $scene.picker.dummy.scale.x * $scene.picker.originScale.x;
                target.scaleY = $scene.picker.dummy.scale.y * $scene.picker.originScale.y;
                target.scaleZ = $scene.picker.dummy.scale.z * $scene.picker.originScale.z;

            });

            $scene.picker.scaleXEnabled = true;
            $scene.picker.scaleYEnabled = true;
            $scene.picker.scaleZEnabled = true;
            $scene.picker.scaleEnabled = true;

            this.folder.add(target, 'scaleX', min, max, steps)
                .name('scale.x')
                .listen()
                .onChange(value => {
                    $scene.picker.dummy.scale.x = value / $scene.picker.originScale.x;
                });

            this.folder.add(target, 'scaleY', min, max, steps)
                .name('scale.y')
                .listen()
                .onChange(value => {
                    $scene.picker.dummy.scale.y = value / $scene.picker.originScale.y;
                });

            this.folder.add(target, 'scaleZ', min, max, steps)
                .name('scale.z')
                .listen()
                .onChange(value => {
                    $scene.picker.dummy.scale.z = value / $scene.picker.originScale.z;
                });

        } else if (objectFilter2(target)) {  // cylinder shape like

            $scene.picker.originScale.set(...target.scale);
            $scene.picker.on('scaleChanged', () => {

                target.scaleR = $scene.picker.dummy.scale.x * $scene.picker.originScale.x;
                target.scaleY = $scene.picker.dummy.scale.y * $scene.picker.originScale.y;

            });            

            $scene.picker.scaleXEnabled = true;
            $scene.picker.scaleYEnabled = true;
            $scene.picker.scaleZEnabled = false;
            $scene.picker.scaleEnabled = true;

            this.folder.add(target, 'scaleR', min, max, steps)
                .name('scale.r')
                .listen()
                .onChange(value => {
                    const r = value / $scene.picker.originScale.x;
                    $scene.picker.dummy.scale.x = r;
                    $scene.picker.dummy.scale.z = r;
                });

            this.folder.add(target, 'scaleY', min, max, steps)
                .name('scale.y')
                .listen()
                .onChange(value => {
                    $scene.picker.dummy.scale.y = value / $scene.picker.originScale.y;
                });

        }

    }

    /**
     * 6. plane controls
     */
    buildPlaneControls(object) {

        const target = object.father;
        let min, max, steps;

        if (objectFilter4(target)) {

            if (target.material) {

                min = - GUI_MEASURES.MAX_ANGLE;
                max = GUI_MEASURES.MAX_ANGLE;
                steps = GUI_MEASURES.PICKED_ANGLE_STEPS;

                this.folder.add(target, 'rotationTDegree', min, max, steps)
                    .name('rotationT')
                    .listen();

                min = GUI_MEASURES.SCALE_MIN;
                max = GUI_MEASURES.SCALE_MAX;
                steps = GUI_MEASURES.PICKED_NUMBER_STEPS;

                this.folder.add(target, 'repeatU', min, max, steps)
                    .name('repeatU')
                    .listen();

                this.folder.add(target, 'repeatV', min, max, steps)
                    .name('repeatV')
                    .listen();

            }

            const { $scene } = this.domain;
            $scene.picker.originScale.set(...target.scale);
            $scene.picker.on('scaleChanged', () => {

                target.scaleX = $scene.picker.dummy.scale.x * $scene.picker.originScale.x;
                target.scaleY = $scene.picker.dummy.scale.y * $scene.picker.originScale.y;

            });

            $scene.picker.scaleXEnabled = true;
            $scene.picker.scaleYEnabled = true;
            $scene.picker.scaleZEnabled = false;
            $scene.picker.scaleEnabled = true;

            this.folder.add(target, 'scaleX', min, max, steps)
                .name('scale.x')
                .listen()
                .changeFn = event => {
                    if (target.material.uniforms?.uScale) {

                        target.material.uniforms.uScale.value.x = event.value;

                    }

                    $scene.picker.dummy.scale.x = event.value / $scene.picker.originScale.x;
                };

            this.folder.add(target, 'scaleY', min, max, steps)
                .name('scale.y')
                .listen()
                .changeFn = event => {
                    if (target.material.uniforms?.uScale) {

                        target.material.uniforms.uScale.value.y = event.value;

                    }

                    $scene.picker.dummy.scale.y = event.value / $scene.picker.originScale.y;
                };

        }

    }

    /**
     * 7. rotation controls for floor and ceiling in simple physics
     */
    buildFloorCeilingRotationControls(object) {

        if (GLOBALS.CURRENT_PHYSICS === PHYSICS_TYPES.SIMPLE) {

            const target = object.father;
            const min = - GUI_MEASURES.MAX_ANGLE;
            const max = GUI_MEASURES.MAX_ANGLE;
            const steps = GUI_MEASURES.PICKED_ANGLE_STEPS;
            const { $scene } = this.domain;
            const fn = () => {

                target.updateOBB();
                this.updatePickerFn();

            }

            if (target.isFloor) {

                $scene.picker.rotationXEnabled = false;
                $scene.picker.rotationYEnabled = true;
                $scene.picker.rotationZEnabled = false;
                $scene.picker.rotationEEnabled = false;

                this.folder.add(target, 'rotationZDegree', min, max, steps)
                    .name('rotation.z')
                    .listen()
                    .changeFn = fn;

            }

             if (target.isCeiling) {

                if (target.isOBB) {

                    $scene.picker.rotationXEnabled = false;
                    $scene.picker.rotationYEnabled = true;
                    $scene.picker.rotationZEnabled = false;
                    $scene.picker.rotationEEnabled = false;

                    this.folder.add(target, 'rotationZDegree', min, max, steps)
                        .name('rotation.z')
                        .listen()
                        .changeFn = fn;

                } else {

                    $scene.picker.rotationXEnabled = true;
                    $scene.picker.rotationYEnabled = true;
                    $scene.picker.rotationZEnabled = true;
                    $scene.picker.rotationEEnabled = true;

                    this.folder.add(target, 'rotationXDegree', min, max, steps)
                        .name('rotation.x')
                        .listen()
                        .changeFn = this.updatePickerFn;

                    this.folder.add(target, 'rotationYDegree', min, max, steps)
                        .name('rotation.y')
                        .listen()
                        .changeFn = this.updatePickerFn;

                    this.folder.add(target, 'rotationZDegree', min, max, steps)
                        .name('rotation.x')
                        .listen()
                        .changeFn = this.updatePickerFn;

                }

             }

        }

    }

    /**
     * 8. rotation controls for area and water
     */
    buildAreaWaterRotationControls(object) {

        const target = object.father;
        if (target && (target.isArea || target.isWater || target.isWaterCube)) {

            const min = - GUI_MEASURES.MAX_ANGLE;
            const max = GUI_MEASURES.MAX_ANGLE;
            const steps = GUI_MEASURES.PICKED_ANGLE_STEPS;
            const { $scene } = this.domain;
            const changeFn = () => {

                target.updateOBB?.();
                target.updateOBBs?.();
                this.updatePickerFn();

            };

            $scene.picker.rotationXEnabled = true;
            $scene.picker.rotationYEnabled = true;
            $scene.picker.rotationZEnabled = true;
            $scene.picker.rotationEEnabled = true;

            this.folder.add(target, 'rotationXDegree', min, max, steps)
                .name('rotation.x')
                .listen()
                .changeFn = changeFn;

            this.folder.add(target, 'rotationYDegree', min, max, steps)
                .name('rotation.y')
                .listen()
                .changeFn = changeFn;

            this.folder.add(target, 'rotationZDegree', min, max, steps)
                .name('rotation.z')
                .listen()
                .changeFn = changeFn;

        }

    }

    /**
     * 9. water and water cube controls
     */
    buildWaterControls(object) {

        const target = object.father;
        if (target && (target.isWater || target.isWaterCube)) {

            const min = GUI_MEASURES.SCALE_MIN;
            const max = GUI_MEASURES.SCALE_MAX;
            const steps = GUI_MEASURES.PICKED_NUMBER_STEPS;
            const { $scene } = this.domain;

            $scene.picker.originScale.set(...target.scale);
            $scene.picker.on('scaleChanged', () => {

                target.scaleX = $scene.picker.dummy.scale.x * $scene.picker.originScale.x;
                target.scaleY = $scene.picker.dummy.scale.y * $scene.picker.originScale.y;
                
                if (target.isWaterCube)
                    target.scaleZ = $scene.picker.dummy.scale.z * $scene.picker.originScale.z;

            });

            $scene.picker.scaleXEnabled = true;
            $scene.picker.scaleYEnabled = true;
            $scene.picker.scaleZEnabled = false;
            $scene.picker.scaleEnabled = true;

            this.folder.add(target, 'scaleX', min, max, steps)
                .name('scale.x')
                .listen()
                .onChange(value => {
                    $scene.picker.dummy.scale.x = value / $scene.picker.originScale.x;
                });

            this.folder.add(target, 'scaleY', min, max, steps)
                .name('scale.y')
                .listen()
                .onChange(value => {
                    $scene.picker.dummy.scale.y = value / $scene.picker.originScale.y;
                });

            if (target.isWaterCube) {

                $scene.picker.scaleZEnabled = true;

                this.folder.add(target, 'scaleZ', min, max, steps)
                    .name('scale.z')
                    .listen()
                    .onChange(value => {
                        $scene.picker.dummy.scale.z = value / $scene.picker.originScale.z;
                    });

            }

            this.folder.addColor(target, 'waterColor', 255)
                .name('color')
                .listen()
                .changeFn = event => target.waterColor = event.value;

            this.folder.add(target, 'waterScale', 1, 10, steps)
                .name('waterScale')
                .listen();

            this.folder.add(target, 'waterFlowX', - 1, 1, steps)
                .name('flowX')
                .listen();

            this.folder.add(target, 'waterFlowY', - 1, 1, steps)
                .name('flowY')
                .listen();

        }

    }

    /**
     * 10. area controls
     */
    buildAreaControls(object) {

        const target = object.father;
        if (target && target.isArea) {

            let min = GUI_MEASURES.SCALE_MIN;
            let max = GUI_MEASURES.SCALE_MAX;
            let steps = GUI_MEASURES.PICKED_NUMBER_STEPS;
            const { $scene } = this.domain;

            $scene.picker.originScale.set(...target.scale);
            $scene.picker.on('scaleChanged', () => {

                target.scaleX = $scene.picker.dummy.scale.x * $scene.picker.originScale.x;
                target.scaleY = $scene.picker.dummy.scale.y * $scene.picker.originScale.y;
                target.scaleZ = $scene.picker.dummy.scale.z * $scene.picker.originScale.z;

            });

            $scene.picker.scaleXEnabled = true;
            $scene.picker.scaleYEnabled = true;
            $scene.picker.scaleZEnabled = true;
            $scene.picker.scaleEnabled = true;

            this.folder.add(target, 'scaleX', min, max, steps)
                .name('scale.x')
                .listen()
                .onChange(value => {
                    $scene.picker.dummy.scale.x = value / $scene.picker.originScale.x;
                });

            this.folder.add(target, 'scaleY', min, max, steps)
                .name('scale.Y')
                .listen()
                .onChange(value => {
                    $scene.picker.dummy.scale.y = value / $scene.picker.originScale.y;
                });

            this.folder.add(target, 'scaleZ', min, max, steps)
                .name('scale.z')
                .listen()
                .onChange(value => {
                    $scene.picker.dummy.scale.z = value / $scene.picker.originScale.z;
                });

            /**
             * to debug camera position and target
             * set 'Fixed IC' to 'yes', and disable 'Damping'.
             */
            min = - GUI_MEASURES.DEFALUT_GRID_WIDTH;
            max = GUI_MEASURES.DEFALUT_GRID_WIDTH;

            const camera_folder = this.folder.addFolder('Camera');
            camera_folder.add(target, 'cameraPositionX', min, max, steps)
                .name('position.x')
                .listen();

            camera_folder.add(target, 'cameraPositionY', min, max, steps)
                .name('position.y')
                .listen();

            camera_folder.add(target, 'cameraPositionZ', min, max, steps)
                .name('position.z')
                .listen();

            camera_folder.add(target, 'cameraTargetX', min, max, steps)
                .name('target.x')
                .listen();

            camera_folder.add(target, 'cameraTargetY', min, max, steps)
                .name('target.y')
                .listen();

            camera_folder.add(target, 'cameraTargetZ', min, max, steps)
                .name('target.z')
                .listen();

        }

    }

    /**
     * 11. standard material properties controls
     */
    buildStandardMaterialControls(object) {

        
        if (objectFilter5(object.father) || (object.isMesh && object.material?.isMeshStandardMaterial)) {

            const target = object.isMesh && object.material?.isMeshStandardMaterial ? object.material : object.father;
            const steps = GUI_MEASURES.PICKED_NUMBER_STEPS;
            this.folder.add(target, 'roughness', 0, 1, steps)
                .name('roughness')
                .listen();

            this.folder.add(target, 'metalness', 0, 1, steps)
                .name('metalness')
                .listen();

        }

    }

    /**
     * 12. terrian controls
     */
    buildTerrainControls(object) {
        
        const target = object.father;
        if (GLOBALS.CURRENT_PHYSICS === PHYSICS_TYPES.RAPIER && target?.isTerrain) {

            const steps = GUI_MEASURES.PICKED_NUMBER_STEPS;
            const terrain_folder = this.folder.addFolder('Terrain');
            const { $scene } = this.domain;

            $scene.picker.originScale.set(target.specs.width, 1, target.specs.depth);
            $scene.picker.on('scaleChanged', () => {

                target.specs.width = $scene.picker.dummy.scale.x * $scene.picker.originScale.x;
                target.specs.depth = $scene.picker.dummy.scale.z * $scene.picker.originScale.z;

            });

            $scene.picker.scaleXEnabled = true;
            $scene.picker.scaleYEnabled = false;
            $scene.picker.scaleZEnabled = true;
            $scene.picker.scaleEnabled = true;

            terrain_folder.add(target.specs, 'width', 1, 500, .1)
                .name('width')
                .listen()
                .onChange(value => {
                    $scene.picker.dummy.scale.x = value / $scene.picker.originScale.x;
                });

            terrain_folder.add(target.specs, 'depth', 1, 500, .1)
                .name('depth')
                .listen()
                .onChange(value => {
                    $scene.picker.dummy.scale.z = value / $scene.picker.originScale.z;
                });

            terrain_folder.add(target.specs, 'height', 0.1, 2, steps)
                .name('height')
                .listen();

            terrain_folder.add(target.specs, 'segmentW', 1, 350, 1)
                .name('segmentW')
                .listen();

            terrain_folder.add(target.specs, 'segmentD', 1, 350, 1)
                .name('segmentD')
                .listen();

            const min = GUI_MEASURES.SCALE_MIN;
            const max = GUI_MEASURES.SCALE_MAX;
            terrain_folder.add(target, 'repeatU', min, max, steps)
                .name('repeatU')
                .listen();

            terrain_folder.add(target, 'repeatV', min, max, steps)
                .name('repeatV')
                .listen();

            terrain_folder.add(target, 'offsetX', 0, 1, steps)
                .name('offsetX')
                .listen();

            terrain_folder.add(target, 'offsetY', 0, 1, steps)
                .name('offsetY')
                .listen();

        }

    }

    /**
     * 13. rotatable ladder controls
     */
    buildRotatableLadderControls(object, changeFn) {

        const target = object.father;
        if (target?.isRotatableLadder) {

            const min = - GUI_MEASURES.MAX_ANGLE;
            const max = GUI_MEASURES.MAX_ANGLE;
            const steps = GUI_MEASURES.PICKED_ANGLE_STEPS;
            const { $scene } = this.domain;

            $scene.picker.rotationXEnabled = false;
            $scene.picker.rotationYEnabled = true;
            $scene.picker.rotationZEnabled = false;
            $scene.picker.rotationEEnabled = false;

            this.folder.add(target, 'rotationXDegree', min, max, steps)
                .name('rotation.x')
                .listen()
                .changeFn = changeFn;

            this.folder.add(target, 'rotationYDegree', min, max, steps)
                .name('rotation.y')
                .listen()
                .changeFn = changeFn;

        }

    }

    /**
     * 14. rotation controls for weapon and scene model
     */
    buildWeaponOrSceneModelRotationControls(object, changeFn) {

        if (object.isWeapon || object.isSceneModel) {

            const min = - GUI_MEASURES.MAX_RADIUS;
            const max = GUI_MEASURES.MAX_RADIUS;
            const steps = GUI_MEASURES.RADIUS_STEPS;
            const { $scene } = this.domain;

            $scene.picker.rotationXEnabled = true;
            $scene.picker.rotationYEnabled = true;
            $scene.picker.rotationZEnabled = true;
            $scene.picker.rotationEEnabled = true;

            $scene.picker.scaleEnabled = false;

            this.folder.add(object.rotation, 'x', min, max, steps)
                .name('rotation.x')
                .listen()
                .onChange(() => changeFn());

            this.folder.add(object.rotation, 'y', min, max, steps)
                .name('rotation.y')
                .listen()
                .onChange(() => changeFn());

            this.folder.add(object.rotation, 'z', min, max, steps)
                .name('rotation.z')
                .listen()
                .onChange(() => changeFn());

        }

    }

    /**
     * 15. tofu controls
     */
    buildTofuControls(object) {

        if (object.isTofu) {

            const { $scene } = this.domain;

            $scene.picker.rotationXEnabled = false;
            $scene.picker.rotationYEnabled = true;
            $scene.picker.rotationZEnabled = false;
            $scene.picker.rotationEEnabled = false;

            $scene.picker.scaleEnabled = false;

        }

    }

    /**
     * bottom function controls
     */
    buildBottomControls(object) {

        const { $scene, $guiMaker } = this.domain;

        const ctl_lock = this.folder.add({ 'lock': $scene.lockObjects.bind($scene) }, 'lock')
            .onChange(() => {

                $guiMaker.switchControllerState(ctl_lock, true, GUI_OPTIONS.LOCK_UNLOCK);

            });

        if ($scene.physics?.isRapierWorld) {

            this.folder.add({
                'apply': () => {                    
                    object.father ?
                    object.father.syncRapierWorld?.() :
                    object.sceneObject?.syncRapierWorld?.();
                    $scene.updateRapierDebugger();
                }
            }, 'apply');

        }

    }

    /**
     * global controls
     */
    buildGlobalControls() {

        const { $scope } = this.domain;
        $scope.panel_objects.add({
            'reset': () => {

                $scope.panel_objects.reset();

            }
        }, 'reset');

    }

};