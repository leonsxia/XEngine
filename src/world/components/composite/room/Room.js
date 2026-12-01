import { Object3D, Group } from 'three';
import { createCollisionPlane, createCollisionOBBPlane } from '../../physics/collisionHelper';
import { green } from '../../basic/colorBase';
import { REPEAT_WRAPPING, CAMERA_RAY_LAYER, PLAYER_CAMERA_RAY_LAYER, TOFU_AIM_LAYER, TOFU_FOCUS_LAYER, TOFU_RAY_LAYER, OBSTACLE_RAY_LAYER, PHYSICS_TYPES } from '../../utils/constants';
import { Logger } from '../../../systems/Logger';
import { isRapierObject } from '../../utils/objectHelper';
import { GLOBALS } from '../../../systems/globals';
import { pathfinder, createZone } from '../../utils/pathfinder';
import { GLTFModel } from '../../Models';

const DEBUG = false;

class Room {

    name = '';

    frontWall;
    backWall;
    leftWall;
    rightWall;

    walls = [];
    floors = [];
    ceilings = [];
    tops = [];
    bottoms = [];
    topOBBs = [];
    bottomOBBs = [];
    obstacles = [];
    insideWalls = [];
    airWalls = [];
    insideGroups = [];
    slopes = [];
    slopeSideOBBWalls = [];
    slopeFaces = [];
    stairsSides = [];
    stairsStepFronts = [];
    stairsStepTops = [];
    connectors = [];
    connectorFaces = [];
    connectorSideFaces = [];
    waterCubes = [];
    cObjects = [];
    terrains = [];

    _visibleWalls = [];
    _effectMaterialCompounds = [];
    _effectMaterials = [];

    navigationMesh;
    zone;

    lights = [];
    directionalLightTarget = new Object3D();
    spotLightTarget = new Object3D();

    sequence = 0;

    physics;
    compounds = [];

    specs;

    #logger = new Logger(DEBUG, 'Room');

    constructor(specs) {

        this.specs = specs;

        const { name, sequence = 0, width, depth, height, showArrow = false, enableWallOBBs = false } = specs;
        const { frontMap, backMap, leftMap, rightMap } = this.specs;
        const { frontNormal, backNormal, leftNormal, rightNormal } = this.specs;
        const { frontArm, backArm, leftArm, rightArm } = this.specs;
        const { effectMaterial } = this.specs;

        const frontSpecs = this.makePlaneConfig({
            width, height, map: frontMap, normalMap: frontNormal, armMap: frontArm, 
            effectMaterial: effectMaterial ? Object.assign({ name: `front_wall` }, effectMaterial) : undefined 
        });
        const backSpecs = this.makePlaneConfig({
            width, height, map: backMap, normalMap: backNormal, armMap: backArm,
            effectMaterial: effectMaterial ? Object.assign({ name: `back_wall` }, effectMaterial) : undefined
        });

        const leftSpecs = this.makePlaneConfig({
            width: depth, height, map: leftMap, normalMap: leftNormal, armMap: leftArm,
            effectMaterial: effectMaterial ? Object.assign({ name: `left_wall` }, effectMaterial) : undefined
        });
        const rightSpecs = this.makePlaneConfig({
            width: depth, height, map: rightMap, normalMap: rightNormal, armMap: rightArm,
            effectMaterial: effectMaterial ? Object.assign({ name: `right_wall` }, effectMaterial) : undefined
        });
        this.name = name;
        this.group = new Group();
        this.group.isRoom = true;
        this.group.father = this;
        this.group.name = name;
        this.sequence = sequence;
        this.physics = GLOBALS.CURRENT_PHYSICS;

        const createWallFunction = enableWallOBBs ? createCollisionOBBPlane : createCollisionPlane;
        
        if (!this.ignoreWall('back')) {

            this.backWall = createWallFunction(backSpecs, `${name}_back`, [0, 0, - depth / 2], 0, true, true, showArrow);
            this.backWall.isWall = true;
            this.walls.push(this.backWall);
            this.group.add(this.backWall.mesh);
            this.bindWallEvents(this.backWall);
            this.backWall.visible = true;

        }

        if (!this.ignoreWall('left')) {

            this.leftWall = createWallFunction(leftSpecs, `${name}_left`, [width / 2, 0, 0], - Math.PI / 2, true, true, showArrow);
            this.leftWall.isWall = true;
            this.walls.push(this.leftWall);
            this.group.add(this.leftWall.mesh);
            this.bindWallEvents(this.leftWall);
            this.leftWall.visible = true;

        }

        if (!this.ignoreWall('right')) {

            this.rightWall = createWallFunction(rightSpecs, `${name}_right`, [- width / 2, 0, 0], Math.PI / 2, true, true, showArrow);
            this.rightWall.isWall = true;
            this.walls.push(this.rightWall);
            this.group.add(this.rightWall.mesh);
            this.bindWallEvents(this.rightWall);
            this.rightWall.visible = true;

        }
        
        if (!this.ignoreWall('front')) {

            this.frontWall = createWallFunction(frontSpecs, `${name}_front`, [0, 0, depth / 2], Math.PI, true, true, showArrow);
            this.frontWall.isWall = true;
            this.frontWall.line?.material.color.set(green);
            this.walls.push(this.frontWall);
            this.group.add(this.frontWall.mesh);
            this.bindWallEvents(this.frontWall);
            this.frontWall.visible = true;

        }

    }

