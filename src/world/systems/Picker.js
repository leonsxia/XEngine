import { Raycaster, Vector2, Vector3, Object3D } from 'three';
import { TransformControls } from 'three/addons/controls/TransformControls.js';
import { CAMERA_RAY_LAYER } from '../components/utils/constants';
import { getInwallParent, getTopParent } from '../components/utils/objectHelper';
import { container } from './htmlElements';
import EventEmitter from './EventEmitter';

class Picker extends EventEmitter {

    mouse = new Vector2();
    ready = false;

    originScale = new Vector3(1, 1, 1);
    dummy = new Object3D();

    clickEnabled = true;

    constructor() {

        super();

        this.raycaster = new Raycaster();
        this.raycaster.layers.set(CAMERA_RAY_LAYER);

        this.rotationXEnabled = true;
        this.rotationYEnabled = true;
        this.rotationZEnabled = true;
        this.rotationEEnabled = true;

        this.scaleXEnabled = true;
        this.scaleYEnabled = true;
        this.scaleZEnabled = true;
        this.scaleEnabled = true;

        this._onClick = this.clickEvent.bind(this);
        this._onKeydown = this.keydownEvent.bind(this);

    }

    setup(worldScene) {

        const { camera, scene, postProcessor, renderer } = worldScene;
        this.camera = camera;
        this.scene = scene;
        this.postProcessor = postProcessor;
        this.worldScene = worldScene;

        this.transformControls = new TransformControls(camera, renderer.domElement);
        this.bindTransformControlsEvent();

        this.ready = true;

    }

    reset() {

        this.camera = null;
        this.scene = null;
        this.postProcessor = null;
        this.worldScene = null;
        this.disconnect();

    }

    get available() {

        return this.ready;

    }

    get pickedObject() {

        return this.worldScene.pickedObject;

    }

    set pickedObject(object) {

        this.worldScene.pickedObject = object;

    }

    bindTransformControlsEvent() {

        this.transformControls.addEventListener('dragging-changed', event => {

            this.worldScene.controls.enableDefControl(!event.value);

            setTimeout(() => {

                this.clickEnabled = !event.value;

            }, 0);

        });

        this.transformControls.addEventListener('change', () => {

            this.update();

        });

        this.transformControls.addEventListener('objectChange', () => {

            /**
             * make sure dummy rotation and position are synchronized with the object,
             * the gizmo follows the object rotation and position,
             * but use dummy to set scale because object's scale can not set directly from the transform controls.
             */
            this.updateDummy();

            if (this.transformControls.mode === 'scale') {

                this.trigger('scaleChanged');

            } else if (this.transformControls.mode === 'rotate') {

                this.trigger('rotationChanged');

            } else if (this.transformControls.mode === 'translate') {

                this.trigger('positionChanged');

            }

        });

    }

    offEvents() {

        this.off('positionChanged');
        this.off('rotationChanged');
        this.off('scaleChanged');

    }

    addTransformControls() {

        this.scene.add(this.transformControls.getHelper());
        this.connect();

    }

    removeTransformControls() {

        this.scene.remove(this.transformControls.getHelper());
        this.dummy.scale.set(1, 1, 1);
        this.dummy.removeFromParent();
        this.transformControls.detach();        

        this.disconnect();

    }

    setupTransformControls() {

        switch (this.transformControls.mode) {

            case 'translate':

                this.transformControls.attach(this.pickedObject);

                this.transformControls.showX = true;
                this.transformControls.showY = true;
                this.transformControls.showZ = true;

                break;

            case 'rotate':

                this.transformControls.attach(this.pickedObject);

                if (this.rotationXEnabled) this.transformControls.showX = true;
                else this.transformControls.showX = false;

                if (this.rotationYEnabled) this.transformControls.showY = true;
                else this.transformControls.showY = false;

                if (this.rotationZEnabled) this.transformControls.showZ = true;
                else this.transformControls.showZ = false;

                if (this.rotationEEnabled) this.transformControls.showE = true;
                else this.transformControls.showE = false;

                break;

            case 'scale':

                this.pickedObject.parent.add(this.dummy);
                this.transformControls.attach(this.dummy);

                if (this.scaleXEnabled) this.transformControls.showX = true;
                else this.transformControls.showX = false;

                if (this.scaleYEnabled) this.transformControls.showY = true;
                else this.transformControls.showY = false;

                if (this.scaleZEnabled) this.transformControls.showZ = true;
                else this.transformControls.showZ = false;

                break;

        }

    }

