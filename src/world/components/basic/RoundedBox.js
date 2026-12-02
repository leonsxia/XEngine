import { Mesh } from 'three';
import { BasicObject } from './BasicObject.js';
import { ROUNDED_BOX } from '../utils/constants.js';

class RoundedBox extends BasicObject {

    constructor(specs) {

        specs.useStandardMaterial = specs.useStandardMaterial ?? true;
        super(ROUNDED_BOX, specs);

        this.mesh = new Mesh(this.geometry, this.material);
        this.mesh.name = specs.name;

        this.mesh.father = this;

    }

    async init() {

        await this.initBasic();

    }

}

export { RoundedBox };