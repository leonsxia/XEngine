import { Sprite, Vector3 } from "three";
import { ObstacleBase } from "../ObstacleBase";
import { GLTFModel } from "../../../Models";
import { createOBBBox } from "../../../physics/collisionHelper";
import { makeInteractiveLabelCanvas } from "../../../utils/canvasMaker";
import { createSpriteMaterial } from "../../../basic/basicMaterial";
import { ELEMENT_CLASS, GAMEPAD_BUTTONS, KEYS, LABEL_BASE_SCALE } from "../../../../systems/ui/uiConstants";
import { hexToRGBA, labelBackground, labelForbidden, white } from "../../../basic/colorBase";
import { getImageUrl } from "../../../../systems/resources/helpers/ImageHelper";
import { getJsonItem } from "../../../../systems/resources/helpers/JsonHelper";
import { JSON_NAMES } from "../../../../systems/resources/configs/documentary";
import { addElementClass, removeElementClass } from "../../../utils/htmlHelper";
import { RIGID_BODY_TYPES } from "../../../utils/constants";

class PickableItem extends ObstacleBase {

    _gltfScale = [1, 1, 1];

    // html content
    _itemSize = 1;
    itemHtml;
    countInfo;
    occupiedSlotIdx = -1;
    _imgUrl;

    description;

    isPickableItem = true;
    isPicked = false;
    belongTo = undefined;

    currentRoom;

    _xboxControllerConnected;
    _pickForbidden = false;
    _available = true;

    constructor(specs) {

        super(specs);

        const { scale = [1, 1, 1] } = specs;
        const { currentRoom } = specs;
        const { isPicked = false, belongTo } = specs;
        this._scale = new Array(...scale);
        this.currentRoom = currentRoom;
        this.isPicked = isPicked;
        this.belongTo = belongTo;

        // interaction label
        this.labelCanvas = makeInteractiveLabelCanvas({ baseWidth: 15, borderHeight: 15, size: 10, borderSize: 2 });
        this.interactiveLabelTip = new Sprite(createSpriteMaterial(this.labelCanvas.canvas));
        this.interactiveLabelTip.scale.x = this.labelCanvas.clientWidth * LABEL_BASE_SCALE;
        this.interactiveLabelTip.scale.y = this.labelCanvas.clientHeight * LABEL_BASE_SCALE;

        this.group.add(this.interactiveLabelTip);

        if (specs.isCombinable) {

            return this;

        }

        const { name, lines = false } = specs;
        const { width = 1, height = 1, depth = 1 } = specs;
        const { gltfScale = [1, 1, 1] } = specs;
        const { gltfRotation = [0, 0, 0] } = specs;
        const { src, receiveShadow = true, castShadow = true } = specs;

        this._gltfScale = gltfScale;

        // basic gltf model
        const gltfSpecs = { name: `${name}_gltf_model`, src, receiveShadow, castShadow };

        const boxSpecs = { size: { width, depth, height }, lines };

        // gltf model
        this.gltf = new GLTFModel(gltfSpecs);
        this.gltf.setRotation(gltfRotation);

        // obb box
        this.box = createOBBBox(boxSpecs, `${name}_obb_box`, [0, 0, 0], [0, 0, 0], receiveShadow, castShadow);
        this.box.visible = false;
        // this.box.setTransparent(true, .5);

        this.update(false);
        
        this.setLableTip();
        this.updateLabelTip();
        this.showLabelTip(false);

        this.group.add(
            this.gltf.group,
            this.box.mesh
        );

    }

    async init() {

        await this.gltf.init();

        this._imgUrl = await getImageUrl(this.specs.imgName);
        this.description = await getJsonItem(JSON_NAMES.PICKABLE_DESCRIPTIONS, this.specs.descriptionJsonItem);

        // html
        this.createItemHtml();

        this.setPickLayers();

    }

    get available() {

        return this._available;

    }

    set available(val) {

        this._available = val;

    }

    get itemSize() {

        return this._itemSize;

    }

    set itemSize(val) {

        this._itemSize = val;
        this.removeHtmlClass(ELEMENT_CLASS.ITEM_SIZE_PREFIX);

        switch (val) {

            case 1:

                this.addHtmlClass(ELEMENT_CLASS.ITEM_SIZE_1);
                break;

            case 2:

                this.addHtmlClass(ELEMENT_CLASS.ITEM_SIZE_2);
                break;

        }

    }