    updateDummy({ reload = false } = {}) {

        this.dummy.position.copy(this.pickedObject.position);
        this.dummy.rotation.copy(this.pickedObject.rotation);

        if (reload && this.transformControls.mode === 'scale') {

            this.transformControls.detach();
            this.transformControls.attach(this.dummy);

        }

    }

    attachCleanObject() {

        this.updateDummy();
        this.dummy.scale.set(1, 1, 1);
        this.offEvents();
        this.setupTransformControls();

    }

    connect() {

        container.addEventListener('click', this._onClick);
        window.addEventListener('keydown', this._onKeydown);

    }

    disconnect() {

        container.removeEventListener('click', this._onClick);
        window.removeEventListener('keydown', this._onKeydown);

        this.offEvents();

    }

    keydownEvent(event) {

        if (this.worldScene.isPdaOn || !this.worldScene.enablePick) return;

        if (event.key === 'g') {

            this.transformControls.setMode('translate');
            this.setupTransformControls();
            this.update();

        } else if (event.key === 'r') {

            this.transformControls.setMode('rotate');
            this.setupTransformControls();
            this.update();

        } else if (event.key === 's' && this.scaleEnabled) {

            this.transformControls.setMode('scale');
            this.setupTransformControls();
            this.update();

        } else if (event.key === 'z') {

            const space = this.transformControls.space;
            this.transformControls.setSpace(space === 'world' ? 'local' : 'world');

        }

    }

    clickEvent(event) {

        if (!this.clickEnabled ||
            !this.scene ||
            !this.worldScene.postProcessingEnabled ||
            !this.worldScene.enablePick ||
            this.worldScene.objectLocked
        )
            return;

        const canvas = container.querySelector('canvas');
        const canvasRatioH = canvas.clientWidth / container.clientWidth;
        const canvasRatioV = canvas.clientHeight / container.clientHeight;
        this.mouse.x = ((event.clientX / container.clientWidth) * 2 - 1) / canvasRatioH;
        this.mouse.y = (- (event.clientY / container.clientHeight) * 2 + 1) / canvasRatioV;

        if (Math.abs(this.mouse.x) > 1 || Math.abs(this.mouse.y) > 1) {

            this.worldScene.clearPicking();
            if (this.worldScene.staticRendering) {

                this.worldScene.render();

            }
            return;

        }

        this.checkIntersection();

    }

    checkIntersection() {

        this.raycaster.setFromCamera(this.mouse, this.camera);

        const intersects = this.raycaster.intersectObjects(this.scene.children.filter(c => c.visible));
        if (intersects.length > 0) {

            const intersectObj = intersects[0].object;
            let tofu = {};
            let weapon = {};
            let sceneModel = {};
            let selectedObject;

            if (intersectObj.parent.isRoom) {

                selectedObject = intersectObj;

            } else if (getTopParent(intersectObj, sceneModel, 'isSceneModel').isSceneModel) {

                selectedObject = sceneModel.value;

            } else if (getTopParent(intersectObj, weapon, 'isWeapon').isWeapon) {

                selectedObject = weapon.value;

            } else if (getTopParent(intersectObj, tofu).isTofu) {

                selectedObject = tofu.value;

            } else {

                selectedObject = getInwallParent(intersectObj);

            }

            selectedObject.isPicked = true;
            const father = selectedObject.father;
            father?.resetFallingState?.();
            father?.resetInwaterAnimeState?.();

            if (this.pickedObject !== selectedObject) {

                this.worldScene.clearPickedObject();
                this.postProcessor.addOutlineObjects([selectedObject]);
                this.pickedObject = selectedObject;

                this.off('scaleChanged');

                // attach object to transform controls
                this.transformControls.setMode('translate');
                this.attachCleanObject();

                // new editor will subscribe and handle events
                // like 'scaleChanged', 'positionChanged' and 'rotationChanged'
                this.worldScene.editor.addObjectsToPanel([this.pickedObject]);

            }

            this.update();

        }

    }

    update() {

        if (this.worldScene.staticRendering && this.worldScene.forceStaticRender) this.worldScene.render();

    }

}

export { Picker };