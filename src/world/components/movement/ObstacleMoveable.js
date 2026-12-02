import { animate, spring } from 'animejs';
import { Matrix4, Vector3 } from 'three';
import EventEmitter from '../../systems/EventEmitter';

const _m1 = new Matrix4();
const _v1 = new Vector3();

class ObstacleMoveable extends EventEmitter {

    #movingLeft = false;
    #movingRight = false;
    #movingForward = false;
    #movingBackward = false;

    forwardBlock = false;
    backwardBlock = false;
    leftBlock = false;
    rightBlock = false;
    
    #fallingTime = 0;
    // #isFalling = false;
    #g = 9.8;
    #verticalForceSpeed = 0;
    #lastFrameFallingDist = 0;

    frictionCoefficient = 1;
    density = .5;

    // falling ground
    hittingGround;
    // falling water
    hittingWater;
    // slopes
    hittingSlopes = [];

    inWaterAnimateBegin = false;
    inWaterAnimateEnd = false;

    constructor() {

        super();

    }

    get isMovingForward() {

        return  this.#movingForward;

    }

    get isMovingBackward() {

        return this.#movingBackward;

    }

    get isMovingLeft() {

        return this.#movingLeft;

    }

    get isMovingRight() {

        return this.#movingRight;

    }

    get isMoving() {

        return this.isMovingForward || 
            this.isMovingBackward ||
            this.isMovingLeft ||
            this.isMovingRight;
            
    }

