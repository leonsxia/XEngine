import { Vector3, Matrix4, Quaternion, MathUtils } from 'three';

const _v0 = new Vector3();
const _v1 = new Vector3();
const _v2 = new Vector3();
const _m0 = new Matrix4();
const _q0 = new Quaternion();
const _q1 = new Quaternion();

class InspectorCamera {

    camera;
    target = new Vector3();
    damping = true;
    dampingSpeed = 1.5;
    _icFollowPlayer = false;
    _currentArea = null;
    _currentDist;

    #player;
    #control;
    roomAreas = {};
    attachTo;

    _ready = false;

    isInspectorCamera = true;

    constructor(specs) {

        const { defaultCamera, ICFollowPlayer, attachTo } = specs;
        this._icFollowPlayer = ICFollowPlayer;
        
        this.camera = defaultCamera.camera;
        this.target.copy(defaultCamera.target);
        this.attachTo = attachTo;

    }

    setup(specs) {

        const { player, control, rooms } = specs;

        this.#player = player;
        this.#control = control;

        this.inspectorRooms = rooms.filter(r => r.isInspectorRoom);

        for (const room of this.inspectorRooms) {

            this.roomAreas[room.roomId] = { 
                areas: new Array(...room.areas),
                areaBlockMeshes: room.areas.map(a => a.box.mesh)
            };

            for (let j = 0, jl = room.areas.length; j < jl; j++) {

                const area = room.areas[j];
                const { box, cameraPosition, cameraTarget } = area;
                const $this = this;

                Object.defineProperties(box, {
                    cameraPositionX: {
                        get() {
                            return cameraPosition[0];
                        },
                        set(val) {
                            cameraPosition[0] = val;
                            $this.updateCamera(area, true);
                        }
                    },
                    cameraPositionY: {
                        get() {
                            return cameraPosition[1];
                        },
                        set(val) {
                            cameraPosition[1] = val;
                            $this.updateCamera(area, true);
                        }
                    },
                    cameraPositionZ: {
                        get() {
                            return cameraPosition[2];
                        },
                        set(val) {
                            cameraPosition[2] = val;
                            $this.updateCamera(area, true);
                        }
                    },
                    cameraTargetX: {
                        get() {
                            return cameraTarget[0];
                        },
                        set(val) {
                            cameraTarget[0] = val;
                            $this.updateCamera(area, true);
                        }
                    },
                    cameraTargetY: {
                        get() {
                            return cameraTarget[1];
                        },
                        set(val) {
                            cameraTarget[1] = val;
                            $this.updateCamera(area, true);
                        }
                    },
                    cameraTargetZ: {
                        get() {
                            return cameraTarget[2];
                        },
                        set(val) {
                            cameraTarget[2] = val;
                            $this.updateCamera(area, true);
                        }
                    }
                });

            }

        }

    }

    changePlayer(player) {

        this.#player = player;

    }

    get icFollowPlayer() {

        return this._icFollowPlayer;

    }

    set icFollowPlayer(val) {

        this._icFollowPlayer = val;

        if (!val && !this.damping && this.ready) {

            this.updateCamera(this._currentArea, true);

        }

    }

    get roomAreasReady() {

        return this.roomAreas[this.attachTo.currentRoom.roomId] !== undefined;

    }

    get ready() {

        return this._ready;

    }

    set ready(val) {

        this._ready = val;

        if (val && this.roomAreasReady)
            this.checkIntersection(true);

    }

    checkIntersection(force = false, delta) {

        const intersects = [];
        const roomAreas = this.roomAreas[this.attachTo.currentRoom.roomId];
        intersects.push(...this.#player.centerRay.intersectObjects(roomAreas.areaBlockMeshes));

        if (!intersects.length) {

            for (let i = 0; i < roomAreas.areas.length; i++) {

                const area = roomAreas.areas[i];
                if (this.#player.obb.intersectsOBB(area.box.obb)) {

                    intersects.push(area);

                }

            }

        }

        if (intersects.length) {

            if (intersects[0].object?.isMesh) {

                this.updateCamera(intersects[0].object.father.attachTo, force, delta);

            } else if (intersects[0].isAreaBlock) {

                intersects.sort((a, b) => a.index - b.index);
                this.updateCamera(intersects[0], force, delta);

            }                      

        }

    }

    updateCamera(area, forceLookAt = false, delta = 0) {

        const { box, cameraPosition, cameraTarget } = area;
        let { dampingSpeed } = area;
        if (dampingSpeed === undefined) dampingSpeed = this.dampingSpeed;

        const room = box.mesh.parent;
        _v1.set(...cameraPosition);

        room.updateWorldMatrix(true, false);
        const camPosWorld = _v1.applyMatrix4(room.matrixWorld);
        const camTarWorld = this.icFollowPlayer ? this.#player.getWorldPosition(_v2) : _v2.set(...cameraTarget).applyMatrix4(room.matrixWorld);        

        this.camera.position.copy(camPosWorld);

        let direction = camTarWorld;
        if (this._currentArea !== area) {

            this._currentArea = area;
            this.camera.lookAt(direction);

            if (this.damping && !this.icFollowPlayer)
                this._currentDist = _v2.distanceTo(_v1);

        }

        if (this.damping) {

            // // construct current focus point whose distance to camera is 1
            // this.camera.getWorldDirection(_v0);
            // direction = _v0.add(_v1);

            // // nomalize target to get unit target point
            // const unitTarget = _v2.sub(_v1);
            // if (unitTarget.lengthSq() > 1e-8) {

            //     unitTarget.normalize().add(_v1);

            //     // frame rate independent damping
            //     const alpha = MathUtils.damp(0, 1, dampingSpeed, delta);

            //     // lerp between 2 points with equal distances
            //     direction.lerp(unitTarget, alpha);

            // }

            // this.camera.lookAt(direction);

            // support parent hierarchy for camera
            this.camera.getWorldQuaternion(_q1);
            _m0.lookAt(_v1, _v2, this.camera.up);
            _q0.setFromRotationMatrix(_m0);

            const alpha = MathUtils.damp(0, 1, dampingSpeed, delta);
            _q1.slerp(_q0, alpha);

            if (this.camera.parent && !this.camera.parent.isScene) {

                this.camera.parent.getWorldQuaternion(_q0);
                this.camera.quaternion.copy(_q0).invert().multiply(_q1);

            } else {

                this.camera.quaternion.copy(_q1);

            }

            if (this.icFollowPlayer)
                this._currentDist = _v2.distanceTo(_v1);

            _v0.set(0, 0, - this._currentDist).applyQuaternion(_q1);
            direction = _v0.add(_v1);

        } else {

            if (this.icFollowPlayer || forceLookAt)
                this.camera.lookAt(direction);

        }

        // update targets
        this.target.copy(direction);
        this.#control.target.copy(this.target);

    }

    tick(delta) {

        if (!this.roomAreasReady) return;

        this.checkIntersection(false, delta);

    }

}

export { InspectorCamera };