    get pickForbidden() {

        return this._pickForbidden;

    }

    set pickForbidden(val) {

        if (this._pickForbidden === val) return;
        this._pickForbidden = val;
        this.updateLabelTip();

    }

    createItemHtml() {}

    removeHtmlClass(clsname) {

        removeElementClass(this.itemHtml, clsname);

    }

    addHtmlClass(clsname) {

        addElementClass(this.itemHtml, clsname);

    }

    setModelVisible(show) {

        this.group.visible = show;

    }

    setGLTFScale() {}

    update(needToUpdateOBBnRay = true) {

        this.setGLTFScale();

        // update box scale
        this.box.setScale(this.scale);

        if (needToUpdateOBBnRay) {

            this.updateOBBs();

        }

    }

    setLableTip() {

        this.interactiveLabelTip.position.y = this.height / 2 + .3;

    }

    showLabelTip(show) {

        if (this.interactiveLabelTip.visible !== show) {

            this.interactiveLabelTip.visible = show;

        }

    }

    updateLabelTip() {

        const { context: ctx, width, height, baseWidth } = this.labelCanvas;

        const borderGap = 5;
        const content = this._xboxControllerConnected ? GAMEPAD_BUTTONS.A : KEYS.F;
        // measure how long the name will be
        const textWidth = ctx.measureText(content).width;

        // transform back
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, width, height);
        ctx.translate(width / 2, height / 2);
        ctx.beginPath();
        ctx.fillStyle = hexToRGBA(labelBackground, .5);
        ctx.arc(0, 0, (width - borderGap) / 2, 0, 2 * Math.PI);
        ctx.fill();
        if (this._pickForbidden) {

            ctx.strokeStyle = hexToRGBA(labelForbidden);

        } else {

            ctx.strokeStyle = hexToRGBA(white);

        }
        ctx.lineWidth = 4;
        ctx.arc(0, 0, (width - borderGap) / 2, 0, 2 * Math.PI);
        ctx.stroke();

        if (textWidth > 0) {

            // scale to fit but don't stretch
            const scaleFactor = Math.min(1, baseWidth / textWidth);
            ctx.scale(scaleFactor, 1);
            ctx.fillStyle = hexToRGBA(white);
            ctx.fillText(content, 0, 0);

        }

        if (this._pickForbidden) {

            ctx.beginPath();
            ctx.lineWidth = 8;
            ctx.strokeStyle = hexToRGBA(labelForbidden);
            ctx.moveTo(- width * Math.cos(Math.PI / 4) / 2, width * Math.sin(Math.PI / 4) / 2);
            ctx.lineTo(width * Math.cos(Math.PI / 4) / 2, - width * Math.sin(Math.PI / 4) / 2);
            ctx.stroke();

        }

        this.interactiveLabelTip.material.map.needsUpdate = true;

    }

    setDiscardPosition(owner) {

        const local = new Vector3(0, 0, 0.5);
        const worldPos = local.applyMatrix4(owner.group.matrixWorld);
        this.group.position.copy(worldPos);
        this.syncRapierWorld(true);
        this.resetFallingState();
        this.updateOBBs();

    }

    // events
    xboxControllerConnected(val) {

        if (val && !this._xboxControllerConnected) {

            this._xboxControllerConnected = true;
            this.updateLabelTip();

        } else if (!val && this._xboxControllerConnected) {

            this._xboxControllerConnected = false;
            this.updateLabelTip();

        }

    }

    tick(delta) {

        if (this.group.isPicked) return;

        this.group.rotation.y = (this.group.rotation.y + 0.5 * delta) % (2 * Math.PI);
        this.updateOBBs();
        this.setNextKinematicTransform();

    }

    addRapierInstances() {

        super.addRapierInstances();
        this.group.userData.physics = {
            enableRotations: { enableRotX: false, enableRotY: true, enableRotZ: false },
            enableTranslations: { enableTransX: false, enableTransY: true, enableTransZ: false },
            rigidBodyType: RIGID_BODY_TYPES.KENEMATIC_POSITION_BASED,
            customProperties: { characterIgnored: true }
        }

    }

}

export { PickableItem };