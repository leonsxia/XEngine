import { Vector3 } from "three";
import { Logger } from "../../../systems/Logger";
import { TofuBase } from "./TofuBase";
import { polarity } from "../../utils/enums";
import { createPathHelper } from "../../utils/pathfinder";

const _v1 = new Vector3();
const _v2 = new Vector3();
const _v3 = new Vector3();

const DEBUG = false;

class Tofu extends TofuBase {

    _currentHP;

    _pathHelper;

    #logger = new Logger(DEBUG, 'Tofu');

    constructor(specs) {

        super(specs);

        const { enablePathHelper = false } = specs;
        if (enablePathHelper) this._pathHelper = createPathHelper(_v1.set(0, 0.2, 0));

    }

    get pathHelper() {

        return this._pathHelper;

    }

    get currentHP() {

        return this.health.current;

    }

    set currentHP(val) {

        this.health.current = val;
        
        if (this.health.isEmpty && !this.dead) {
            // dead
            // need to reset position.y to avoid falling into other colliders
            this.getWorldPosition(_v1);
            this.setPosition([_v1.x, _v1.y + this.height * .5, _v1.z], true);
            this.setStateAfterDamageReceived();

        } else if (!this.health.isEmpty && this.dead) {

            // resurrection
            this.resetAnimation();
            // only when die animation over will `isActive` be set to false, otherwise there will be duplicated
            if (!this.isActive)
                this.adjustCharacterControllerInstance();
            this.isActive = true;
            this.setAllBoundingBoxLayers(true);

        } else {

            this.clearInSightTargets();

        }

    }

    trackResources() {

        super.trackResources();

        if (this._pathHelper) this.track(this._pathHelper);

    }

    // inherited by children
    setStateAfterDamageReceived() {}

    // inherited by children
    setAllBoundingBoxLayers() {}

    checkSightOfView(target, objects) {

        let isInSight = false;
        const distance = this.getWorldPosition(_v1).distanceTo(target.getWorldPosition(_v2));        

        if (distance < this.sightOfView) {

            if (this._needFocusRay) {

                this._focusTarget = target;
                this.updateFocusRay(true);

            }
            let intersects = objects ? this.checkFocusRayIntersect(objects) : [];

            if (intersects.length === 0 || intersects.length > 0 && intersects[0].object === target.boundingBoxMesh) {

                isInSight = true;

            }
            
        }

        const dirAngle = this.getTargetDirectionAngle(target);

        return { isInSight, distance, dirAngle, instance: target };

    }

    getNearestInSightTarget(targets, wrappedTargets, force = true, type = 'distance') {
        
        let nearestTarget = null;
        const targetsInSight = [];

        if (force) {

            for (let i = 0, il = targets.length; i < il; i++) {

                const target = targets[i];
                const targetCheck = this.checkSightOfView(target);

                if (targetCheck.isInSight) {

                    targetsInSight.push(targetCheck);

                }

            }

        } else {

            targetsInSight.push(...wrappedTargets);

        }

        if (targetsInSight.length > 0) {

            switch (type) {

                case 'distance':
                    targetsInSight.sort((a, b) => {

                        return a.distance - b.distance;

                    });
                    break;

                case 'angle':
                    targetsInSight.sort((a, b) => {

                        return a.dirAngle.angle - b.dirAngle.angle;

                    });
                    break;

            }
            

            nearestTarget = targetsInSight[0];

        }

        return nearestTarget;

    }

    checkTargetInSight(target, objects) {
        
        const checkResult = this.checkSightOfView(target, objects);

        if (checkResult.isInSight) {

            const find = this._inSightTargets.find(t => t.instance === checkResult.instance);
            if (!find) {

                this._inSightTargets.push(checkResult);
                this.onSovSphereTriggerEnter.call(this, checkResult.instance);                
                
            } else {

                Object.assign(find, checkResult);
                this.onSovSphereTriggerStay.call(this, checkResult.instance);
                
            }

        } else {

            const findIdx = this._inSightTargets.findIndex(t => t.instance === checkResult.instance);

            if (findIdx > -1) {

                this._inSightTargets.splice(findIdx, 1);
                this.onSovSphereTriggerExit.call(this, checkResult.instance);
                
            }

        }

    }

    removeInSightTarget(target) {

        const findIdx = this._inSightTargets.findIndex(t => t.instance === target);

        if (findIdx > -1) {

            this._inSightTargets.splice(findIdx, 1);

        }

        this.onInSightTargetsRemoved();

    }

    clearInSightTargets() {

        if (this.disposed) return;

        this._inSightTargets.length = 0;
        this.onInSightTargetsCleared();

    }

    onTargetDisposed(target) {

        this.removeInSightTarget(target);

    }

    // inherited by children
    onSovSphereTriggerEnter() {}

    // inherited by children
    onSovSphereTriggerStay() {}

