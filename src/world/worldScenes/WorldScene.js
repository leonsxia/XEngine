import { World } from '../World.js';
import { Camera } from '../components/cameras/Camera.js';
import { ThirdPersonCamera } from '../components/cameras/ThirdPersonCamera.js';
import { InspectorCamera } from '../components/cameras/InspectorCamera.js';
import { createScene } from '../components/scene.js';
import { WorldControls } from '../systems/Controls.js';
import { Resizer } from '../systems/Resizer.js';
import { Loop } from '../systems/Loop.js';
import { PostProcessor } from '../systems/PostProcessor.js';
import { FXAA, OUTLINE, SSAA, BLOOM, WEAPONS, CAMERAS, PHYSICS_TYPES, TONE_MAPPING } from '../components/utils/constants.js';
import { GUI_CONFIG, GUI_STRINGS } from '../systems/editor/editorConfig.js';
import Editor from '../systems/editor/Editor.js';
import UpdatableQueue from '../components/updatables/UpdatableQueue.js';
import Combat from '../components/updatables/Combat.js';
import Interaction from '../components/updatables/Interaction.js';
import AI from '../components/updatables/AI.js';
import AnimeMixer from '../components/updatables/AnimeMixer.js';
import AudioMixer from '../components/updatables/AudioMixer.js';
import EffectMixer from '../components/updatables/EffectMixer.js';
import { independence } from '../components/basic/colorBase.js';
import { InputBase } from '../systems/physicalInputs/InputBase.js';
import { pdaItemViewer } from '../systems/ItemViewer.js';
import { SimplePhysics } from '../components/physics/SimplePhysics.js';
import { RapierWorld } from '../components/physics/rapier/RapierWorld.js';
import { GLOBALS } from '../systems/globals.js';
import { toneMappingStr } from '../systems/renderer.js';
import { countObjects, systemLogger } from '../World.js';
import { loadedHDRTextures, setTextureAnisotropy } from '../systems/resources/helpers/TextureHelper.js';
import { infosDomElements } from '../systems/htmlElements.js';

// let renderTimes = 0;

class WorldScene {

    world;
    
    setup = {
        enableTPC: false,
        enableIC: false,
        scene: {
            backgroundColor: independence
        },
        enableGui: false,
        actions: [
            'start',
            'stop',
            'resetCamera',
            'focusNext',
            'resetPlayer',
            'resetScene',
            'saveScene',
            'loadScene'
        ]
    };
    name = 'default scene';

    thirdPersonCamera = null;
    inspectorCamera = null;
    defaultCamera;
    camera = null;
    scene = null;
    renderer = null;
    loop = null;
    resizer = null;
    controls = null;
    staticRendering = true;
    forceStaticRender = true;   // switch whether controls will render after control change.

    lights = {};
    shadowLightObjects = [];
    guiLightSpecs = null;

    editor = null;

    controlEventDispatcher;
    
    // updatable modules
    updatableQueue;

    physics = null;
    players = [];
    enemies = [];
    rooms = [];
    cPlanes = [];
    cObjects = [];
    airWalls = [];
    player;
    loadSequence = 0;
    showRoleSelector = false;

    showNavigationMesh = false;

    currentRoom;
    sceneObjects = [];
    pickables = [];
    entries = [];

    combat = null;
    interaction = null;
    ai = null;
    animeMixer = null;
    audioMixer = null;
    // updatable modules
    
    postProcessor;
    triTexture;
    postProcessingEnabled = false;
    postProcessOn = false;

    picker;
    enablePick = false;
    pickedObject = null;
    objectLocked = false;

    enablePlayerHealth = false;
    enableEnemyHealth = false;

    sceneBuilder;
    sceneSetup;
    sceneSetupCopy;
    sceneSavedSetup;
    jsonFileName;

    selectedTone;
    selectedToneExposure;

    textureAnisotropy;

    loaded = false;
    isRunning = false;

    #paused = true;

    constructor(specs) {

        this.world = new World();

        Object.assign(this.setup, specs);
        Object.assign(this.setup, this.world.configuration);

        const { name, scene: { backgroundColor } } = this.setup;

        this.name = name;

        this.renderer = this.world.renderer;

        this.defaultCamera = new Camera();
        this.camera = this.defaultCamera.camera;

        this.scene = createScene(backgroundColor);
        this.postProcessor = new PostProcessor(this.renderer, this.scene, this.camera);
        this.controlEventDispatcher = this.world.controlEventDispatcher;
        this.picker = this.world.worldPicker;
        this.sceneBuilder = this.world.sceneBuilder;
        this.controls = new WorldControls(this.camera, this.renderer.domElement);

        this.loop = new Loop(this.renderer);
        this.loop.setCallbackAfterTick(() => {

            this.render();

        });
        this.loop.addUpdatables(this.controls.defControl);
        // this.controls.defControl.listenToKeyEvents(window);

        this.resizer = new Resizer(this.camera, this.renderer, this.postProcessor);
        this.resizer.onResize = 
        (needRender = true) => {

            if (needRender && this.staticRendering && this.forceStaticRender) this.render();

        };

        this.controls.defControl.addEventListener('change', () => {

            // important!!! no need to render after scene start to update automatically
            // increase the performance fps
            if (this.staticRendering && this.forceStaticRender) this.render();

            // const pos = this.camera.position;
            // const tar = this.controls.defControl.target;
            // console.log(`camera position: x: ${pos.x}, y: ${pos.y}, z: ${pos.z}`);
            // console.log(`camera target: x: ${tar.x}, y: ${tar.y}, z: ${tar.z}`);

        });

        this.updatableQueue = new UpdatableQueue();

    }

