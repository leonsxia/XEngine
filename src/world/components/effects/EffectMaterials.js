import MutatedSkinMaterial from './materials/MutatedSkinMaterial';
import GlitchNoiseMaterial from './materials/GlitchNoiseMaterial';

const EffectMaterialTypes = {
    MutatedSkinMaterial: 'MUTATED_SKIN',
    GlitchNoiseMaterial: 'GLITCH_NOISE',
};
export { EffectMaterialTypes };

export default class EffectMaterials {

    static [EffectMaterialTypes.MutatedSkinMaterial] = MutatedSkinMaterial;
    static [EffectMaterialTypes.GlitchNoiseMaterial] = GlitchNoiseMaterial;

};