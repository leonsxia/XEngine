import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { Vector3 } from 'three';
import { Logger } from './Logger';

// module scope const
const vel = 0.5;
const velPerSecond = vel * 60;
const _v1 = new Vector3();
let _alpha = 0;

const DEBUG = false;

class WorldControls {

    length = 0;
    preTarget;
    preCamPos;
    enableDamping = false;
    gui;

    logger = new Logger(DEBUG, 'WorldControls');

    constructor(camera, canvas) {

        this.controls = new OrbitControls(camera, canvas);
        this.camera = camera;
        this.canvas = canvas;
    
        // damping and auto rotation require
        // the controls to be updated each frame
        // controls.autoRotate = true;
        this.controls.enableDamping = this.enableDamping;
    
        this.resetTick();
        this.enableDefControl(false);

    }

    // dispose() {
    //     this.controls.dispose();
    //     this.camera = null;
    // }

    initPanels(gui) {

        this.gui = gui;

    }

    setDamping(enable, factor) {

        this.controls.enableDamping = enable;
        if (factor) this.controls.dampingFactor = factor;
        this.enableDamping = enable;
        
    }

    get defControl() {

        return this.controls;

    }

    enableDefControl(enable = true) {

        this.controls.enabled = enable;
        // this.controls.enablePan = enable;
        // this.controls.enableRotate = enable;
        // this.controls.enableZoom = enable;

        if (enable) this.controls.connect(this.canvas);
        else this.controls.disconnect();

    }

    setPanelState(disabled) {

        this.gui?.setPanelState(disabled);

    }
    
    resetTick() {

        this.length = 0;
        this.controls.enabled = true;
        this.controls.enableDamping = this.enableDamping;

        this.controls.tick = () => {
                        
            this.controls.update();

        };

    }
    
    focusNext(target, position, isStatic = false) {

        if (isStatic) {

            this.controls.target.copy(target);
            this.camera.position.copy(position);
            this.controls.update();

            return;

        }

        const posDist = _v1.copy(position).sub(this.camera.position).length();
        let deltaDist = 0;
        let movingDist = 0;

        this.setPanelState(true);
        this.controls.enabled = false;
        this.controls.enableDamping = false;

        this.controls.tick = (delta) => {

            deltaDist = delta * velPerSecond;
            movingDist += deltaDist;

            if (movingDist <= posDist) {

                _v1.copy(position).sub(this.camera.position);
                _alpha = deltaDist / _v1.length();
                this.camera.position.lerp(position, _alpha);
                this.controls.target.lerp(target, _alpha);

                this.logger.log(`camPos:${this.camera.position.x} ${this.camera.position.y} ${this.camera.position.z}`);
                this.logger.log(`tarPos:${this.controls.target.x} ${this.controls.target.y} ${this.controls.target.z}`);

                this.controls.update();

            } else {

                this.resetTick();
                this.setPanelState(false);

            }

        };

    }

}

export { WorldControls };