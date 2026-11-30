import UpdatableBase from "./UpdatableBase";

export default class EffectMixer extends UpdatableBase {

    isActive = true;

    constructor(attachTo) {

        super();
        this.attachTo = attachTo;

    }

    tick(delta, elapsed) {

        this.currentRoom.tick(delta, elapsed);

    }

};