    async init() {

        await this.initBasic();

        if (this.loaded) return;

        // first time loading
        const { src } = this.setup;

        await this.postProcessor.init();
        await this.sceneBuilder.buildScene({ src });

        // settings from json file
        const { 
            camera: { position = [0, 0, 0] }, defaultPlayer, resolution = 1,
            enableGui = false, enablePicker = false, enableShadow = false,
            enableTPC = false, enableIC = false, ICFollowPlayer = false,
            physics, currentRoomSequence = 0,
            toneMapping = toneMappingStr(TONE_MAPPING.AgX),
            toneMappingExposure = 1,
            postProcessing = { enable: false, bloomEnable: false },
            envHDR, anisotropy = 8
        } = this.setup;

        // set camera initial position and save the state
        this.defaultCamera.position = position;

        this.forceStaticRender = false;
        this.controls.defControl.update();
        this.forceStaticRender = true;

        this.controls.defControl.saveState();

        this.loadSequence = currentRoomSequence;

        this.renderer.toneMapping = TONE_MAPPING[toneMapping];
        this.renderer.toneMappingExposure = toneMappingExposure;
        this.selectedTone = TONE_MAPPING[toneMapping];
        this.selectedToneExposure = toneMappingExposure;

        if (envHDR?.enabled) {

            const { mapping, rotation = [0, 0, 0], intensity = 1 } = envHDR;
            this.scene.background = loadedHDRTextures[mapping];
            this.scene.backgroundRotationX = rotation[0];
            this.scene.backgroundRotationY = rotation[1];
            this.scene.backgroundRotationZ = rotation[2];
            this.scene.backgroundIntensity = intensity;

        }
        
        // set textures anisotropy
        this.changeTextureAnisotropy(anisotropy);

        // only set pixel ratio at first time
        if (this.resizer.devicePixelRatio > 1) {

            // set default scene resolution
            this.resizer.changeResolution(resolution);

        }

        // renderer shadow enable
        this.renderer.shadowMap.enabled = enableShadow;

        // picker
        if (enablePicker) {

            this.picker.setup(this);

        }

        // physics
        if (physics === PHYSICS_TYPES.SIMPLE) {

            this.physics = new SimplePhysics(this.players, this.enemies);

        } else if (physics === PHYSICS_TYPES.RAPIER) {

            this.physics = new RapierWorld({
                players: this.players, enemies: this.enemies, attachTo: this
            });

        }
        this.updatableQueue.add(this.physics);

        // ai
        this.ai = new AI(this.players, this.enemies);
        this.ai.attachTo = this;
        this.updatableQueue.add(this.ai);

        // combat
        this.combat = new Combat(this.players, this.enemies);
        this.combat.attachTo = this;
        this.updatableQueue.add(this.combat);

        // interaction
        this.interaction = new Interaction(this.players);
        this.interaction.attachTo = this;
        this.interaction.delegates.changeRoom = this.changeRoom.bind(this);
        this.interaction.delegates.changeCamera = this.changeCamera.bind(this);
        this.interaction.delegates.beforeEntryChanged = this.beforeEntryChanged.bind(this);
        this.interaction.delegates.afterEntryChanged = this.afterEntryChanged.bind(this);
        this.updatableQueue.add(this.interaction);

        // anime mixer
        this.animeMixer = new AnimeMixer(this.players, this.enemies);
        this.animeMixer.attachTo = this;
        
        this.updatableQueue.add(this.animeMixer);

        // effect mixer
        this.effectMixer = new EffectMixer(this);
        this.updatableQueue.add(this.effectMixer);

        // audio mixer
        this.audioMixer = new AudioMixer(this.players, this.enemies);
        this.audioMixer.attachTo = this;
        this.updatableQueue.add(this.audioMixer);
        
        this.loop.addUpdatables(this.updatableQueue);

        // initialize player
        // no need to render at this time, so the change event of control won't do the rendering.
        {

            this.changeCharacter(defaultPlayer, false);

            for (let i = 0, il = this.players.length; i < il; i++) {

                const player = this.players[i];
                if (player.isCustomizedCombatTofu) {

                    player.on('beforeCollisonBoxChanged', () => {

                        this.onBeforePlayerCBoxChanged(player);

                    });

                    player.on('collisionBoxChanged', () => {

                        this.onPlayerCBoxChanged(player);

                    });

                    player.pda.onVisibleChanged.push((val) => {

                        if (val) {

                            this.pause();
                            // pass stats from editor to item viewer
                            player.pda.stats = this.editor.guiMaker.stats;

                        } else {
                            // restor stats from item viewer to current scene
                            this.unpause();

                        }

                    });

                    player.pda.onInventoryItemChanged.push((item) => {

                        this.updatePickableItem(item);

                    });

                    const pickedItems = this.pickables.filter(p => p.isPicked && p.belongTo === player.name);
                    for (let j = 0, jl = pickedItems.length; j < jl; j++) {

                        const item = pickedItems[j];
                        player.addPickableItem(item);

                    }

                    if (player.name !== defaultPlayer) {

                        player.isActive = false;

                    }

                    // update player HP state
                    const { currentHP } = this.sceneSetupCopy.players.find(e => e.name === player.name);
                    if (currentHP !== undefined) {

                        player.currentHP = currentHP;

                    }

                    // player deactivated events
                    player.on('deactivated', () => {

                        for (let j = 0, jl = this.enemies.length; j < jl; j++) {

                            const enemy = this.enemies[j];
                            enemy.removeInSightTarget(player);

                        }

                    });

                }

            }

        }

        // initialize enemies
        {

            for (let i = 0, il = this.enemies.length; i < il; i++) {

                const enemy = this.enemies[i];

                if (enemy.isActive) {

                    enemy.on('beforeCollisonBoxChanged', () => {

                        this.onBeforeEnemyCBoxChanged(enemy);

                    });

                    enemy.on('collisionBoxChanged', () => {

                        this.onEnemyCBoxChanged(enemy);

                    });

                }

                // enemy disposed events
                enemy.on('disposed', () => {

                    for (let j = 0, jl = this.players.length; j < jl; j++) {

                        const player = this.players[j];
                        player.onTargetDisposed(enemy);

                    }

                });

                // enemy deactivated events
                enemy.on('deactivated', () => {

                    for (let j = 0, jl = this.players.length; j < jl; j++) {

                        const player = this.players[j];
                        player.removeInSightTarget(enemy);

                    }

                });

                // update enemy HP state
                const { currentHP } = this.sceneSetupCopy.enemies.find(e => e.name === enemy.name);
                if (currentHP !== undefined) {

                    enemy.currentHP = currentHP;

                }

            }

        }

        // initialize pickables
        {

            this.switchPickableEvents(true);

        }

        // initialize entries
        {

            this.switchEntryEvents(true);

        }

        // setup cameras, must after player setup complete
        if (enableTPC) {

            this.thirdPersonCamera = new ThirdPersonCamera({ defaultCamera: this.defaultCamera, attachTo: this });
            this.thirdPersonCamera.setup({ player: this.player, control: this.controls.defControl });
            this.switchTpcEvents(true);

        }

        if (enableIC) {

            this.inspectorCamera = new InspectorCamera({ defaultCamera: this.defaultCamera, ICFollowPlayer, attachTo: this, });
            this.inspectorCamera.setup({ player: this.player, control: this.controls.defControl, rooms: this.rooms });

        }        

        // role selector
        this.showRoleSelector = true;        

        // Gui setup
        if (enableGui) {

            const leftActions = { actions: {} };
            const { actions } = this.setup;

            actions.forEach(act => {

                if (act === 'resetPlayer') {

                    leftActions.actions[act] = this.resetCurrentPlayer.bind(this);

                } else if (act === 'resetCamera') {

                    leftActions.actions[act] = this.resetCamera.bind(this, false);

                } else if (act === 'focusNext') {

                    leftActions.actions[act] = this.focusNext.bind(this, false);

                } else if (act === 'moveCamera') {

                    leftActions.actions[act] = this.moveCamera.bind(this, false);

                } else {

                    leftActions.actions[act] = this[act].bind(this);

                }

            });

            // setup editor
            this.editor = new Editor(this).suspend();
            this.controls.initPanels(this.editor.guiMaker);

        }

        // post processor
        this.enablePostEffect(postProcessing.enable ? GUI_STRINGS.enable : GUI_STRINGS.disable);
        // bloom must set after gui setup, bloomStrength and bloomRadius will be initialized in the gui setup
        this.enableBloom(postProcessing.bloomEnable ? GUI_STRINGS.enable : GUI_STRINGS.disable);

        this.showCPlaneLines(false);
        this.showCPlaneArrows(false);

        this.loaded = true;

    }

