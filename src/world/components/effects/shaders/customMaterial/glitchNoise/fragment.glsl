uniform float uTime;
uniform vec2 uScale;
uniform float uStripesFlowSpeedY;
uniform float uStripesSegments;
uniform float uStripesSharpness;
uniform float uStripesGlitchStrengthMod1;
uniform float uStripesGlitchStrengthMod2;
uniform float uStripesGlitchFalloff;
uniform float uStripesStrength;
uniform float uNoiseScale;
uniform float uNoiseGlitchFrequency;
uniform float uNoiseStrength;
uniform float uThreshold;

varying vec3 vPosition;
varying vec2 vUv;

#include '../../includes/random2D.glsl'
#include '../../includes/remap.glsl'

void main()
{
    // map color
    vec4 mapColor = texture2D(map, vUv);

    // stripes
    float stripesFlowSpeedY = uStripesFlowSpeedY * sin(uTime * 20.0) * sin(uTime * 15.0);
    float stripes = mod((vPosition.y - stripesFlowSpeedY) * uStripesSegments, 1.0);
    stripes = pow(stripes, uStripesSharpness);

    // stripes glitch
    float stripesGlitchStrength = sin(uTime) + sin(uTime * uStripesGlitchStrengthMod1) + sin(uTime * uStripesGlitchStrengthMod2);
    stripesGlitchStrength /= 3.0;
    stripesGlitchStrength = smoothstep(- uStripesGlitchFalloff, uStripesGlitchFalloff, stripesGlitchStrength);
    stripesGlitchStrength *= uStripesStrength;
    stripes = mix(1.0, stripes, stripesGlitchStrength);

    // noise glitch
    float noiseScale = uNoiseScale;
    float noiseGlitchFrequency = 1.0 / uNoiseGlitchFrequency;
    float random = random2D(vec2(floor(uTime / noiseGlitchFrequency)));
    vec2 gridUv = vec2(floor((vUv.x * uScale.x + random) * noiseScale) / noiseScale, floor((vUv.y * uScale.y + random) * noiseScale) / noiseScale);
    float noiseStrength = random2D(gridUv);
    noiseStrength *= uNoiseStrength;

    // final color
    float alpha = smoothstep(0.0, remap(uThreshold, 0.0, 1.0, 0.5, 1.0), mix(noiseStrength, stripes, stripesGlitchStrength));
    vec3 finalColor = mix(diffuse, mapColor.rgb, stripesGlitchStrength);
    csm_FragColor = vec4(finalColor, alpha) + mix(vec4(emissive, 0.0), vec4(0.0), stripesGlitchStrength);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
}