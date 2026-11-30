import { MeshStandardMaterial } from 'three';

export default class CustomMaterial {

    isCustomMaterial = true;

    props;
    uniforms;
    instance;

    _levelScale = 1;

    constructor(specs) {

        this.specs = specs;
        this.name = specs.name;

        this.setMaterialProps();
        this.setUniforms();
        this.setInstance();

        this.ready = true;

    }

    get levelScale() {

        return this._levelScale;

    }

    set levelScale(level) {

        this._levelScale = level;
        if (this.specs.uniforms.uEffectLevel) {

            this.uniforms.uEffectLevel.value = this.specs.uniforms.uEffectLevel * level;

        }

    }

    // implemented by children
    setMaterialProps() {}

    // implemented by children
    setUniforms() {}

    // implemented by children
    setInstance() {

        this.specs = this.specs ?? {
            color: '#ffffff'
        };
        this.instance = new MeshStandardMaterial(this.specs);

    }

    // implemented by children
    setGui() {}

    // implemented by children
    tick() {}

    update(delta, elapsed) {

        if (this.ready) {

            this.tick(delta, elapsed);

        }

    }

};