    async initBasic() {

        const { enablePicker = false, enableShadow = false } = this.setup;        

        const { updatables } = this.loop;
        const tpcIdx = updatables.findIndex(f => f === this.thirdPersonCamera);
        const icIdx = updatables.findIndex(f => f === this.inspectorCamera);

        // set current global physics to loaded scene physics type
        const { physics } = this.setup;
        GLOBALS.CURRENT_PHYSICS = physics;

        if (tpcIdx == - 1 && icIdx == - 1) {

            this.controls.enableDefControl();

        } else if (tpcIdx !== - 1) {

            this.thirdPersonCamera.connect();

        }

        this.sceneBuilder.worldScene = this;
        
        if (this.loaded) {

            // set shadow and picker everytime load this scene, but not first time loading
            this.renderer.shadowMap.enabled = enableShadow;

            if (enablePicker) {

                this.picker.setup(this);

            }

            // set tone mapping to current selected
            this.renderer.toneMapping = this.selectedTone;
            this.renderer.toneMappingExposure = this.selectedToneExposure;

            if (this.textureAnisotropy !== this.world.customized.currentTextureAnisotropy) {

                this.changeTextureAnisotropy(this.textureAnisotropy);

            }

            this.switchEvents(true);

            const changeAnisotropyPromise = new Promise((resolve, reject) => {

                try {

                    if (infosDomElements) infosDomElements.msg.textContent = 'updating textures...'; 

                    setTimeout(() => {

                        /**
                         * render will cost time when anisotropy changed
                         * so make sure this operation is captured
                         */                        
                        this.render();
                        console.log('anisotropy changed');
                        resolve(this.textureAnisotropy);

                    }, 50);

                } catch (e) {

                    reject(e);

                }

            });

            await changeAnisotropyPromise;
            console.log('anisotropy done');

        }

        this.isRunning = true;

    }

    get isPdaOn() {

        return this.player?.pda?.visible ? true : false;

    }

    render() {

        // console.log(++renderTimes);
        if (this.postProcessingEnabled) {

            this.postProcessor.render();

        } else {

            this.renderer.render(this.scene, this.camera);
        
        }

    }

    start() {

        this.disablePlayerPda();
        this.staticRendering = false;
        this.controls.initPreCoordinates();
        this.controls.setDamping(true, 0.1); // default damping factor 0.05
        this.loop.start(this.editor.guiMaker.stats);
        this.#paused = false;

    }

    stop(setPause = true) {

        this.disablePlayerPda();
        this.staticRendering = true;
        this.controls.setDamping(false);
        this.loop.stop();
        if (setPause) this.#paused = true;

        this.stopAudio();

    }

    pause() {

        this.loop.stop();
        this.pauseAudio();
        this.staticRendering = true;

    }

    unpause() {

        this.loop.start(this.editor.guiMaker.stats);
        this.unpauseAudio();
        this.staticRendering = false;

    }

    stopAudio() {

        this.player?.DAW?.stopAll();

        for (let i = 0, il = this.enemies.length; i < il; i++) {

            const enemy = this.enemies[i];
            enemy.DAW?.stopAll();

        }

    }

    pauseAudio() {

        this.player?.DAW?.pauseAll();

        for (let i = 0, il = this.enemies.length; i < il; i++) {

            const enemy = this.enemies[i];
            enemy.DAW?.pauseAll();

        }

    }

    unpauseAudio() {

        this.player?.DAW?.unpauseAll();

        for (let i = 0, il = this.enemies.length; i < il; i++) {

            const enemy = this.enemies[i];
            enemy.DAW?.unpauseAll();

        }

    }

    isScenePaused() {

        return this.#paused;

    }

    enablePostProcessing(enable) {

        this.postProcessingEnabled = enable;

    }

    setEffect(type, specs) {

        this.postProcessor.setEffectPass(type, specs);
        
    }

    moveCamera(forceStaticRender = true) {

        const moveDist = 5;

        if (this.staticRendering) {

            if (!forceStaticRender) this.forceStaticRender = false;
            this.controls.moveCameraStatic(moveDist);
            if (!forceStaticRender) this.forceStaticRender = true;

        } else if (this.loop.updatables.find(f => f === this.controls.defControl)) {

            this.controls.moveCamera(moveDist);

        }

    }

    resetCamera(forceStaticRender = true) {

        if (!forceStaticRender) this.forceStaticRender = false;
        this.controls.resetCamera();
        if (!forceStaticRender) this.forceStaticRender = true;

    }

    // deprecated
    reset() {

        // renderTimes = 0;
        this.disablePlayerPda();
        this.stop();

        this.renderer.shadowMap.enabled = false;

        // no need to render at this time.
        this.resetCamera(false);

        this.loadSequence = -1;

        // no need to render at this time too.
        this.focusNext(false);

        // clear picker object
        this.pickedObject = null;
        this.picker.reset();
        this.postProcessor.clearOutlineObjects();

        this.editor?.reset();

        this.switchEvents(false);

        // must disable default orbit control after gui reest, 
        // the gui will disable all cameras which will enable default camera again
        this.controls.enableDefControl(false);

        if (this.thirdPersonCamera.enabled) this.thirdPersonCamera.disconnect();

    }

    suspend() {

        this.disablePlayerPda();
        this.stop();

        this.renderer.shadowMap.enabled = false;

        this.clearPicking();

        this.picker.reset();

        this.editor?.suspend();

        this.switchEvents(false);

        // must disable current scene default control, otherwise it will jump backward to last scene
        this.controls.enableDefControl(false);

        if (this.thirdPersonCamera?.enabled)
            this.thirdPersonCamera.disconnect();

        this.isRunning = false;

    }

    changeRoom(roomSequence) {

        const { allPlayerPos } = this.setup;
        const targetRoom = this.rooms.find(r => r.sequence === roomSequence);

        this.loadSequence = roomSequence;

        if (!targetRoom) return;

        this.currentRoom = targetRoom;
        this.physics.initPhysics(this.currentRoom);

        if (this.physics.isRapierWorld)
            this.physics.updateCharacterController({ playerMaxClimbAngle: this.currentRoom.specs.playerMaxClimbAngle });

        this.updatePickables();

        this.ai.resetCachedRoomObjects();

        for (let i = 0, il = this.rooms.length; i < il; i++) {

            const room = this.rooms[i];

            if (i === roomSequence) {

                room.setLightsVisible(true);
                room.visible = true;

            } else {

                room.setLightsVisible(false);
                room.visible = false;

            }

        }

        this.showNavMesh(this.showNavigationMesh ? GUI_STRINGS.show : GUI_STRINGS.hide);

        if (this.player) {

            this.player.updateRoomInfo?.(this.currentRoom);
            this.player.setPosition(allPlayerPos[roomSequence], true);
            this.player.clearInSightTargets();
            /*
                due to die action will set `isActive` to false, 
                for temporary update, it will be reset after next step
            */
            this.player.isActive = true;
            this.physics.addActivePlayers(this.player.name);

        }

        this.thirdPersonCamera?.updateObjectsNeedChecked();

        this.updateEnemies();

        this.loop.reset();

        const { objects, vertices, triangles } = countObjects(this.scene, { visibleOnly: true });
        systemLogger.log(`visible objects in room: "${this.currentRoom.name}": ${objects}, vertices: ${vertices}, triangles: ${triangles}`);

    }

