import MutatedSkinMaterial from './materials/MutatedSkinMaterial';

const EffectMaterialTypes = {
    MutatedSkinMaterial: 'MUTATED_SKIN',
};
export { EffectMaterialTypes };

export default class EffectMaterials {

    static [EffectMaterialTypes.MutatedSkinMaterial] = MutatedSkinMaterial;

};