    get visible() {

        return this.group.visible;

    }

    set visible(val) {

        this.group.visible = val;

    }

    get roomId() {

        return `${this.name}_id${this.sequence}`;

    }

    async init() {
        
        const insideWallsInit = this.initObjects(this.insideWalls);
        const airWallsInit = this.initObjects(this.airWalls);
        const floorsInit = this.initObjects(this.floors);
        const ceilingsInit = this.initObjects(this.ceilings);
        const insideGroupsInit = this.initObjects(this.insideGroups);
        const terrainInit = this.initObjects(this.terrains);
        
        await Promise.all(
            this.initObjects(this.walls)
            .concat(insideWallsInit, airWallsInit, floorsInit, ceilingsInit, insideGroupsInit, terrainInit)
        );

        this.initNavigationMesh();        

    }

    initObjects(objects) {

        const promises = [];

        for (let i = 0, il = objects.length; i < il; i++) {

            const obj = objects[i];

            promises.push(obj.init());

        }

        return promises;

    }

    async initNavigationMesh() {

        const { navigationMeshSrc } = this.specs;

        if (navigationMeshSrc) {

            const navModel = new GLTFModel({ name: `${this.name}_navigation_mesh`, src: navigationMeshSrc, needClone: false, receiveShadow: true, castShadow: true, needAdjustPosition: false });
            await navModel.init();
            this.navigationMesh = navModel.getChildByName('Nav_Mesh', true);

        } else {

            for (let i = 0, il = this.compounds.length; i < il; i++) {

                const compound = this.compounds[i];
                if (compound.isNavigationSceneObject) {

                    this.navigationMesh = compound.navigationMesh;
                    break;

                }

            }

        }

        // navigation mesh do not support transformation for now, so do not transform the room which contains it
        if (this.navigationMesh) {

            this.zone = `level-room:${this.name}`;
            pathfinder.setZoneData(this.zone, createZone(this.navigationMesh.geometry));

        }

    }

    bindWallEvents(wall) {

        const type = 'visibleChanged';
        const listener = (event) => {

            this.#logger.log(`${wall.name}: ${event.message}`);
            wall.setLayers(CAMERA_RAY_LAYER);
            wall.setLayers(PLAYER_CAMERA_RAY_LAYER);
            // wall.setLayers(PLAYER_CAMERA_TRANSPARENT_LAYER);
            wall.setLayers(TOFU_AIM_LAYER);
            wall.setLayers(TOFU_FOCUS_LAYER);

        };

        wall.addEventListener(type, listener);

    }