    changeCamera(roomSequence) {

        const { allTargets, allCameraPos } = this.setup;
        this.controls.defControl.target.copy(allTargets[roomSequence]);
        this.camera.position.copy(allCameraPos[roomSequence]);
        this.controls.defControl.update();

    }

    beforeEntryChanged(onComplete) {
        
        // this.scene.add(this.world.screenMask.mesh);
        this.stop(false);
        this.world.screenMask.screenMaskFadeIn(null, () => {

            onComplete?.();
        
        });

    }

    afterEntryChanged() {
        
        this.render();
        this.loop.tick();
        this.world.screenMask.screenMaskFadeOut(() => this.render(), () => {

            // this.world.screenMask.mesh.removeFromParent();
            this.start();

        });

    }

    focusNext(forceStaticRender = true) {

        this.clearPicking();

        this.focusNextProcess(forceStaticRender);

        this.changeRoom(this.loadSequence);

    }

    focusNextProcess(forceStaticRender = true) {

        const { allTargets, allCameraPos } = this.setup;

        this.loadSequence = ++this.loadSequence % allTargets.length;        

        if (this.staticRendering) {

            if (!forceStaticRender) this.forceStaticRender = false;
            this.controls.focusNext(
                allTargets[this.loadSequence],
                allCameraPos[this.loadSequence],
                true
            );
            if (!forceStaticRender) this.forceStaticRender = true;

        } else if (this.loop.updatables.find(f => f === this.controls.defControl)) {

            if (this.loadSequence === 0) { // move to first position

                this.controls.focusNext(allTargets[0], allCameraPos[0]);

            } else { // move to next position

                this.controls.focusNext(
                    allTargets[this.loadSequence],
                    allCameraPos[this.loadSequence]
                );

            }

        }

    }

    dispose() {
        // this.#renderer.dispose();
        // this.#renderer.forceContextLoss();
    }

    /**
     * Events
     */
    subscribeEvents(obj, controlType) {

        const actionTypes = this.controlEventDispatcher.getActionTypes(controlType);

        for (let i = 0, il = actionTypes.length; i < il; i++) {

            const action = actionTypes[i];

            const callback = obj[action];

            if (callback) {

                const subscriber = {
                    subscriber: obj,
                    scene: this.name,
                    callback: callback
                }

                this.controlEventDispatcher.subscribe(controlType, action, subscriber);

            }

        }

    }

    unsubscribeEvents(obj, controlType) {

        const actionTypes = this.controlEventDispatcher.getActionTypes(controlType);

        for (let i = 0, il = actionTypes.length; i < il; i++) {

            const action = actionTypes[i];

            const callback = obj[action];

            if (callback) {

                const subscriber = {
                    subscriber: obj,
                    scene: this.name,
                    callback: callback
                }

                this.controlEventDispatcher.unsubscribe(controlType, action, subscriber);

            }

        }

    }

    switchPickableEvents(on) {

        const eventFunc = on ? this.subscribeEvents : this.unsubscribeEvents;
        for (let i = 0, il = this.pickables.length; i < il; i++) {

            const pickableItem = this.pickables[i];
            eventFunc.call(this, pickableItem, InputBase.CONTROL_TYPES.XBOX_CONTROLLER);

        }

    }

    switchEntryEvents(on) {

        const eventFunc = on ? this.subscribeEvents : this.unsubscribeEvents;
        for (let i = 0, il = this.entries.length; i < il; i++) {

            const entry = this.entries[i];
            eventFunc.call(this, entry, InputBase.CONTROL_TYPES.XBOX_CONTROLLER);

        }

    }

    switchTpcEvents(on) {

        const { enableTPC } = this.setup;
        if (enableTPC) {

            const eventFunc = on ? this.subscribeEvents : this.unsubscribeEvents;
            eventFunc.call(this, this.thirdPersonCamera, InputBase.CONTROL_TYPES.XBOX_CONTROLLER);
            eventFunc.call(this, this.thirdPersonCamera, InputBase.CONTROL_TYPES.TPC);

        }

    }

    switchPlayerEvents(on) {

        if (this.player) {

            const eventFunc = on ? this.subscribeEvents : this.unsubscribeEvents;
            eventFunc.call(this, this.player, this.setup.moveType);
            eventFunc.call(this, this.player, InputBase.CONTROL_TYPES.MOUSE);
            
            if (this.player.pda) {

                eventFunc.call(this, this.player.pda, InputBase.CONTROL_TYPES.PDA);
                eventFunc.call(this, this.player.pda, InputBase.CONTROL_TYPES.XBOX_CONTROLLER);
                eventFunc.call(this, this.player.pda, InputBase.CONTROL_TYPES.MOUSE);

            }

        }

    }
    
    switchEvents(on) {
    
        this.switchPickableEvents(on);
        this.switchEntryEvents(on);
        this.switchTpcEvents(on);
        this.switchPlayerEvents(on);

    }
    
    changeResolution(ratio) {

        this.resizer.changeResolution(ratio);
        pdaItemViewer._resizer.changeResolution(ratio);

    }

    changeScreenAspect(size) {

        this.resizer.changeScreenAspect(size);
        pdaItemViewer._resizer.changeScreenAspect(size);

    }

    changeToneMapping(tone) {

        this.selectedTone = tone;

    }

    changeToneExposure(exposure) {

        this.selectedToneExposure = exposure;

    }

    changeCharacter(name, forceStaticRender = true) {

        let firstLoad = true;

        // player should have boundingBox and boundingBoxHelper.
        const find = this.players.find(p => p.name === name);

        if (find) {

            if (this.player) {

                firstLoad = false;

                this.player.isActive = false;
                this.player.trigger('deactivated');

                // remove old player.
                const cmdHide = 'hide';
                this.showPlayerBBHelper(cmdHide)
                    .showPlayerBB(cmdHide)
                    .showPlayerBBW(cmdHide)
                    .showPlayerBF(cmdHide)
                    .showPlayerCBox(cmdHide)
                    .showPlayerCBoxArrows(cmdHide)
                    .showPlayerPushingBox(cmdHide)
                    .showPlayerArrows(cmdHide)
                    .showPlayerNavigationArrow(cmdHide)
                    .showPlayerSkeleton(cmdHide);

                this.physics.removeActivePlayers(this.player.name);
                this.scene.remove(this.player.group);
                this.player.DAW?.stopAll();

                this.disablePlayerPda();
                this.switchPlayerEvents(false);

                const oldPlayerBoxHelper = this.scene.getObjectByName(this.player.boundingBoxHelper.name);
                if (oldPlayerBoxHelper)
                    this.scene.remove(oldPlayerBoxHelper);

            }

            this.player = find;

            this.player.showHealth(this.enablePlayerHealth);

            --this.loadSequence;
            // 'changeRoom' will add player to physics back and set 'isActive' to true
            this.focusNext(forceStaticRender);

            this.scene.add(this.player.group);

            if (!firstLoad) {

                this.thirdPersonCamera?.changePlayer(this.player);
                this.inspectorCamera?.changePlayer(this.player);
                
            }

            this.switchPlayerEvents(true);

            // update gui display
            this.editor?.guiMaker.updateControlDisplay(
                this.editor.guiMaker.controllers[GUI_CONFIG.PANEL_TITLES.MENU].ctl_selectRole_role,
                'Role',
                this.player.name
            );

        }

    }

