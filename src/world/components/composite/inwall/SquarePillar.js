import { createCollisionPlane, createCollisionOBBPlane, createCollisionPlaneFree, createOBBPlane } from '../../physics/collisionHelper';
import { InWallObjectBase } from './InWallObjectBase';
import { yankeesBlue, green } from '../../basic/colorBase';
import { GeometryDesc, MeshDesc } from '../../Models';
import { BOX_GEOMETRY } from '../../utils/constants';

class SquarePillar extends InWallObjectBase {
    
    _width = 1;
    _height = 1;
    _depth = 1;

    frontFace;
    backFace;
    leftFace;
    rightFace;
    topFace;
    bottomFace;

    constructor(specs) {

        super(specs);

        const { name } = specs;
        const { showArrow = false } = specs;
        const { frontMap, backMap, leftMap, rightMap, topMap, bottomMap } = specs;
        const { frontNormal, backNormal, leftNormal, rightNormal, topNormal, bottomNormal } = specs;
        const { frontArm, backArm, leftArm, rightArm, topArm, bottomArm } = specs;
        const { receiveShadow = true, castShadow = true } = specs;
        const { scale = [1, 1, 1] } = specs;

        this._scale = new Array(...scale);

        const frontSpecs = this.makePlaneConfig({ width: this._width, height: this._height, map: frontMap, normalMap: frontNormal, armMap: frontArm, matName: 'front', customMat: true });
        const backSpecs = this.makePlaneConfig({ width: this._width, height: this._height, map: backMap, normalMap: backNormal, armMap: backArm, matName: 'back', customMat: true });

        const leftSpecs = this.makePlaneConfig({ width: this._depth, height: this._height, map: leftMap, normalMap: leftNormal, armMap: leftArm, matName: 'left', customMat: true });
        const rightSpecs = this.makePlaneConfig({ width: this._depth, height: this._height, map: rightMap, normalMap: rightNormal, armMap: rightArm, matName: 'right', customMat: true });
        const topSpecs = this.makePlaneConfig({ width: this._width, height: this._depth, color: yankeesBlue, map: topMap, normalMap: topNormal, armMap: topArm, matName: 'top', customMat: true });
        const bottomSpecs = this.makePlaneConfig({ width: this._width, height: this._depth, color: yankeesBlue, map: bottomMap, normalMap: bottomNormal, armMap: bottomArm, matName: 'bottom', customMat: true });

        const createWallFunction = this.enableWallOBBs ? createCollisionOBBPlane : createCollisionPlane;

        this.backFace = createWallFunction(backSpecs, `${name}_back`, [0, 0, 0], Math.PI, receiveShadow, castShadow, showArrow);
        this.rightFace = createWallFunction(rightSpecs, `${name}_right`, [0, 0, 0], - Math.PI / 2, receiveShadow, castShadow, showArrow);
        this.leftFace = createWallFunction(leftSpecs, `${name}_left`, [0, 0, 0], Math.PI / 2, receiveShadow, castShadow, showArrow);

        if (!this.enableOBBs) {

            this.topFace = createCollisionPlaneFree(topSpecs, `${name}_top`, [0, 0, 0], [- Math.PI * .5, 0, 0], receiveShadow, castShadow, false, showArrow);
            this.bottomFace = createCollisionPlaneFree(bottomSpecs, `${name}_bottom`, [0, 0, 0], [Math.PI * .5, 0, 0], receiveShadow, castShadow, false, showArrow);

            this.tops = [this.topFace];
            this.bottoms = [this.bottomFace];

        } else {

            this.topFace = createOBBPlane(topSpecs, `${name}_topOBB`, [0, 0, 0], [- Math.PI * .5, 0, 0], receiveShadow, castShadow);
            this.bottomFace = createOBBPlane(bottomSpecs, `${name}_bottomOBB`, [0, 0, 0], [Math.PI * .5, 0, 0], receiveShadow, castShadow);

            this.topOBBs = [this.topFace];
            this.bottomOBBs = [this.bottomFace];

        }

        // create last for changing line color
        this.frontFace = createWallFunction(frontSpecs, `${name}_front`, [0, 0, 0], 0, receiveShadow, castShadow, showArrow);
        this.frontFace.line?.material.color.set(green);

        this.setInvisibleFaces();

        this.walls = [this.frontFace, this.backFace, this.leftFace, this.rightFace];
        
        this.update();

        this.group.add(
            this.frontFace.mesh,
            this.backFace.mesh,
            this.leftFace.mesh,
            this.rightFace.mesh,
            this.topFace.mesh,
            this.bottomFace.mesh
        );

        this.setPickLayers();
        this.setCanBeIgnored();

    }