    // this is for adding additional walls from SceneBuilder
    addWalls(walls) {

        for (let i = 0, il = walls.length; i < il; i++) {

            const w = walls[i];

            this.group.add(w.mesh);

            this.walls.push(w);

            this.bindWallEvents(w);

            w.isWall = true;

            w.visible = true;

        }

    }

    addInsideWalls(walls) {

        for (let i = 0, il = walls.length; i < il; i++) {

            const w = walls[i];

            this.group.add(w.mesh);

            this.insideWalls.push(w);

            this.bindWallEvents(w);

            w.isInsideWall = true;

            w.visible = true;

        }
        
    }

    addAirWalls(walls) {

        for (let i = 0, il = walls.length; i < il; i++) {

            const w = walls[i];

            this.group.add(w.mesh);

            this.airWalls.push(w);

            this.bindWallEvents(w);

            w.isAirWall = true;

            w.visible = false;

        }
        
    }

    addFloors(floors) {

        for (let i = 0, il = floors.length; i < il; i++) {

            const f = floors[i];

            this.group.add(f.mesh);

            this.floors.push(f);

            this.bindWallEvents(f);

            f.isFloor = true;

            f.visible = true;

            // set floor collider can be checked by ray to avoid falling into ground
            // f.onSyncFinished = () => {

            //     const { physics: { collider } } = f.mesh.userData;
            //     if (collider) collider.isFloor = true;

            // }

        }

    }

    addCeilings(ceilings) {

        for (let i = 0, il = ceilings.length; i < il; i++) {

            const c = ceilings[i];

            this.group.add(c.mesh);

            this.ceilings.push(c);

            this.bindWallEvents(c);

            c.isCeiling = true;

            c.visible = true;

        }

    }

    addWaters(waters) {

        for (let i = 0, il = waters.length; i < il; i++) {

            const w = waters[i];

            if (w.isWater) {

                this.group.add(w.mesh);

                w.mesh.layers.enable(CAMERA_RAY_LAYER);

            } else if (w.isWaterCube) {

                this.group.add(w.group);

                this.waterCubes.push(w);

            }

        }

    }

    addTerrains(terrains) {

        for (let i = 0, il = terrains.length; i < il; i++) {

            const t = terrains[i];

            this.group.add(t.mesh);
            t.mesh.layers.enable(CAMERA_RAY_LAYER);
            t.mesh.layers.enable(TOFU_RAY_LAYER);
            t.mesh.layers.enable(OBSTACLE_RAY_LAYER);
            this.terrains.push(t);

        }

    }

    addGroups(groups) {

        for (let i = 0, il = groups.length; i < il; i++) {

            const g = groups[i];

            this.group.add(g.group);

            this.insideGroups.push(g);

            if (g.walls) {
                
                for (let j = 0, jl = g.walls.length; j < jl; j++) {

                    const w = g.walls[j];
                    this.insideWalls.push(w);
                    
                }
            
            }

            if (g.tops) this.tops.push(...g.tops);

            if (g.bottoms) this.bottoms.push(...g.bottoms);

            if (g.topOBBs) this.topOBBs.push(...g.topOBBs);

            if (g.bottomOBBs) this.bottomOBBs.push(...g.bottomOBBs);

            if (g.isObstacle) this.obstacles.push(g);

            if (g.isSlope) {
                
                this.slopes.push(g);
                this.slopeFaces.push(g.slope);
                this.slopeSideOBBWalls.push(...g.sideOBBWalls);
            
            };

            if (g.isRotatableLadder) {

                this.connectors.push(g);
                this.connectorFaces.push(...g.slopes);
                this.connectorSideFaces.push(...g.sideFaces);

            }

            if (g.isStairs) {

                this.stairsSides = this.stairsSides.concat(g.stepSides);
                this.stairsStepFronts.push(g.stepFront);
                this.stairsStepTops.push(g.stepTop);

            }

            if (g.cObjects) {

                for (let j = 0, jl = g.cObjects.length; j < jl; j++) {

                    const obj = g.cObjects[j];

                    this.cObjects.push(obj);

                }

            }

            if (this.physics === PHYSICS_TYPES.RAPIER && isRapierObject(g)) {

                this.compounds.push(g);

            }

            // add effect material objects
            if (g.hasEffectMaterials) {

                this._effectMaterialCompounds.push(g);

            }

        }

    }