    // inherited by children
    onSovSphereTriggerExit() {}

    // inherited by children
    onInSightTargetsCleared() {

        this._target = null;
        this._focusTarget = null;

    }

    // inherited by children
    onInSightTargetsRemoved() {}

    getTargetDirectionAngle(target) {

        const selfDir = this.boundingBoxMesh.getWorldDirection(_v1);
        if (target.group) {
            
            target.getWorldPosition(_v2);

        } else {

            _v2.copy(target);

        }
        this.getWorldPosition(_v3);
        _v2.y = 0;
        _v3.y = 0;
        const tarDir = _v2.sub(_v3);
        const angle = selfDir.angleTo(tarDir);

        // in right-handed system, y > 0 means counter-clockwise, y < 0 means clockwise
        const direction = selfDir.cross(tarDir).y > 0 ? polarity.left : polarity.right;

        return {
            angle: angle,
            direction: direction
        };

    }

    checkTargetInPickRange(target) {

        const { angle } = this.getTargetDirectionAngle(target);
        
        this.getWorldPosition(_v1);
        target.getWorldPosition(_v2);
        _v3.copy(_v2);
        _v2.y = _v1.y;
        const distance = _v1.distanceTo(_v2) - target.depth * .5;

        const thisBottomY = _v1.y - this.height * .5;
        const thisTopY = _v1.y + this.height * .5;
        const result = angle < this.pickRadius * .5 && distance < this.pickRange && (
            _v3.y > thisBottomY && _v3.y < thisTopY
        );

        return { in: result, distance, target };

    }

    checkTargetInEntryRange(target) {

        const { angle } = this.getTargetDirectionAngle(target);
        
        this.getWorldPosition(_v1);
        target.getWorldPosition(_v2);
        _v3.copy(_v2);
        _v2.y = _v1.y;
        const distance = _v1.distanceTo(_v2) - target.depth * .5;

        const thisBottomY = _v1.y - this.height * .5;
        const thisTopY = _v1.y + this.height * .5;
        const result = angle < this.entryRadius * .5 && distance < this.entryRange && (
            _v3.y > thisBottomY && _v3.y < thisTopY
        );

        return { in: result, distance, target };

    }

    checkTargetInDamageRange(target) {

        const { angle } = this.getTargetDirectionAngle(target);
        
        this.getWorldPosition(_v1);
        target.getWorldPosition(_v2);
        _v3.copy(_v2);
        _v2.y = _v1.y;
        const targetDiameter = Math.max(target.width, target.depth);
        const distance = _v1.distanceTo(_v2) - targetDiameter * .5;
        let result = angle <= this.damageRadius * .5 && distance <= this.damageRange;

        if (result) {

            result = this.checkTargetInHeight(target);

        }

        this.#logger.log(`target: ${target.name} is ${result ? 'in' : 'out of'} damage range.`);

        return { in: result, distance, target };

    }

    checkTargetInHeight(target) {

        this.getWorldPosition(_v1);
        target.getWorldPosition(_v2);

        const targetBottomY = _v2.y - target.height * .5;
        const targetTopY = _v2.y + target.height * .5;
        const thisAttackHeightMax = _v1.y + this.attackHeightRange[0];
        const thisAttackHeightMin = _v1.y + this.attackHeightRange[1];

        const result = (thisAttackHeightMin <= targetTopY && thisAttackHeightMin >= targetBottomY )||
            (thisAttackHeightMax <= targetTopY && thisAttackHeightMax >= targetBottomY) ||
            (thisAttackHeightMax >= targetTopY && thisAttackHeightMin <= targetBottomY);

        return result;

    }

    getInDamageRangeTargets(objects, nearest = true) {

        const check = [];
        const inRangeTargets = [];
        for (let i = 0, il = objects.length; i < il; i++) {

            const obj = objects[i];

            if  (obj === this) return;

            const checkIns = this.checkTargetInDamageRange(obj);

            if (checkIns.in) {

                check.push(checkIns);
                inRangeTargets.push(obj);

            }

        }

        if (nearest) {

            check.sort((a, b) => {

                return a.distance - b.distance;

            });

            return check.length > 0 ? check[0].target : null;

        } else {

            return inRangeTargets;

        }    

    }

    checkAimRayIntersect(objects) {

        return this.aimRay.intersectObjects(objects);

    }

    checkFocusRayIntersect(objects) {

        return this.focusRay.intersectObjects(objects);

    }

    resetHealth() {

        if (this.disposed) return;

        this.health.current = this.health.max;
        this.isActive = true;
        this.die(false);
        this.onHealthReset();

    }

    // inherited by children
    onHealthReset() {

        this.resetAnimation();
        this.adjustCharacterControllerInstance();

    }

    // inherited by children
    resetAnimation() {}

}

export { Tofu };