    get verticalAcceleratedSpeed() {

        return parseFloat((this.#g + this.#verticalForceSpeed).toFixed(3));

    }

    get lastFrameFallingDistance() {

        return this.#lastFrameFallingDist;

    }

    resetFallingState() {

        // this.#isFalling = false;
        this.#fallingTime = 0;
        this.#lastFrameFallingDist = 0;

    }

    resetInwaterState() {

        this.#verticalForceSpeed = 0;

    }

    resetInwaterAnimeState() {

        this.inWaterAnimateBegin = false;
        this.inWaterAnimateEnd = false;

    }

    stopMoving() {

        this.#movingForward = false;
        this.#movingBackward = false;
        this.#movingLeft = false;
        this.#movingRight = false;

    }

    resetBlockStatus() {

        this.forwardBlock = false;
        this.backwardBlock = false;
        this.leftBlock = false;
        this.rightBlock = false;
        
    }

    movingLeft(val) {

        this.#movingLeft = val;
        // console.log(`[ObstacleMoveable]:movingLeft ${this.#movingLeft}`);

    }

    movingRight(val) {

        this.#movingRight = val;
        // console.log(`[ObstacleMoveable]:movingRight ${this.#movingRight}`);

    }

    movingForward(val) {

        this.#movingForward = val;
        // console.log(`[ObstacleMoveable]:movingForward ${this.#movingForward}`);

    }

    movingBackward(val) {

        this.#movingBackward = val;
        // console.log(`[ObstacleMoveable]:movingBackward ${this.#movingBackward}`);

    }

    fallingTick(params) {

        const { delta, obstacle } = params;

        const now = this.#fallingTime + delta;
        const deltaY = .5 * this.verticalAcceleratedSpeed * (now ** 2 - this.#fallingTime ** 2);
        obstacle.group.position.y -= deltaY;

        this.#lastFrameFallingDist = deltaY;

        // this.#isFalling = true;
        this.#fallingTime = now;

    }

    onGroundTick(params) {

        const { floor, obstacle } = params;

        const onGroundPadding = 0.001;

        const dir = floor.getWorldPosition(_v1);
        dir.y += obstacle.height * .5 - onGroundPadding;
        obstacle.group.position.y = obstacle.group.parent ? dir.applyMatrix4(_m1.copy(obstacle.group.parent.matrixWorld).invert()).y : dir.y;

        this.resetFallingState();
        
    }

    onSlopeTick(params) {

        const result = { onSlope: false, point: null };
        const { obstacle, type } = params;

        const intersects = [];

        if (type === 'terrain') {

            intersects.push(...obstacle.centerRay.intersectObjects(this.hittingSlopes));

        } else {

            for (let i = 0, il = obstacle.rays.length; i < il; i++) {

                const ray = obstacle.rays[i];
                intersects.push(...ray.intersectObjects(this.hittingSlopes));

            }

        }

        if (intersects.length > 0) {

            intersects.sort((a, b) => {
                return b.point.y - a.point.y;
            });

            this.resetFallingState();

            result.onSlope = true;
            result.point = intersects[0].point;

        }

        return result;
        
    }

    setOnLandPoint(params) {

        const { points, obstacle } = params;

        // descending order;
        points.sort((a, b) => {
            return b.y - a.y;
        });

        const dir = _v1.copy(points[0]);
        dir.y += obstacle.height * .5;
        obstacle.group.position.y = obstacle.group.parent ? dir.applyMatrix4(_m1.copy(obstacle.group.parent.matrixWorld).invert()).y : dir.y;

    }

    onWaterTick(params) {

        const { waterCube, obstacle } = params;
        const dropHeight = waterCube.topY - obstacle.bottomY;
        const inwaterHeight = dropHeight >= obstacle.height ? obstacle.height : dropHeight;

        // console.log(`${obstacle.name} ${inwaterHeight} m in water`);

        const inwaterVolume = obstacle.width * obstacle.depth * inwaterHeight;
        this.#verticalForceSpeed = - this.#g * waterCube.waterDensity * inwaterVolume / obstacle.weight;

        // console.log(`${obstacle.name}: verticalForceSpeed: ${this.#verticalForceSpeed}, verticalAcceleratedSpeed: ${this.verticalAcceleratedSpeed}`);
        if (this.verticalAcceleratedSpeed === 0) {

            this.resetFallingState();

        }

    }

    onWaterWithAnimeTick(params) {

        // inwaterHeight * obstacle.width * obstacle.depth * waterCube.waterDensity === obstacle.weight
        const { waterCube, obstacle } = params;
        const inwaterHeight = obstacle.weight / (obstacle.width * obstacle.depth * waterCube.waterDensity);  
        const dropHeight = waterCube.topY - obstacle.bottomY;            

        // no animate
        if (inwaterHeight >= obstacle.height || dropHeight >= obstacle.height) {

            this.onWaterTick(params);

        } else if (!this.inWaterAnimateBegin) {

            const targetWorldPosY = waterCube.topY - inwaterHeight + obstacle.height * .5;
            const targetLocalPosY = obstacle.group.parent ? targetWorldPosY - obstacle.group.parent.position.y : targetWorldPosY;

            animate(obstacle.group.position, {
                y: targetLocalPosY,
                ease: spring({
                    stiffness: 260.5,
                    damping: 6.5,
                    mass: obstacle.weight,
                    velocity: 0
                }),
                onBegin: () => { this.inWaterAnimateBegin = true; },
                onComplete: () => { 
                    this.inWaterAnimateEnd = true; 
                    obstacle.group.position.y = targetLocalPosY;
                }
            });

        } else if (this.inWaterAnimateEnd) {

            this.#verticalForceSpeed = - this.#g;

        }

    }

    movingTick(params) {

        const { obstacle, dist } = params;

        const recoverCoefficient = .005;

        if (this.forwardBlock) {

            obstacle.group.position.z -= recoverCoefficient;

        }
        
        if (this.backwardBlock) {

            obstacle.group.position.z += recoverCoefficient;

        }
        
        if (this.leftBlock) {

            obstacle.group.position.x -= recoverCoefficient;
            
        }
        
        if (this.rightBlock) {

            obstacle.group.position.x += recoverCoefficient;

        }

        if (this.isMovingForward && !this.forwardBlock) {

            _v1.set(0, 0, dist).applyEuler(obstacle.group.rotation);
            obstacle.group.position.add(_v1);

        }
        
        if (this.isMovingBackward && !this.backwardBlock) {

            _v1.set(0, 0, - dist).applyEuler(obstacle.group.rotation);
            obstacle.group.position.add(_v1);

        }

        if (this.isMovingLeft && !this.leftBlock) {

            _v1.set(dist, 0, 0).applyEuler(obstacle.group.rotation);
            obstacle.group.position.add(_v1);

        }

        if (this.isMovingRight && !this.rightBlock) {

            _v1.set(- dist, 0, 0).applyEuler(obstacle.group.rotation);
            obstacle.group.position.add(_v1);

        }

    }

}

export { ObstacleMoveable };