    async init() {

        await Promise.all([
            this.frontFace.init(),
            this.backFace.init(),
            this.leftFace.init(),
            this.rightFace.init(),
            this.topFace.init(),
            this.bottomFace.init()
        ]);

        this.setEffectMaterials();

    }

    setInvisibleFaces() {

        const { invisibles = [] } = this.specs;

        invisibles.forEach(i => {

            switch(i) {
                case 0:
                    this.frontFace.visible = false;
                    this.frontFace.receiveShadow(false)
                        .castShadow(false);
                    break;
                case 1:
                    this.backFace.visible = false;
                    this.backFace.receiveShadow(false)
                        .castShadow(false);
                    break;
                case 2:
                    this.leftFace.visible = false;
                    this.leftFace.receiveShadow(false)
                        .castShadow(false);
                    break;
                case 3:
                    this.rightFace.visible = false;
                    this.rightFace.receiveShadow(false)
                        .castShadow(false);
                    break;
                case 4:
                    this.topFace.visible = false;
                    this.topFace.receiveShadow(false)
                        .castShadow(false);
                    break;
                case 5:
                    this.bottomFace.visible = false;
                    this.bottomFace.receiveShadow(false)
                        .castShadow(false);
                    break;
            }

        });

    }

    update(needToUpdateOBBnRay = true) {

        const width = this._width * this.scale[0];
        const height = this._height * this.scale[1];
        const depth = this._depth * this.scale[2];

        this.frontFace.setScaleWithTexUpdate([this.scale[0], this.scale[1], 1])
            .setPosition([0, 0, depth * .5]);

        this.backFace.setScaleWithTexUpdate([this.scale[0], this.scale[1], 1])
            .setPosition([0, 0, - depth * .5]);

        this.leftFace.setScaleWithTexUpdate([this.scale[2], this.scale[1], 1])
            .setPosition([width * .5, 0, 0]);

        this.rightFace.setScaleWithTexUpdate([this.scale[2], this.scale[1], 1])
            .setPosition([- width * .5, 0, 0]);

        this.topFace.setScaleWithTexUpdate([this.scale[0], this.scale[2], 1])
            .setPosition([0, height * .5, 0]);

        this.bottomFace.setScaleWithTexUpdate([this.scale[0], this.scale[2], 1])
            .setPosition([0, - height * .5, 0]);

        if (needToUpdateOBBnRay) {

            this.updateOBBs();

        }
        
        this.updateEffectMaterials();

    }

    updateEffectMaterials() {

        if (this.hasEffectMaterials) {

            const frontMat = this.frontFace.material;
            const backMat = this.backFace.material;
            const leftMat = this.leftFace.material;
            const rightMat = this.rightFace.material;
            const topMat = this.topFace.material;
            const bottomMat = this.bottomFace.material;

            if (frontMat.isEffectMaterial && frontMat.wrapper.isMutatedSkinMaterial)
                frontMat.uniforms.uScale.value.set(this.scale[0], this.scale[1], 1);

            if (backMat.isEffectMaterial && backMat.wrapper.isMutatedSkinMaterial)
                backMat.uniforms.uScale.value.set(this.scale[0], this.scale[1], 1);

            if (leftMat.isEffectMaterial && leftMat.wrapper.isMutatedSkinMaterial)
                leftMat.uniforms.uScale.value.set(this.scale[2], this.scale[1], 1);

            if (rightMat.isEffectMaterial && rightMat.wrapper.isMutatedSkinMaterial)
                rightMat.uniforms.uScale.value.set(this.scale[2], this.scale[1], 1);

            if (topMat.isEffectMaterial && topMat.wrapper.isMutatedSkinMaterial)
                topMat.uniforms.uScale.value.set(this.scale[0], this.scale[2], 1);

            if (bottomMat.isEffectMaterial && bottomMat.wrapper.isMutatedSkinMaterial)
                bottomMat.uniforms.uScale.value.set(this.scale[0], this.scale[2], 1);

        }

    }

    addRapierInstances(needClear = true) {

        if (needClear) this.clearRapierInstances();

        const width = this._width * this.scale[0];
        const height = this._height * this.scale[1];
        const depth = this._depth * this.scale[2];
        const { physics: { mass = 0, restitution = 0, friction = 0 } = {} } = this.specs;

        const boxGeo = new GeometryDesc({ type: BOX_GEOMETRY, width, height, depth });
        const boxMesh = new MeshDesc(boxGeo);
        boxMesh.name = `${this.name}_box_mesh_desc`;
        boxMesh.userData.physics = { mass, restitution, friction };

        this.rapierInstances.push(boxMesh);

    }

}

export { SquarePillar };