    updateEnemies() {

        for (let i = 0, il = this.enemies.length; i < il; i++) {

            const enemy = this.enemies[i];
            if (enemy.disposed) continue;
            
            if (enemy.currentRoom === this.currentRoom.name) {

                /*
                    due to die action will set `isActive` to false, 
                    for temporary update, it will be reset after next step
                */
                enemy.isActive = true;
                this.physics.addActiveEnemies(enemy.name);

                this.scene.add(enemy.group);

                if (enemy._showBBHelper) {

                    this.scene.add(enemy.boundingBoxHelper);

                }

            } else {

                this.physics.removeActiveEnemies(enemy.name);
                this.scene.remove(enemy.group);
                enemy.isActive = false;
                enemy.clearInSightTargets();
                enemy.DAW.stopAll();

                const oldBoxHelper = this.scene.getObjectByName(enemy.boundingBoxHelper.name);
                if (oldBoxHelper) this.scene.remove(oldBoxHelper);

            }

        }

    }

    resetCurrentPlayer() {

        if (this.player) {
            
            this.resetCharacter();
            this.player.resetHealth();
            this.player.setRotation([0, 0, 0]);

        }

    }

    resetCharacter() {
        
        if (this.player) {

            const { allPlayerPos } = this.setup;
            this.player.setPosition(allPlayerPos[this.loadSequence], true);
            // this.player.resetFallingState?.();
            // this.player.resetHealth();
            // this.player.resetAnimation?.();
            this.player.clearInSightTargets();
            this.player.reloadAllWeapons?.();
            this.player.setAllBoundingBoxLayers(true);
            this.player.DAW?.stopAll();

        }

    }

    resetEnemies() {

        for (let i = 0, il = this.enemies.length; i < il; i++) {

            const enemy = this.enemies[i];
            enemy.resetFallingState();
            // enemy.resetHealth();
            // enemy.resetAnimation();
            enemy.clearInSightTargets();
            enemy.setAllBoundingBoxLayers(true);
            enemy.DAW?.stopAll();
        }

    }

    disablePlayerPda() {

        if (this.player?.pda?.visible) this.player.pda.visible = false;

    }

    updatePlayerInventoryItems() {

        for (let i = 0, il = this.players.length; i < il; i++) {

            const player = this.players[i];
            if (player.isCombatPlayer) {

                player.pda.inventory.clearSlots();
                for (let j = 0, jl = this.pickables.length; j < jl; j++) {

                    const item = this.pickables[j];
                    if (item.isPicked && item.belongTo === player.name) {

                        player.addPickableItem(item);

                    }

                }

            }

        }

    }

    updatePickableItem(item) {

        this.physics.setScenePickables(item);
        this.setPickableItemVisible(item);

    }

    updatePickables() {

        for (let i = 0, il = this.pickables.length; i < il; i++) {

            const item = this.pickables[i];
            this.updatePickableItem(item);

        }

    }

    setPickableItemVisible(item) {

        if (!item.available || item.currentRoom !== this.currentRoom.name || item.isPicked) {

            item.setModelVisible(false);

        } else {

            item.setModelVisible(true);

        }

    }

    resetScene() {

        this.sceneBuilder.resetScene();

    }

    saveScene() {

        this.sceneBuilder.saveScene();

    }

    loadScene() {

        this.sceneBuilder.loadScene();

    }

    switchPlayerHealth() {

        this.enablePlayerHealth = !this.enablePlayerHealth;
        this.player.showHealth(this.enablePlayerHealth);        

    }

    switchEnemyHealth() {

        this.enableEnemyHealth = !this.enableEnemyHealth;
        for (let i = 0, il = this.enemies.length; i < il; i++) {

            const enemy = this.enemies[i];
            if (enemy.disposed) continue;
            enemy.showHealth(this.enableEnemyHealth);

        }

    }

    showPlayerBBHelper(show) {

        if (!this.player || !this.player.boundingBoxHelper) return this;

        const s = show === GUI_STRINGS.show;

        if (s) {

            this.scene.add(this.player.boundingBoxHelper);
            if (Object.prototype.hasOwnProperty.call(this.player, '_showBBHelper')) this.player._showBBHelper = s;


        } else {

            this.scene.remove(this.player.boundingBoxHelper);
            if (Object.prototype.hasOwnProperty.call(this.player, '_showBBHelper')) this.player._showBBHelper = s;

        }

        // update gui display
        this.editor?.guiMaker.updateControlDisplay(
            this.editor.guiMaker.controllers[GUI_CONFIG.PANEL_TITLES.MENU].ctl_player_bbhelper,
            'BBHelper',
            show
        );

        return this;

    }

    showPlayerBB(show) {

        if (!this.player || !this.player.boundingBoxMesh) return this;

        const s = show === GUI_STRINGS.show;

        this.player.showBB(s);

        // update gui display
        this.editor?.guiMaker.updateControlDisplay(
            this.editor.guiMaker.controllers[GUI_CONFIG.PANEL_TITLES.MENU].ctl_player_bb,
            'BB',
            show
        );

        return this;

    }

    showPlayerBBW(show) {

        if (!this.player || !this.player.boundingBoxWireMesh) return this;

        const s = show === GUI_STRINGS.show;

        this.player.showBBW(s);

        // update gui display
        this.editor?.guiMaker.updateControlDisplay(
            this.editor.guiMaker.controllers[GUI_CONFIG.PANEL_TITLES.MENU].ctl_player_bbw,
            'BBW',
            show
        );

        return this;

    }

    showPlayerBF(show) {

        if (!this.player) return this;

        const s = show === GUI_STRINGS.show;

        this.player.showBF(s);

        // update gui display
        this.editor?.guiMaker.updateControlDisplay(
            this.editor.guiMaker.controllers[GUI_CONFIG.PANEL_TITLES.MENU].ctl_player_bf,
            'BF',
            show
        );

        return this;

    }

    showPlayerCBox(show) {

        if (!this.player) return this;

        const s = show === GUI_STRINGS.show;

        this.player.showCollisionBox(s);

        // update gui display
        this.editor?.guiMaker.updateControlDisplay(
            this.editor.guiMaker.controllers[GUI_CONFIG.PANEL_TITLES.MENU].ctl_player_cbox,
            'CBox',
            show
        );

        return this;

    }