    ignoreWall(wall) {

        const { ignoreWalls = [] } = this.specs;

        let ignore = false;

        switch (wall) {

            case 'front':
                ignore = ignoreWalls.findIndex(i => i === 0) > - 1;
                break;

            case 'back':
                ignore = ignoreWalls.findIndex(i => i === 1) > - 1;
                break;

            case 'left':
                ignore = ignoreWalls.findIndex(i => i === 2) > - 1;
                break;
            
            case 'right':
                ignore = ignoreWalls.findIndex(i => i === 3) > - 1;
                break;

        }

        return ignore;

    }

    makePlaneConfig(specs) {

        const { width, height } = specs;

        const { baseSize = height, mapRatio, lines = false } = this.specs;
        const { repeatU, repeatV, repeatModeU = REPEAT_WRAPPING, repeatModeV = REPEAT_WRAPPING } = this.specs;
        const { roughness = 1, metalness = 0 } = this.specs;

        specs.lines = lines;
        specs.roughness = roughness;
        specs.metalness = metalness;

        if (repeatU && repeatV) {

            specs.repeatU = repeatU;
            specs.repeatV = repeatV;

        } else if (mapRatio) {

            specs.repeatU = this.specs.repeatU = width / (mapRatio * baseSize);
            specs.repeatV = this.specs.repeatV = height / baseSize;

        }

        specs.repeatModeU = repeatModeU;
        specs.repeatModeV = repeatModeV;

        return specs;

    }

    setPosition(pos) {

        this.group.position.set(...pos);

        return this;

    }

    get rotationY() {

        return this.group.rotation.y;

    }

    setRotationY(y) {

        this.group.rotation.y = y;

        return this;

    }

    setLightsVisible(lightVisible = true, helperVisible = false) {

        for (let i = 0, il = this.lights.length; i < il; i++) {

            const l = this.lights[i];

            l.visible = lightVisible;

            if (l.lightHelper) l.lightHelper.visible = helperVisible;

            if (l.lightShadowCamHelper) l.lightShadowCamHelper.visible = helperVisible;
            
        }

    }

    resetDefaultWalls() {

        const { width, depth, rotationT = undefined, repeatU = undefined, repeatV = undefined } = this.specs;
        const scale = [1, 1, 1];

        if (!this.ignoreWall('front')) {

            this.frontWall.setConfig({ rotationT, repeatU, repeatV })
                .setPosition([0, 0, depth * .5])
                .setRotationY(Math.PI)
                .setScaleFullUpdate(scale)
                .syncRapierWorld();

        }

        if (!this.ignoreWall('back')) {

            this.backWall.setConfig({ rotationT, repeatU, repeatV })
                .setPosition([0, 0, - depth * .5])
                .setRotationY(0)
                .setScaleFullUpdate(scale)
                .syncRapierWorld();

        }

        if (!this.ignoreWall('left')) {

            this.leftWall.setConfig({ rotationT, repeatU, repeatV })
                .setPosition([width * .5, 0, 0])
                .setRotationY(- Math.PI * .5)
                .setScaleFullUpdate(scale)
                .syncRapierWorld();

        }

        if (!this.ignoreWall('right')) {

            this.rightWall.setConfig({ rotationT, repeatU, repeatV })
                .setPosition([- width * .5, 0, 0])
                .setRotationY(Math.PI * .5)
                .setScaleFullUpdate(scale)
                .syncRapierWorld();

        }
    }

