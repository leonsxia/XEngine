import { MeshPhysicalMaterial, Color, NoColorSpace, SRGBColorSpace, Uniform, Vector3 } from 'three';
import CustomShaderMaterial from 'three-custom-shader-material/vanilla';
import CustomMaterial from './CustomMaterial';
import vertexShader from '../shaders/customMaterial/mutatedSkin/vertex.glsl';
import fragmentShader from '../shaders/customMaterial/mutatedSkin/fragment.glsl';

export default class MutatedSkinMaterial extends CustomMaterial {

    isMutatedSkinMaterial = true;

    constructor(specs) {

        super(specs);

    }

    setMaterialProps() {

        const {
            color = '#ffffff',
            uniforms: {
                colorA = '#e6b084',
                colorB = '#f40b0b'
            } = {}
        } = this.specs;

        this.props = {
            colorA,
            colorB,
            color
        };

    }

    setUniforms() {

        this.specs.uniforms = this.specs.uniforms ?? {};
        this.specs.uniforms.uEffectLevel = this.specs.uniforms.uEffectLevel ?? 0.6;
        const {
            uPositionFrequency = 1.053,
            uTimeFrequency = 0.255,
            uStrength = 0.673,
            uWarpPositionFrequency = 1.853,
            uWarpTimeFrequency = 0.29,
            uWarpStrength = 1.14,
            uEffectLevel,
            uFadeout = 0,
            uDensity = 1,
            uScale = new Vector3(1, 1, 1)
        } = this.specs.uniforms;

        this.uniforms = {
            uTime: new Uniform(0),
            uPositionFrequency: new Uniform(uPositionFrequency),
            uTimeFrequency: new Uniform(uTimeFrequency),
            uStrength: new Uniform(uStrength),
            uWarpPositionFrequency: new Uniform(uWarpPositionFrequency),
            uWarpTimeFrequency: new Uniform(uWarpTimeFrequency),
            uWarpStrength: new Uniform(uWarpStrength),
            uColorA: new Uniform(new Color(this.props.colorA)),
            uColorB: new Uniform(new Color(this.props.colorB)),
            uEffectLevel: new Uniform(uEffectLevel * this.levelScale),
            uFadeout: new Uniform(uFadeout),
            uDensity: new Uniform(uDensity),
            uScale: new Uniform(uScale)
        };

    }

    setInstance() {

        const {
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
            color: this.props.color,
            transmission,
            ior,
            thickness,
            transparent,
            wireframe: false
        });

        this.instance.isEffectMaterial = true;

        // textures can be assigned later in BasicObject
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

    setGui(parentFolder) {

        const folder = parentFolder.addFolder(this.name).close();
        folder.addColor(this.props, 'color').listen().changeFn = event => this.instance.color.set(event.value);
        folder.add(this.instance, 'roughness', 0, 1, .001).listen();
        folder.add(this.instance, 'metalness', 0, 1, .001).listen();
        folder.add(this.uniforms.uPositionFrequency, 'value', 0, 15, .001).name('uPositionFrequency').listen();
        folder.add(this.uniforms.uTimeFrequency, 'value', 0, 2, .001).name('uTimeFrequency').listen();
        folder.add(this.uniforms.uStrength, 'value', 0, 2, .001).name('uStrength').listen();
        folder.add(this.uniforms.uWarpPositionFrequency, 'value', 0, 15, .001).name('uWarpPositionFrequency').listen();
        folder.add(this.uniforms.uWarpTimeFrequency, 'value', 0, 2, .001).name('uWarpTimeFrequency').listen();
        folder.add(this.uniforms.uWarpStrength, 'value', 0, 5, .001).name('uWarpStrength').listen();
        folder.addColor(this.props, 'colorA').listen().changeFn = event => this.uniforms.uColorA.value.set(event.value);
        folder.addColor(this.props, 'colorB').listen().changeFn = event => this.uniforms.uColorB.value.set(event.value);
        folder.add(this.uniforms.uEffectLevel, 'value', 0, 1, .001).name('uEffectLevel').listen();
        folder.add(this.uniforms.uFadeout, 'value', 0, 1, .001).name('uFadeout').listen();
        folder.add(this.uniforms.uDensity, 'value', 0, 1, .001).name('uDensity').listen();

    }
    
    tick(delta, elapsed) {

        this.uniforms.uTime.value = elapsed;

    }

};