    onBeforePlayerCBoxChanged(player) {

        if (!player._showCBoxArrows) return;

        for (let i = 0, il = player.walls.length; i < il; i++) {

            const wall = player.walls[i];
            if (wall.leftArrow) this.scene.remove(wall.leftArrow);
            if (wall.rightArrow) this.scene.remove(wall.rightArrow);

        }

    }

    onPlayerCBoxChanged(player) {

        if (!player._showCBoxArrows) return;

        for (let i = 0, il = player.walls.length; i < il; i++) {

            const wall = player.walls[i];
            if (wall.leftArrow) this.scene.add(wall.leftArrow);
            if (wall.rightArrow) this.scene.add(wall.rightArrow);

        }

    }

    showPlayerCBoxArrows(show) {

        if (!this.player || !this.player.isCustomizedCombatTofu) return this;

        const s = show === GUI_STRINGS.show;
        
        if (s) {

            this.player.showCollisionBoxArrows(s);
            this.onPlayerCBoxChanged(this.player);

        } else {

            this.onBeforePlayerCBoxChanged(this.player);
            this.player.showCollisionBoxArrows(s);

        }

        // update gui display
        this.editor?.guiMaker.updateControlDisplay(
            this.editor.guiMaker.controllers[GUI_CONFIG.PANEL_TITLES.MENU].ctl_player_cbox_arrows,
            'CBoxArrows',
            show
        );

        return this;

    }

    showPlayerPushingBox(show) {

        if (!this.player || !this.player.showPushingBox) return this;

        const s = show === GUI_STRINGS.show;

        this.player.showPushingBox(s);

        // update gui display
        this.editor?.guiMaker.updateControlDisplay(
            this.editor.guiMaker.controllers[GUI_CONFIG.PANEL_TITLES.MENU].ctl_player_pushing_box,
            'PushingBox',
            show
        );

        return this;

    }

    showPlayerArrows(show) {

        if (!this.player || !this.player.hasRays) return this;

        const s = show === GUI_STRINGS.show;

        if (s) {

            this.scene.add(this.player.leftArrow);
            this.scene.add(this.player.rightArrow);
            this.scene.add(this.player.backLeftArrow);
            this.scene.add(this.player.backRightArrow);
            this.scene.add(this.player.centerArrow);
            this.scene.add(this.player.aimArrow);

        } else {

            this.scene.remove(this.player.leftArrow);
            this.scene.remove(this.player.rightArrow);
            this.scene.remove(this.player.backLeftArrow);
            this.scene.remove(this.player.backRightArrow);
            this.scene.remove(this.player.centerArrow);
            this.scene.remove(this.player.aimArrow);

        }

        // update gui display
        this.editor?.guiMaker.updateControlDisplay(
            this.editor.guiMaker.controllers[GUI_CONFIG.PANEL_TITLES.MENU].ctl_player_raycaster_arrows,
            'Arrows',
            show
        );

        return this;

    }

    showPlayerNavigationArrow(show) {

        if (!this.player || !this.player.hasRays) return this;

        const s = show === GUI_STRINGS.show;

        if (s) {

            this.scene.add(this.player.navigationArrow);

        } else {

            this.scene.remove(this.player.navigationArrow);

        }

        // update gui display
        this.editor?.guiMaker.updateControlDisplay(
            this.editor.guiMaker.controllers[GUI_CONFIG.PANEL_TITLES.MENU].ctl_player_navigation_arrow,
            'NavigationArrow',
            show
        );

        return this;

    }

    showPlayerSkeleton(show) {

        if (!this.player.gltf?.skeleton) return this;

        const s = show === GUI_STRINGS.show;

        if (s) {

            this.scene.add(this.player.gltf.skeleton);

        } else {

            this.scene.remove(this.player.gltf.skeleton);

        }

        this.player.showSkeleton(s);

        // update gui display
        this.editor?.guiMaker.updateControlDisplay(
            this.editor.guiMaker.controllers[GUI_CONFIG.PANEL_TITLES.MENU].ctl_player_skeleton,
            'Skeleton',
            show
        );

        return this;

    }

    showEnemyBBHelper(show) {

        const s = show === GUI_STRINGS.show;

        for (let i = 0, il = this.enemies.length; i < il; i++) {

            const enemy = this.enemies[i];

            if (enemy.disposed) continue;

            if (s) {

                this.scene.add(enemy.boundingBoxHelper);                

            } else {

                this.scene.remove(enemy.boundingBoxHelper);

            }

            enemy._showBBHelper = s;

        }

        return this;

    }

    showEnemyBB(show) {

        const s = show === GUI_STRINGS.show;

        for (let i = 0, il = this.enemies.length; i < il; i++) {

            const enemy = this.enemies[i];

            if (enemy.disposed) continue;

            enemy.showBB(s);

        }

        return this;

    }

    showEnemyBBW(show) {

        const s = show === GUI_STRINGS.show;

        for (let i = 0, il = this.enemies.length; i < il; i++) {

            const enemy = this.enemies[i];

            if (enemy.disposed) continue;

            enemy.showBBW(s);

        }

        return this;

    }

    showEnemyBF(show) {

        const s = show === GUI_STRINGS.show;

        for (let i = 0, il = this.enemies.length; i < il; i++) {

            const enemy = this.enemies[i];

            if (enemy.disposed) continue;

            enemy.showBF(s);

        }

        return this;

    }

    showEnemyCBox(show) {

        const s = show === GUI_STRINGS.show;

        for (let i = 0, il = this.enemies.length; i < il; i++) {

            const enemy = this.enemies[i];

            if (enemy.disposed) continue;

            enemy.showCollisionBox(s);

        }

        return this;

    }

    onBeforeEnemyCBoxChanged(enemy) {

        if (!enemy._showCBoxArrows) return;

        for (let i = 0, il = enemy.walls.length; i < il; i++) {

            const wall = enemy.walls[i];
            if (wall.leftArrow) this.scene.remove(wall.leftArrow);
            if (wall.rightArrow) this.scene.remove(wall.rightArrow)

        }

    }

    onEnemyCBoxChanged(enemy) {            

        if (!enemy._showCBoxArrows) return;

        enemy.updateWalls();

        for (let i = 0, il = enemy.walls.length; i < il; i++) {

            const wall = enemy.walls[i];
            if (wall.leftArrow) this.scene.add(wall.leftArrow);
            if (wall.rightArrow) this.scene.add(wall.rightArrow);

        }

    }    

    showEnemyCBoxArrows(show) {

        const s = show === GUI_STRINGS.show;

        for (let i = 0, il = this.enemies.length; i < il; i++) {

            const enemy = this.enemies[i];

            if (enemy.disposed) continue;
            
            if (s) {

                enemy.showCollisionBoxArrows(s);
                this.onEnemyCBoxChanged(enemy);

            } else {

                this.onBeforeEnemyCBoxChanged(enemy);
                enemy.showCollisionBoxArrows(s);

            }

        }

        return this;

    }