    updateOBBnRay() {

        // this will update all children mesh matrixWorld.
        this.group.updateMatrixWorld();

        const allWalls = this.walls.concat(...this.insideWalls, ...this.airWalls);

        for (let i = 0, il = allWalls.length; i < il; i++) {

            const w = allWalls[i];

            w.updateRay(false);

            if (w.isOBB) {

                w.updateOBB(false);

            }

        }

        for (let i = 0, il = this.slopeSideOBBWalls.length; i < il; i++) {

            const s = this.slopeSideOBBWalls[i];

            s.updateOBB(false);

        }

        for (let i = 0, il = this.floors.length; i < il; i++) {

            const f = this.floors[i];

            f.updateOBB(false);

        }

        for (let i = 0, il = this.ceilings.length; i < il; i++) {

            const c = this.ceilings[i];

            c.updateOBB?.(false);

        }

        for (let i = 0, il = this.topOBBs.length; i < il; i++) {

            const t = this.topOBBs[i];

            t.updateOBB(false);

        }

        for (let i = 0, il = this.bottomOBBs.length; i < il; i++) {

            const b = this.bottomOBBs[i];

            b.updateOBB(false);

        }

        for (let i = 0, il = this.obstacles.length; i < il; i++) {

            const obs = this.obstacles[i];

            obs.updateOBBs(false, false, false);
            obs.updateRay?.(false);

        }

        for (let i = 0, il = this.slopes.length; i < il; i++) {

            const slope = this.slopes[i];

            slope.updateOBBs(false, false, false);

        }

        for (let i = 0, il = this.waterCubes.length; i < il; i++) {

            const waterCube = this.waterCubes[i];

            waterCube.updateOBBs(false, false, false);

        }

    }

    get visibleWalls() {

        if (this._visibleWalls.length === 0) {

            this._visibleWalls = this.walls.concat(...this.insideWalls);

        }

        return this._visibleWalls;

    }

    get effectMaterials() {

        if (this._effectMaterials.length === 0) {

            const effectMatWalls = this.visibleWalls.filter(wall => wall.isWall && wall.material.isEffectMaterial);
            const effectMatCeilings = this.ceilings.filter(ceiling => ceiling.material.isEffectMaterial);
            const effectMatCompounds = [];
            for (const object of this._effectMaterialCompounds) {

                effectMatCompounds.push(...object.effectMaterials);

            }

            this._effectMaterials.push(
                ...effectMatWalls.map(wall => wall.material),
                ...effectMatCeilings.map(ceiling => ceiling.material),
                ...effectMatCompounds);

        }

        return this._effectMaterials;

    }

    setEffectMaterialLevel(level) {

        for (const material of this.effectMaterials) {

            material.wrapper.levelScale = level;

        }

    }

    setEffectMaterialGui(folder) {

        this.specs.levelScale = this.specs.levelScale ?? 0;
        folder
            .add(this.specs, 'levelScale', 0, 1, .001)
            .name('effect material level')
            .listen()
            .changeFn = event => this.setEffectMaterialLevel(event.value);


        this.setEffectMaterialLevel(this.specs.levelScale);

        for (const wall of this.visibleWalls) {

            if (wall.isWall && wall.material.isEffectMaterial) {

                wall.material.wrapper.setGui(folder);

            }

        }

        for (const ceiling of this.ceilings) {

            if (ceiling.material.isEffectMaterial) {

                ceiling.material.wrapper.setGui(folder);

            }

        }

        for (const object of this._effectMaterialCompounds) {

            const objectFolder = folder.addFolder(object.name).close();
            for (const material of object.effectMaterials) {

                material.wrapper.setGui(objectFolder);

            }

        }

    }

    tick(delta, elapsed) {

        // this.#logger.log(`room tick: delta: ${delta}, elapsed: ${elapsed}`);
        
        // update walls effect materials
        for (const wall of this.visibleWalls) {

            if (wall.material.isEffectMaterial) {

                wall.material.wrapper.update(delta, elapsed);

            }

        }

        // update ceilings effect materials
        for (const ceiling of this.ceilings) {

            if (ceiling.material.isEffectMaterial) {

                ceiling.material.wrapper.update(delta, elapsed);

            }

        }

        // update compound objects effect materials
        for (const object of this._effectMaterialCompounds) {

            object.tick(delta, elapsed);

        }

    }

}

export { Room };