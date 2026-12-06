import { MeshStandardMaterial, Color, SRGBColorSpace, AdditiveBlending, Uniform, Vector2, Texture } from 'three';
import CustomShaderMaterial from 'three-custom-shader-material/vanilla';
import CustomMaterial from './CustomMaterial';
import vertexShader from '../shaders/customMaterial/glitchNoise/vertex.glsl';
import fragmentShader from '../shaders/customMaterial/glitchNoise/fragment.glsl';

export default class GlitchNoiseMaterial extends CustomMaterial {

    isGlitchNoiseMaterial = true;

    constructor(specs) {

        super(specs);

    }

    setMaterialProps() {

        const { color = '#ffffff' } = this.specs ?? {};
        this.props = {
            color
        };

    }

    setUniforms() {

        this.specs.uniforms = this.specs.uniforms ?? {};
        const {
            uScale = new Vector2(1, 1),
            uStripesGlitchStrengthMod1 = 3.45,
            uStripesGlitchStrengthMod2 = 8.76,
            uStripesGlitchFalloff = 1,
            uStripesStrength = 1,
            uStripesFlowSpeedY = 0.5,
            uStripesFrequency = 0.5,
            uStripesSegments = 4,
            uStripesSharpness = 2,
            uNoiseScale = 130,
            uNoiseGlitchFrequency = 100,
            uNoiseStrength = 1,
            uThreshold = 0.5
        } = this.specs.uniforms;

        this.uniforms = {
            uTime: new Uniform(0),
            uScale: new Uniform(uScale),
            uStripesGlitchStrengthMod1: new Uniform(uStripesGlitchStrengthMod1),
            uStripesGlitchStrengthMod2: new Uniform(uStripesGlitchStrengthMod2),
            uStripesGlitchFalloff: new Uniform(uStripesGlitchFalloff),
            uStripesStrength: new Uniform(uStripesStrength),
            uStripesFlowSpeedY: new Uniform(uStripesFlowSpeedY),
            uStripesFrequency: new Uniform(uStripesFrequency),
            uStripesSegments: new Uniform(uStripesSegments),
            uStripesSharpness: new Uniform(uStripesSharpness),
            uNoiseScale: new Uniform(uNoiseScale),
            uNoiseGlitchFrequency: new Uniform(uNoiseGlitchFrequency),
            uNoiseStrength: new Uniform(uNoiseStrength),
            uThreshold: new Uniform(uThreshold)
        };

    }

    setInstance() {

        const { map = new Texture(), emissiveIntensity = 3, transparent = true } = this.specs;

        this.instance = new CustomShaderMaterial({
            // CSM
            baseMaterial: MeshStandardMaterial,
            vertexShader,
            fragmentShader,
            uniforms: this.uniforms,
            // MeshStandardMaterial            
            transparent,
            blending: AdditiveBlending,
            color: new Color(this.props.color),
            emissive: new Color(this.props.color),
            emissiveIntensity
        });

        this.instance.isEffectMaterial = true;

        if (map?.isTexture) {

            map.colorSpace = SRGBColorSpace;
            this.instance.map = map;

        }

        this.instance.wrapper = this;

    }

    setGui(parentFolder) {

        const folder = parentFolder.addFolder(this.name).close();
        folder.addColor(this.props, 'color')
            .listen()
            .changeFn = event => {
                this.instance.color.set(event.value);
                this.instance.emissive.set(event.value);
                this.trigger('glitchNoiseMaterial.colorChanged', event.value);
            };

        folder.add(this.instance.uniforms.uStripesGlitchStrengthMod1, 'value', 0, 10, .01)
            .name('uStripesGlitchStrengthMod1')
            .listen();

        folder.add(this.instance.uniforms.uStripesGlitchStrengthMod2, 'value', 0, 10, .01)
            .name('uStripesGlitchStrengthMod2')
            .listen();

        folder.add(this.instance.uniforms.uStripesGlitchFalloff, 'value', 0, 1, .01)
            .name('uStripesGlitchFalloff')
            .listen();

        folder.add(this.instance.uniforms.uStripesStrength, 'value', 0, 1, .01)
            .name('uStripesStrength')
            .listen();

        folder.add(this.instance.uniforms.uStripesFlowSpeedY, 'value', 0, 1, .001)
            .name('uStripesFlowSpeedY')
            .listen();

        folder.add(this.instance.uniforms.uStripesFrequency, 'value', 0, 2, .01)
            .name('uStripesFrequency')
            .listen();

        folder.add(this.instance.uniforms.uStripesSegments, 'value', 1, 25, 1)
            .name('uStripesSegments')
            .listen();

        folder.add(this.instance.uniforms.uStripesSharpness, 'value', 1, 5, .01)
            .name('uStripesSharpness')
            .listen();

        folder.add(this.instance.uniforms.uNoiseScale, 'value', 1, 500, 1)
            .name('uNoiseScale')
            .listen();

        folder.add(this.instance.uniforms.uNoiseGlitchFrequency, 'value', 1, 500, 1)
            .name('uNoiseGlitchFrequency')
            .listen();

        folder.add(this.instance.uniforms.uNoiseStrength, 'value', 0, 1, .01)
            .name('uNoiseStrength')
            .listen();

        folder.add(this.instance.uniforms.uThreshold, 'value', 0, 1, .01)
            .name('uThreshold')
            .listen();

        folder.add(this.instance, 'emissiveIntensity', 0, 20, .01)
            .name('emmissiveIntensity')
            .listen();

    }

    tick(delta, elapsed) {

        this.uniforms.uTime.value = elapsed;

    }

};