    showEnemyPushingBox(show) {

        const s = show === GUI_STRINGS.show;

        for (let i = 0, il = this.enemies.length; i < il; i++) {

            const enemy = this.enemies[i];

            if (enemy.disposed) continue;

            enemy.showPushingBox(s);

        }

        return this;

    }

    showEnemyArrows(show) {

        const s = show === GUI_STRINGS.show;

        for (let i = 0, il = this.enemies.length; i < il; i++) {

            const enemy = this.enemies[i];

            if (enemy.disposed) continue;

            if (s) {

                this.scene.add(enemy.leftArrow);
                this.scene.add(enemy.rightArrow);
                this.scene.add(enemy.backLeftArrow);
                this.scene.add(enemy.backRightArrow);
                this.scene.add(enemy.centerArrow);

            } else {

                this.scene.remove(enemy.leftArrow);
                this.scene.remove(enemy.rightArrow);
                this.scene.remove(enemy.backLeftArrow);
                this.scene.remove(enemy.backRightArrow);
                this.scene.remove(enemy.centerArrow);

            }

        }

        return this;

    }

    showEnemyNavigationArrow(show) {

        const s = show === GUI_STRINGS.show;

        for (let i = 0, il = this.enemies.length; i < il; i++) {

            const enemy = this.enemies[i];

            if (enemy.disposed) continue;

            if (s) {

                this.scene.add(enemy.navigationArrow);
                this.scene.add(enemy.focusArrow);

            } else {

                this.scene.remove(enemy.navigationArrow);
                this.scene.remove(enemy.focusArrow);

            }

        }

        return this;

    }

    showEnemyPathHelper(show) {

        const s = show === GUI_STRINGS.show;

        for (let i = 0, il = this.enemies.length; i < il; i++) {

            const enemy = this.enemies[i];

            if (enemy.disposed || !enemy.pathHelper) continue;

            if (s) {

                this.scene.add(enemy.pathHelper);

            } else {

                this.scene.remove(enemy.pathHelper);

            }

        }

        return this;

    }

    showEnemySkeleton(show) {

        const s = show === GUI_STRINGS.show;

        for (let i = 0, il = this.enemies.length; i < il; i++) {

            const enemy = this.enemies[i];

            if (enemy.disposed || !enemy.gltf?.skeleton) continue;

            if (s) {

                this.scene.add(enemy.gltf.skeleton);

            } else {

                this.scene.remove(enemy.gltf.skeleton);

            }

            enemy.showSkeleton(s);

        }

        return this;

    }

    armWeapon(name) {

        if (!this.player.isCombatPlayer || this.player.attacking) {

            this.editor.lockWeapons = true;
            return;
        
        }

        this.editor.lockWeapons = false;

        switch(name) {

            case WEAPONS.PISTOL1:

                {
                    const weapon = this.player.weapons.find(w => w.weaponType === WEAPONS.PISTOL1);

                    if (!this.player.armedWeapon || this.player.armedWeapon !== weapon) {

                        this.player.armWeapon(weapon);

                    } else {

                        this.player.armWeapon(null);

                    }
                }

                break;

            case WEAPONS.GLOCK:

                {
                    const weapon = this.player.weapons.find(w => w.weaponType === WEAPONS.GLOCK);

                    if (!this.player.armedWeapon || this.player.armedWeapon !== weapon) {

                        this.player.armWeapon(weapon);

                    } else {

                        this.player.armWeapon(null);

                    }
                }

                break;

            case WEAPONS.REVOLVER:

                {
                    const weapon = this.player.weapons.find(w => w.weaponType === WEAPONS.REVOLVER);

                    if (!this.player.armedWeapon || this.player.armedWeapon !== weapon) {

                        this.player.armWeapon(weapon);

                    } else {

                        this.player.armWeapon(null);

                    }

                }

                break;
            
            case WEAPONS.SMG_SHORT:

                {
                    const weapon = this.player.weapons.find(w => w.weaponType === WEAPONS.SMG_SHORT);

                    if (!this.player.armedWeapon || this.player.armedWeapon !== weapon) {

                        this.player.armWeapon(weapon);

                    } else {

                        this.player.armWeapon(null);

                    }

                }

                break;    

        }

        if (this.pickedObject?.isWeapon) {
            
            this.clearPickedObject();
        
        };

    }

    reloadAllWeapons() {

        if (!this.player.isCombatPlayer || this.player.attacking) {

            this.editor.lockWeapons = true;
            return;

        }

        this.editor.lockWeapons = false;
        this.player.reloadAllWeapons();
        
    }

    showWireframe(show) {

        const s = show === GUI_STRINGS.show;

        this.cPlanes.forEach(cp => {

            cp.setWireframe(s);

        });

    }

    showCPlaneLines(show) {

        const s = show === GUI_STRINGS.show;

        this.cPlanes.forEach(cp => {

            if (cp.line) cp.line.visible = s;

        });

    }

    showCPlaneArrows(show) {

        const s = show === GUI_STRINGS.show;

        this.cPlanes.forEach(cp => {

            if (cp.leftArrow) {

                cp.leftArrow.visible = s;
                if (s) this.scene.add(cp.leftArrow);
                else this.scene.remove(cp.leftArrow);
            
            }
            
            if (cp.rightArrow) {
                
                cp.rightArrow.visible = s;
                if (s) this.scene.add(cp.rightArrow);
                else this.scene.remove(cp.rightArrow);
            
            }

        });

    }

    enablePostEffect(enable) {

        const e = enable === GUI_STRINGS.enable;

        this.enablePostProcessing(e);
        this.postProcessOn = e;

        if (!this.postProcessOn) {
        
            this.clearPicking();

        }

    }

    clearPicking() {

        // clear picked object
        if (this.enablePick) {

            // disable picking first
            this.enablePicking();

            // new editor controller
            this.editor.guiMaker.switchControllerState(this.editor.guiMaker.controllers[GUI_CONFIG.PANEL_TITLES.MENU].ctl_picker);

        }

    }

    enablePicking() {

        this.enablePick = !this.enablePick;    // for picker click event
        this.objectLocked = false;

        this.setEffect(OUTLINE, { enabled: this.enablePick });

        const triggerPostProcess = (val) => {

            const postProcState = this.postProcessOn;

            // new editor controller
            this.editor.guiMaker.setControlValue(this.editor.guiMaker.controllers[GUI_CONFIG.PANEL_TITLES.MENU].ctl_post_enable, val);

            this.postProcessOn = postProcState;

        }

        if (this.enablePick) {

            if (!this.postProcessOn) {

                triggerPostProcess(GUI_STRINGS.enable);

            }

            this.picker.addTransformControls();

        } else {
            
            this.clearPickedObject();
            this.picker.removeTransformControls();

            if (!this.postProcessOn) {

                triggerPostProcess(GUI_STRINGS.disable);              

            }

        }

    }

    clearPickedObject() {

        this.pickedObject = null;
        this.postProcessor.clearOutlineObjects();
        // new editor
        this.editor.clearObjectsPanel();
        this.objectLocked = false;

        this.updateRapierDebugger();

    }

    updateRapierDebugger() {

        if (this.staticRendering && this.physics?.isRapierWorld) {

            this.physics.updateDebugger(true);

        }

    }

