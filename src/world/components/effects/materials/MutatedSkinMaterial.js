import { NoColorSpace, SRGBColorSpace, Uniform } from 'three';
import CustomShaderMaterial from 'three-custom-shader-material/vanilla';
import CustomMaterial from './CustomMaterial';
import vertexShader from '../shaders/customMaterial/mutatedSkin/vertex.glsl';
import fragmentShader from '../shaders/customMaterial/mutatedSkin/fragment.glsl';
import { Color } from 'three';
import { MeshPhysicalMaterial } from 'three';

export default class MutatedSkinMaterial extends CustomMaterial {

    isMutatedSkinMaterial = true;

    constructor(specs) {

        super(specs);

    }

    setMaterialProps() {

        this.props = {
            colorA: '#e6b084',
            colorB: '#f40b0b'
        };

    }

    setUniforms() {

        this.specs.uniforms = this.specs.uniforms ?? { uEffectLevel: 0.6, uDensity: 0.65 };
        const { uEffectLevel, uDensity } = this.specs.uniforms;

        this.uniforms = {
            uTime: new Uniform(0),
            uPositionFrequency: new Uniform(1.053),
            uTimeFrequency: new Uniform(0.255),
            uStrength: new Uniform(0.673),
            uWarpPositionFrequency: new Uniform(1.853),
            uWarpTimeFrequency: new Uniform(0.29),
            uWarpStrength: new Uniform(1.14),
            uColorA: new Uniform(new Color(this.props.colorA)),
            uColorB: new Uniform(new Color(this.props.colorB)),
            uEffectLevel: new Uniform(uEffectLevel * this.levelScale),
            uFadeout: new Uniform(0),
            uDensity: new Uniform(uDensity)
        };

    }

    setInstance() {

        const {
            color = '#ffffff', 
            map, normalMap, aoMap, roughnessMap, metalnessMap,
            metalness = 0, roughness = 0.5, 
            transmission = 0, ior = 1.519, thickness = 2.257, transparent = false
        } = this.specs;

        this.instance = new CustomShaderMaterial({
            // CSM
            baseMaterial: MeshPhysicalMaterial,
            vertexShader,
            fragmentShader,
            uniforms: this.uniforms,
            // MeshPhysicalMaterial
            metalness,
            roughness,
            color,
            transmission,
            ior,
            thickness,
            transparent,
            wireframe: false
        });

        this.instance.isEffectMaterial = true;

        if (map?.isTexture) {

            map.colorSpace = SRGBColorSpace;
            this.instance.map = map;

        }

        if (normalMap?.isTexture) {

            normalMap.colorSpace = NoColorSpace;
            this.instance.normalMap = normalMap;

        }

        if (aoMap?.isTexture) {

            aoMap.colorSpace = NoColorSpace;
            this.instance.aoMap = aoMap;

        }

        if (roughnessMap?.isTexture) {

            roughnessMap.colorSpace = NoColorSpace;
            this.instance.roughnessMap = roughnessMap;

        }

        if (metalnessMap?.isTexture) {

            metalnessMap.colorSpace = NoColorSpace;
            this.instance.metalnessMap = metalnessMap;

        }

        this.instance.wrapper = this;

    }
    
    tick(delta, elapsed) {

        this.uniforms.uTime.value = elapsed;

    }

};