    enableFXAA(enable) {

        const e = enable === GUI_STRINGS.enable;

        this.setEffect(FXAA, { enabled: e });

    }

    enableSSAA(enable) {

        const e = enable === GUI_STRINGS.enable;

        this.setEffect(SSAA, { enabled: e });

    }

    changeSSAASampleLevel(name) {

        let sampleLevel;

        switch (name) {

            case 'Level 0: 1 Sample':
                sampleLevel = 0;
                break;
            case 'Level 1: 2 Samples':
                sampleLevel = 1;
                break;
            case 'Level 2: 4 Samples':
                sampleLevel = 2;
                break;
            case 'Level 3: 8 Samples':
                sampleLevel = 3;
                break;
            case 'Level 4: 16 Samples':
                sampleLevel = 4;
                break;
            case 'Level 5: 32 Samples':
                sampleLevel = 5;
                break;

        }

        this.setEffect(SSAA, { sampleLevel });

    } 

    enableBloom(enable) {

        const e = enable === GUI_STRINGS.enable;

        // new editor controller
        this.setEffect(BLOOM, {
            enabled: e, 
            strength: this.editor.bloomSetting.BloomStrength, 
            radius: this.editor.bloomSetting.BloomRadius
        });

    }

    changeBloomStrength(val) {

        this.setEffect(BLOOM, { strength: val });

    }

    changeBloomRadius(val) {

        this.setEffect(BLOOM, { radius: val });

    }

    switchCamera(type) {

        const { updatables } = this.loop;
        const tpcIdx = updatables.findIndex(f => f === this.thirdPersonCamera);
        const icIdx = updatables.findIndex(f => f === this.inspectorCamera);

        switch (type) {

            case CAMERAS.THIRD_PERSON:

                {
                    if (icIdx > -1) {

                        this.enableIC(false);

                    }

                    if (tpcIdx === -1) {

                        this.enableTPC(true);

                    } else {

                        this.enableTPC(false);

                    }
                }
                break;

            case CAMERAS.INSPECTOR:
                
                {
                    if (tpcIdx > -1) {

                        this.enableTPC(false);
        
                    }

                    if (icIdx === -1) {

                        this.enableIC(true);
        
                    } else {

                        this.enableIC(false);

                    }
                }
                break;

        }

    }

    enableTPC(e) {

        const { updatables } = this.loop;
        const tpcIdx = updatables.findIndex(f => f === this.thirdPersonCamera);

        if (e) {

            if (tpcIdx === -1) {

                const idx = updatables.findIndex(f => f === this.controls.defControl);
                updatables.splice(idx, 1);
                updatables.push(this.thirdPersonCamera);
                // this.scene.add(...this.thirdPersonCamera.rayArrows);

                this.controls.enableDefControl(false);

                this.thirdPersonCamera.setPositionFromPlayer();

            }

        } else if (tpcIdx > -1) {

            updatables.splice(tpcIdx, 1);
            updatables.push(this.controls.defControl);
            // this.scene.remove(...this.thirdPersonCamera.rayArrows);

            this.controls.enableDefControl();

            this.thirdPersonCamera.resetInterectObjects();

        }

        this.thirdPersonCamera.enabled = e;

    }

    enableIC(e) {

        const { updatables } = this.loop;
        const icIdx = updatables.findIndex(f => f === this.inspectorCamera);

        if (e) {

            if (icIdx === -1) {

                const idx = updatables.findIndex(f => f === this.controls.defControl);
                updatables.splice(idx, 1);
                updatables.push(this.inspectorCamera);
                this.inspectorCamera.ready = true;

                this.controls.enableDefControl(false);

            }
            
        } else if (icIdx > -1) {

            const idx = updatables.findIndex(f => f === this.inspectorCamera);
            updatables.splice(idx, 1);
            updatables.push(this.controls.defControl);
            this.inspectorCamera.ready = false;

            this.controls.enableDefControl();

        }

    }

    showAirWalls(show) {

        const s = show === GUI_STRINGS.show;

        this.airWalls.forEach(w => {

            w.visible = s;

        });

    }

    showCObjects(show) {

        const s = show === GUI_STRINGS.show;

        this.cObjects.forEach(obj => {

            const father = obj.father?.isObstacleBase ? obj.father : obj.father?.father;

            obj.setVisible(s);

            if (father) {

                father.setModelVisible(!s);

            }

        });

    }

    showICAreas(show) {

        const s = show === GUI_STRINGS.show;

        for (let i = 0, il = this.rooms.length; i < il; i++) {

            const room = this.rooms[i];

            if (!room.isInspectorRoom) continue;

            for (let j = 0, jl = room.areas.length; j < jl; j++) {

                const { box } = room.areas[j];
                box.visible = s;

            }

        }

    }

    switchFixedInspectorCamera(yes) {

        const e = yes === GUI_STRINGS.yes;

        if (this.inspectorCamera) {

            this.inspectorCamera.icFollowPlayer = !e;

        }

    }

    changeVolume(level) {

        for (let i = 0, il = this.players.length; i < il; i++) {

            const player = this.players[i];
            player.DAW?.changeMasterLevel(level);

        }

        for (let i = 0, il = this.enemies.length; i < il; i++) {

            const enemy = this.enemies[i];
            enemy.DAW?.changeMasterLevel(level);

        }

    }

    showRapierDebugger(show) {

        const s = show === GUI_STRINGS.show;
        this.physics.showDebugger(s);

    }

    get pathfindingEnabled() {

        let enabled = false;

        for (let i = 0, il = this.rooms.length; i < il; i++) {

            const room = this.rooms[i];

            if (room.navigationMesh) {

                enabled = true;
                break;

            }

        }

        return enabled;

    }

    showNavMesh(show) {

        const s = show === GUI_STRINGS.show;
        this.showNavigationMesh = s;

        for (let i = 0, il = this.rooms.length; i < il; i++) {

            const room = this.rooms[i];

            if (room.navigationMesh) {

                if (this.currentRoom.sequence === room.sequence && s) {

                    room.navigationMesh.visible = s;

                } else {

                    room.navigationMesh.visible = false;

                }

            }

        }

    }

    changeTextureAnisotropy(level, ease = false) {

        const changeAnisotropy = () => {

            setTextureAnisotropy(level);
            this.textureAnisotropy = parseInt(level);
            this.world.customized.currentTextureAnisotropy = parseInt(level);

        };

        if (ease) {

            let staticRender = this.staticRendering;
            if (!staticRender) this.pause();
            
            this.world.screenMask.screenMaskFadeIn(null, () => {

                changeAnisotropy();
                /**
                 * updated textures will reload to GPU during rendering,
                 * this will cost some time, the system will stuck a while.
                 */
                this.render();

                this.world.screenMask.screenMaskFadeOut(null, () => {

                    if (!staticRender) this.unpause();

                });

            });

        } else {

            changeAnisotropy();

        }

    }

    lockObjects() {

        this.objectLocked = !this.objectLocked;
        
    }

}

export { WorldScene };